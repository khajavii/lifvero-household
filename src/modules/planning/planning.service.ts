import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource, EntityManager } from 'typeorm';
import { PaginationResource } from '../../common/pagination';
import { messages } from '../../messages';
import { HouseholdsService } from '../households/households.service';
import { planningConfig } from './config/planning.config';
import type {
  ActivityQueryDto,
  CreateActivityDto,
  CreateCategoryDto,
  CreateReminderDto,
  CreateSeriesDto,
  UpdateActivityDto,
  UpdateCategoryDto,
  UpdateReminderDto,
  UpdateSeriesDto,
} from './dto/planning.dto';
import { ActivityPriority, ActivityStatus } from './planning.types';
import {
  DuplicateCategoryCodeError,
  PlanningActivity,
  PlanningActivityRepository,
  PlanningCategory,
  PlanningCategoryRepository,
  PlanningReminder,
  PlanningReminderRepository,
  PlanningSeries,
  PlanningSeriesRepository,
  PlanningSummary,
} from './repositories/planning.repository';
import { resolveTodayDate } from './utils/planning-date.util';
import { generateOccurrenceDates } from './utils/recurrence-generator.util';

/**
 * Paginated collection of Life Planning activities.
 */
export interface PlanningActivityPage {
  result: PlanningActivity[];
  pagination: PaginationResource;
}

/**
 * Coordinates Life Planning business logic for activities, categories,
 * recurring series, reminders, and household dashboard statistics.
 */
@Injectable()
export class PlanningService {
  constructor(
    private readonly activities: PlanningActivityRepository,
    private readonly categories: PlanningCategoryRepository,
    private readonly series: PlanningSeriesRepository,
    private readonly reminders: PlanningReminderRepository,
    private readonly households: HouseholdsService,
    @InjectDataSource()
    private readonly db: DataSource,
    @Inject(planningConfig.KEY)
    private readonly config: ConfigType<typeof planningConfig>,
  ) {}

  /**
   * Resolves the authenticated user's household ID using existing Household membership rules.
   *
   * @param userId - Authenticated user ID from JWT.
   * @param manager - Optional active transaction manager.
   * @returns Resolved household UUID.
   */
  private async resolveHouseholdId(
    userId: string,
    manager?: EntityManager,
  ): Promise<string> {
    if (manager) {
      return this.households.resolveMemberHouseholdId(userId, manager);
    }

    return this.db.transaction('READ COMMITTED', (tx) =>
      this.households.resolveMemberHouseholdId(userId, tx),
    );
  }

  /**
   * Validates that a category ID exists and is accessible to the household.
   */
  private async assertValidCategory(
    householdId: string,
    categoryId: string | null | undefined,
    manager?: EntityManager,
  ): Promise<void> {
    if (!categoryId) {
      return;
    }

    const category = await this.categories.findAccessibleById(
      householdId,
      categoryId,
      manager,
    );

    if (!category) {
      throw new BadRequestException(messages.planning.CATEGORY_NOT_FOUND);
    }
  }

  /**
   * Creates a single activity or a recurring series of activities atomically.
   *
   * @param userId - Authenticated account identifier.
   * @param dto - Validated activity creation payload.
   * @returns The primary created activity.
   */
  async createActivity(
    userId: string,
    dto: CreateActivityDto,
  ): Promise<PlanningActivity> {
    const todayDate = resolveTodayDate(dto.timezone);

    return this.db.transaction('READ COMMITTED', async (tx) => {
      const householdId = await this.resolveHouseholdId(userId, tx);
      await this.assertValidCategory(householdId, dto.categoryId, tx);

      const priority = dto.priority ?? ActivityPriority.MEDIUM;

      if (dto.recurrence) {
        if (dto.recurrence.endsOn && dto.recurrence.endsOn < dto.activityDate) {
          throw new BadRequestException(messages.planning.INVALID_DATE_RANGE);
        }

        const createdSeries = await this.series.create(
          {
            householdId,
            categoryId: dto.categoryId ?? null,
            title: dto.title,
            description: dto.description ?? null,
            startDate: dto.activityDate,
            startTime: dto.startTime ?? null,
            durationMinutes: dto.durationMinutes ?? null,
            priority,
            frequency: dto.recurrence.frequency,
            interval: dto.recurrence.interval ?? 1,
            weekdays: dto.recurrence.weekdays ?? null,
            endsOn: dto.recurrence.endsOn ?? null,
          },
          tx,
        );

        const dates = generateOccurrenceDates({
          startDate: createdSeries.startDate,
          frequency: createdSeries.frequency,
          interval: createdSeries.interval,
          weekdays: createdSeries.weekdays,
          endsOn: createdSeries.endsOn,
          maxHorizonDays: this.config.defaultOccurrenceHorizonDays,
          maxOccurrences: this.config.maxSeriesOccurrences,
        });

        const occurrenceDates = dates.length > 0 ? dates : [dto.activityDate];
        const firstDate = occurrenceDates[0];

        const firstActivity = await this.activities.create(
          {
            householdId,
            categoryId: dto.categoryId ?? null,
            seriesId: createdSeries.id,
            title: dto.title,
            description: dto.description ?? null,
            activityDate: firstDate,
            startTime: dto.startTime ?? null,
            durationMinutes: dto.durationMinutes ?? null,
            priority,
            status: ActivityStatus.PENDING,
          },
          todayDate,
          tx,
        );

        if (occurrenceDates.length > 1) {
          await this.activities.createManyForSeries(
            occurrenceDates.slice(1).map((date) => ({
              householdId,
              categoryId: dto.categoryId ?? null,
              seriesId: createdSeries.id,
              title: dto.title,
              description: dto.description ?? null,
              activityDate: date,
              startTime: dto.startTime ?? null,
              durationMinutes: dto.durationMinutes ?? null,
              priority,
              status: ActivityStatus.PENDING,
            })),
            tx,
          );
        }

        if (dto.reminderAt) {
          const reminder = await this.reminders.create(
            firstActivity.id,
            new Date(dto.reminderAt),
            tx,
          );
          firstActivity.reminders = [reminder];
        }

        return firstActivity;
      }

      const activity = await this.activities.create(
        {
          householdId,
          categoryId: dto.categoryId ?? null,
          title: dto.title,
          description: dto.description ?? null,
          activityDate: dto.activityDate,
          startTime: dto.startTime ?? null,
          durationMinutes: dto.durationMinutes ?? null,
          priority,
          status: ActivityStatus.PENDING,
        },
        todayDate,
        tx,
      );

      if (dto.reminderAt) {
        const reminder = await this.reminders.create(
          activity.id,
          new Date(dto.reminderAt),
          tx,
        );
        activity.reminders = [reminder];
      }

      return activity;
    });
  }

  /**
   * Lists paginated activities for the user's household with calendar/list filters.
   */
  async listActivities(
    userId: string,
    query: ActivityQueryDto,
  ): Promise<PlanningActivityPage> {
    if (query.startDate && query.endDate && query.endDate < query.startDate) {
      throw new BadRequestException(messages.planning.INVALID_DATE_RANGE);
    }

    const limit = query.limit ?? this.config.pageSize;
    const page = query.page ?? 1;
    const offset = (page - 1) * limit;

    if (
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > 500 ||
      !Number.isSafeInteger(page) ||
      page < 1
    ) {
      throw new BadRequestException(messages.planning.INVALID_PAGINATION_BOUNDS);
    }

    const householdId = await this.resolveHouseholdId(userId);
    const todayDate = resolveTodayDate(query.timezone);

    const filterBase = {
      householdId,
      todayDate,
      startDate: query.startDate,
      endDate: query.endDate,
      search: query.search,
      categoryId: query.categoryId,
      status: query.status,
      priority: query.priority,
      overdueOnly: query.overdueOnly,
    };

    const [items, total] = await Promise.all([
      this.activities.list({
        ...filterBase,
        sortBy: query.sortBy,
        sortOrder: query.sortOrder,
        limit,
        offset,
      }),
      this.activities.count(filterBase),
    ]);

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return {
      result: items,
      pagination: PaginationResource.make({
        currentPage: page,
        totalPages,
        perPage: limit,
        total,
      }),
    };
  }

  /**
   * Retrieves details of a single activity including its reminders.
   */
  async getActivityById(
    userId: string,
    activityId: string,
    timezone?: string,
  ): Promise<PlanningActivity> {
    const householdId = await this.resolveHouseholdId(userId);
    const todayDate = resolveTodayDate(timezone);

    const activity = await this.activities.findById(
      householdId,
      activityId,
      todayDate,
    );

    if (!activity) {
      throw new NotFoundException(messages.planning.ACTIVITY_NOT_FOUND);
    }

    activity.reminders = await this.reminders.listForActivity(
      householdId,
      activityId,
    );

    return activity;
  }

  /**
   * Updates an individual activity's fields without affecting other occurrences in its series.
   */
  async updateActivity(
    userId: string,
    activityId: string,
    dto: UpdateActivityDto,
    timezone?: string,
  ): Promise<PlanningActivity> {
    const todayDate = resolveTodayDate(timezone);

    return this.db.transaction('READ COMMITTED', async (tx) => {
      const householdId = await this.resolveHouseholdId(userId, tx);

      if (dto.categoryId !== undefined && dto.categoryId !== null) {
        await this.assertValidCategory(householdId, dto.categoryId, tx);
      }

      const updated = await this.activities.update(
        householdId,
        activityId,
        {
          categoryId: dto.categoryId,
          title: dto.title,
          description: dto.description,
          activityDate: dto.activityDate,
          startTime: dto.startTime,
          durationMinutes: dto.durationMinutes,
          priority: dto.priority,
          status: dto.status,
        },
        todayDate,
        tx,
      );

      if (!updated) {
        throw new NotFoundException(messages.planning.ACTIVITY_NOT_FOUND);
      }

      return updated;
    });
  }

  /**
   * Changes the status of an individual activity occurrence.
   */
  async updateActivityStatus(
    userId: string,
    activityId: string,
    status: ActivityStatus,
    timezone?: string,
  ): Promise<PlanningActivity> {
    const householdId = await this.resolveHouseholdId(userId);
    const todayDate = resolveTodayDate(timezone);

    const updated = await this.activities.update(
      householdId,
      activityId,
      { status },
      todayDate,
    );

    if (!updated) {
      throw new NotFoundException(messages.planning.ACTIVITY_NOT_FOUND);
    }

    return updated;
  }

  /**
   * Soft-deletes an activity and cancels its pending reminders atomically.
   */
  async deleteActivity(userId: string, activityId: string): Promise<boolean> {
    return this.db.transaction('READ COMMITTED', async (tx) => {
      const householdId = await this.resolveHouseholdId(userId, tx);
      const deleted = await this.activities.softDelete(householdId, activityId, tx);
      if (!deleted) {
        throw new NotFoundException(messages.planning.ACTIVITY_NOT_FOUND);
      }

      await this.reminders.cancelPendingForActivity(activityId, tx);
      return true;
    });
  }

  /**
   * Returns aggregated dashboard statistics scoped to the user's household.
   */
  async summary(userId: string, timezone?: string): Promise<PlanningSummary> {
    const householdId = await this.resolveHouseholdId(userId);
    const todayDate = resolveTodayDate(timezone);
    return this.activities.summary(householdId, todayDate);
  }

  /**
   * Lists all active system categories and, for authenticated users, custom household categories.
   *
   * @param userId - Optional authenticated user ID.
   * @returns Ordered array of accessible categories.
   */
  async listCategories(userId?: string): Promise<PlanningCategory[]> {
    if (!userId) {
      return this.categories.listAvailable(null);
    }
    const householdId = await this.resolveHouseholdId(userId);
    return this.categories.listAvailable(householdId);
  }

  /**
   * Creates a custom activity category for the user's household.
   */
  async createCategory(
    userId: string,
    dto: CreateCategoryDto,
  ): Promise<PlanningCategory> {
    const householdId = await this.resolveHouseholdId(userId);
    try {
      return await this.categories.create({
        householdId,
        name: dto.name,
        code: dto.code.toLowerCase(),
        color: dto.color ?? null,
        icon: dto.icon ?? null,
        sortOrder: dto.sortOrder,
      });
    } catch (error) {
      if (error instanceof DuplicateCategoryCodeError) {
        throw new ConflictException(messages.planning.CATEGORY_CODE_EXISTS);
      }
      throw error;
    }
  }

  /**
   * Updates a custom household category (system categories cannot be modified).
   */
  async updateCategory(
    userId: string,
    categoryId: string,
    dto: UpdateCategoryDto,
  ): Promise<PlanningCategory> {
    const householdId = await this.resolveHouseholdId(userId);
    const existing = await this.categories.findById(categoryId);

    if (!existing) {
      throw new NotFoundException(messages.planning.CATEGORY_NOT_FOUND);
    }

    if (existing.householdId === null) {
      throw new ForbiddenException(messages.planning.CATEGORY_SYSTEM_READONLY);
    }

    const updated = await this.categories.update(householdId, categoryId, dto);
    if (!updated) {
      throw new NotFoundException(messages.planning.CATEGORY_NOT_FOUND);
    }

    return updated;
  }

  /**
   * Deactivates a custom household category without deleting existing activities.
   */
  async deleteCategory(userId: string, categoryId: string): Promise<boolean> {
    const householdId = await this.resolveHouseholdId(userId);
    const existing = await this.categories.findById(categoryId);

    if (!existing) {
      throw new NotFoundException(messages.planning.CATEGORY_NOT_FOUND);
    }

    if (existing.householdId === null) {
      throw new ForbiddenException(messages.planning.CATEGORY_SYSTEM_READONLY);
    }

    const deactivated = await this.categories.deactivate(householdId, categoryId);
    if (!deactivated) {
      throw new NotFoundException(messages.planning.CATEGORY_NOT_FOUND);
    }

    return true;
  }

  /**
   * Lists active recurring activity series for the user's household.
   */
  async listSeries(userId: string): Promise<PlanningSeries[]> {
    const householdId = await this.resolveHouseholdId(userId);
    return this.series.list(householdId);
  }

  /**
   * Creates a recurring activity series and generates individual activity occurrences.
   */
  async createSeries(
    userId: string,
    dto: CreateSeriesDto,
  ): Promise<PlanningSeries> {
    if (dto.endsOn && dto.endsOn < dto.startDate) {
      throw new BadRequestException(messages.planning.INVALID_DATE_RANGE);
    }

    return this.db.transaction('READ COMMITTED', async (tx) => {
      const householdId = await this.resolveHouseholdId(userId, tx);
      await this.assertValidCategory(householdId, dto.categoryId, tx);

      const priority = dto.priority ?? ActivityPriority.MEDIUM;
      const interval = dto.interval ?? 1;

      const createdSeries = await this.series.create(
        {
          householdId,
          categoryId: dto.categoryId ?? null,
          title: dto.title,
          description: dto.description ?? null,
          startDate: dto.startDate,
          startTime: dto.startTime ?? null,
          durationMinutes: dto.durationMinutes ?? null,
          priority,
          frequency: dto.frequency,
          interval,
          weekdays: dto.weekdays ?? null,
          endsOn: dto.endsOn ?? null,
        },
        tx,
      );

      const dates = generateOccurrenceDates({
        startDate: createdSeries.startDate,
        frequency: createdSeries.frequency,
        interval: createdSeries.interval,
        weekdays: createdSeries.weekdays,
        endsOn: createdSeries.endsOn,
        maxHorizonDays: this.config.defaultOccurrenceHorizonDays,
        maxOccurrences: this.config.maxSeriesOccurrences,
      });

      await this.activities.createManyForSeries(
        dates.map((activityDate) => ({
          householdId,
          categoryId: createdSeries.categoryId,
          seriesId: createdSeries.id,
          title: createdSeries.title,
          description: createdSeries.description,
          activityDate,
          startTime: createdSeries.startTime,
          durationMinutes: createdSeries.durationMinutes,
          priority: createdSeries.priority,
          status: ActivityStatus.PENDING,
        })),
        tx,
      );

      return createdSeries;
    });
  }

  /**
   * Updates a recurring series rule.
   */
  async updateSeries(
    userId: string,
    seriesId: string,
    dto: UpdateSeriesDto,
  ): Promise<PlanningSeries> {
    const householdId = await this.resolveHouseholdId(userId);
    if (dto.categoryId !== undefined && dto.categoryId !== null) {
      await this.assertValidCategory(householdId, dto.categoryId);
    }

    const updated = await this.series.update(householdId, seriesId, dto);
    if (!updated) {
      throw new NotFoundException(messages.planning.SERIES_NOT_FOUND);
    }

    return updated;
  }

  /**
   * Deactivates a recurring activity series.
   */
  async deleteSeries(userId: string, seriesId: string): Promise<boolean> {
    const householdId = await this.resolveHouseholdId(userId);
    const deactivated = await this.series.deactivate(householdId, seriesId);
    if (!deactivated) {
      throw new NotFoundException(messages.planning.SERIES_NOT_FOUND);
    }
    return true;
  }

  /**
   * Lists reminders for an activity belonging to the user's household.
   */
  async listReminders(
    userId: string,
    activityId: string,
  ): Promise<PlanningReminder[]> {
    const householdId = await this.resolveHouseholdId(userId);
    const activity = await this.activities.findById(
      householdId,
      activityId,
      resolveTodayDate(),
    );

    if (!activity) {
      throw new NotFoundException(messages.planning.ACTIVITY_NOT_FOUND);
    }

    return this.reminders.listForActivity(householdId, activityId);
  }

  /**
   * Creates a reminder for an activity belonging to the user's household.
   */
  async createReminder(
    userId: string,
    activityId: string,
    dto: CreateReminderDto,
  ): Promise<PlanningReminder> {
    const householdId = await this.resolveHouseholdId(userId);
    const activity = await this.activities.findById(
      householdId,
      activityId,
      resolveTodayDate(),
    );

    if (!activity) {
      throw new NotFoundException(messages.planning.ACTIVITY_NOT_FOUND);
    }

    return this.reminders.create(activityId, new Date(dto.reminderAt));
  }

  /**
   * Updates an existing reminder.
   */
  async updateReminder(
    userId: string,
    reminderId: string,
    dto: UpdateReminderDto,
  ): Promise<PlanningReminder> {
    const householdId = await this.resolveHouseholdId(userId);
    const updated = await this.reminders.update(householdId, reminderId, {
      reminderAt: dto.reminderAt ? new Date(dto.reminderAt) : undefined,
      status: dto.status,
    });

    if (!updated) {
      throw new NotFoundException(messages.planning.REMINDER_NOT_FOUND);
    }

    return updated;
  }

  /**
   * Deletes a reminder belonging to the user's household.
   */
  async deleteReminder(userId: string, reminderId: string): Promise<boolean> {
    const householdId = await this.resolveHouseholdId(userId);
    const deleted = await this.reminders.delete(householdId, reminderId);
    if (!deleted) {
      throw new NotFoundException(messages.planning.REMINDER_NOT_FOUND);
    }
    return true;
  }
}
