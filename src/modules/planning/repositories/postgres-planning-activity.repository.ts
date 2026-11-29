import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, SelectQueryBuilder } from 'typeorm';
import { ActivityEntity } from '../entities/activity.entity';
import { ActivityCategoryEntity } from '../entities/activity-category.entity';
import { ActivityPriority, ActivityStatus } from '../planning.types';
import { isActivityOverdue } from '../utils/planning-date.util';
import {
  ActivityListFilter,
  CreateActivityInput,
  PlanningActivity,
  PlanningActivityRepository,
  PlanningSummary,
  UpdateActivityInput,
} from './planning.repository';

/**
 * Raw SQL projection row returned for activity queries.
 */
interface RawActivityRow {
  id: string;
  householdId: string;
  categoryId: string | null;
  seriesId: string | null;
  title: string;
  description: string | null;
  activityDate: string;
  startTime: string | null;
  durationMinutes: number | null;
  priority: ActivityPriority;
  status: ActivityStatus;
  createdAt: Date;
  updatedAt: Date;
  catId: string | null;
  catName: string | null;
  catCode: string | null;
  catColor: string | null;
  catIcon: string | null;
}

/**
 * Raw SQL projection row returned by the dashboard summary aggregation query.
 */
interface RawSummaryRow {
  todaysActivities: string;
  completed: string;
  upcoming: string;
  overdue: string;
  totalActivities: string;
}

/**
 * Applies the standard projection for activity rows with embedded category metadata.
 *
 * @param query - The TypeORM select query builder.
 * @returns The query builder with activity and category columns selected.
 */
function selectActivityColumns(query: SelectQueryBuilder<any>): SelectQueryBuilder<any> {
  return query
    .select('a.id', 'id')
    .addSelect('a.household_id', 'householdId')
    .addSelect('a.category_id', 'categoryId')
    .addSelect('a.series_id', 'seriesId')
    .addSelect('a.title', 'title')
    .addSelect('a.description', 'description')
    .addSelect("TO_CHAR(a.activity_date, 'YYYY-MM-DD')", 'activityDate')
    .addSelect('a.start_time::text', 'startTime')
    .addSelect('a.duration_minutes', 'durationMinutes')
    .addSelect('a.priority', 'priority')
    .addSelect('a.status', 'status')
    .addSelect('a.created_at', 'createdAt')
    .addSelect('a.updated_at', 'updatedAt')
    .addSelect('c.id', 'catId')
    .addSelect('c.name', 'catName')
    .addSelect('c.code', 'catCode')
    .addSelect('c.color', 'catColor')
    .addSelect('c.icon', 'catIcon');
}

/**
 * Maps a raw database row into a `PlanningActivity` domain object.
 *
 * @param row - Raw SQL result row.
 * @param todayDate - Current calendar date (`YYYY-MM-DD`) in the user's timezone.
 * @returns Mapped `PlanningActivity` domain object with computed `isOverdue` flag.
 */
function mapActivityRow(row: RawActivityRow, todayDate: string): PlanningActivity {
  const startTime = row.startTime ? row.startTime.slice(0, 5) : null;
  return {
    id: row.id,
    householdId: row.householdId,
    categoryId: row.categoryId,
    seriesId: row.seriesId,
    title: row.title,
    description: row.description,
    activityDate: row.activityDate,
    startTime,
    durationMinutes: row.durationMinutes !== null ? Number(row.durationMinutes) : null,
    priority: row.priority,
    status: row.status,
    isOverdue: isActivityOverdue(row.activityDate, row.status, todayDate),
    category: row.catId
      ? {
          id: row.catId,
          name: row.catName!,
          code: row.catCode!,
          color: row.catColor,
          icon: row.catIcon,
        }
      : null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * PostgreSQL TypeORM implementation of `PlanningActivityRepository`.
 */
@Injectable()
export class PostgresPlanningActivityRepository implements PlanningActivityRepository {
  /**
   * Initializes the activity repository.
   *
   * @param db - Injected TypeORM data source.
   */
  constructor(
    @InjectDataSource()
    private readonly db: DataSource,
  ) {}

  /**
   * Inserts a new activity record and returns the hydrated domain model.
   *
   * @param input - Activity creation payload.
   * @param todayDate - Current date (`YYYY-MM-DD`) for overdue calculation.
   * @param manager - Optional active transaction entity manager.
   * @returns The newly created activity.
   */
  async create(
    input: CreateActivityInput,
    todayDate: string,
    manager?: EntityManager,
  ): Promise<PlanningActivity> {
    const executor = manager ?? this.db.manager;
    const result = await executor
      .createQueryBuilder()
      .insert()
      .into(ActivityEntity)
      .values({
        householdId: input.householdId,
        categoryId: input.categoryId ?? null,
        seriesId: input.seriesId ?? null,
        title: input.title,
        description: input.description ?? null,
        activityDate: input.activityDate,
        startTime: input.startTime ?? null,
        durationMinutes: input.durationMinutes ?? null,
        priority: input.priority,
        status: input.status ?? ActivityStatus.PENDING,
      })
      .returning(['id'])
      .execute();

    const activityId = result.identifiers[0]?.id ?? result.raw[0]?.id;
    const created = await this.findById(input.householdId, activityId, todayDate, executor);
    if (!created) {
      throw new Error('Failed to retrieve created activity');
    }
    return created;
  }

  /**
   * Bulk-inserts recurring activity occurrences while ignoring duplicate `(series_id, activity_date)` pairs.
   *
   * @param inputs - Array of occurrence payloads.
   * @param manager - Active transaction entity manager.
   * @returns Number of inserted occurrences.
   */
  async createManyForSeries(
    inputs: CreateActivityInput[],
    manager: EntityManager,
  ): Promise<number> {
    if (inputs.length === 0) {
      return 0;
    }

    const result = await manager
      .createQueryBuilder()
      .insert()
      .into(ActivityEntity)
      .values(
        inputs.map((input) => ({
          householdId: input.householdId,
          categoryId: input.categoryId ?? null,
          seriesId: input.seriesId ?? null,
          title: input.title,
          description: input.description ?? null,
          activityDate: input.activityDate,
          startTime: input.startTime ?? null,
          durationMinutes: input.durationMinutes ?? null,
          priority: input.priority,
          status: input.status ?? ActivityStatus.PENDING,
        })),
      )
      .orIgnore()
      .execute();

    return result.raw?.length ?? inputs.length;
  }

  /**
   * Retrieves a single non-deleted activity scoped to the specified household.
   *
   * @param householdId - Owning household UUID.
   * @param activityId - Activity UUID.
   * @param todayDate - Current date (`YYYY-MM-DD`) for overdue calculation.
   * @param manager - Optional active transaction entity manager.
   * @returns Activity domain object, or null if not found.
   */
  async findById(
    householdId: string,
    activityId: string,
    todayDate: string,
    manager?: EntityManager,
  ): Promise<PlanningActivity | null> {
    const executor = manager ?? this.db.manager;
    const row = await selectActivityColumns(
      executor
        .createQueryBuilder()
        .from(ActivityEntity, 'a')
        .leftJoin(ActivityCategoryEntity, 'c', 'c.id = a.category_id'),
    )
      .where('a.id = :activityId', { activityId })
      .andWhere('a.household_id = :householdId', { householdId })
      .andWhere('a.deleted_at IS NULL')
      .getRawOne<RawActivityRow>();

    return row ? mapActivityRow(row, todayDate) : null;
  }

  /**
   * Retrieves a paginated, filtered, and sorted list of household activities.
   *
   * @param filter - Filter, sorting, and pagination parameters.
   * @returns Array of matching `PlanningActivity` records.
   */
  async list(filter: ActivityListFilter): Promise<PlanningActivity[]> {
    const qb = selectActivityColumns(
      this.db
        .createQueryBuilder()
        .from(ActivityEntity, 'a')
        .leftJoin(ActivityCategoryEntity, 'c', 'c.id = a.category_id'),
    );

    this.applyScopeAndFilters(qb, filter);
    this.applySorting(qb, filter.sortBy, filter.sortOrder);

    const rows = await qb
      .limit(filter.limit)
      .offset(filter.offset)
      .getRawMany<RawActivityRow>();

    return rows.map((row) => mapActivityRow(row, filter.todayDate));
  }

  /**
   * Counts total non-deleted household activities matching the provided filter criteria.
   *
   * @param filter - Filter parameters.
   * @returns Total matching activity count.
   */
  async count(
    filter: Omit<ActivityListFilter, 'limit' | 'offset' | 'sortBy' | 'sortOrder'>,
  ): Promise<number> {
    const qb = this.db
      .createQueryBuilder()
      .from(ActivityEntity, 'a')
      .select('COUNT(*)::text', 'total');

    this.applyScopeAndFilters(qb, filter);

    const row = await qb.getRawOne<{ total: string }>();
    return Number(row?.total ?? 0);
  }

  /**
   * Updates mutable fields of an activity belonging to the household.
   *
   * @param householdId - Owning household UUID.
   * @param activityId - Activity UUID.
   * @param input - Partial update payload.
   * @param todayDate - Current date (`YYYY-MM-DD`) for overdue calculation.
   * @param manager - Optional active transaction entity manager.
   * @returns Updated activity, or null if not found.
   */
  async update(
    householdId: string,
    activityId: string,
    input: UpdateActivityInput,
    todayDate: string,
    manager?: EntityManager,
  ): Promise<PlanningActivity | null> {
    const executor = manager ?? this.db.manager;
    const existing = await this.findById(householdId, activityId, todayDate, executor);
    if (!existing) {
      return null;
    }

    const updateValues: Record<string, unknown> = {
      updatedAt: () => 'now()',
    };

    if (input.categoryId !== undefined) updateValues.categoryId = input.categoryId;
    if (input.title !== undefined) updateValues.title = input.title;
    if (input.description !== undefined) updateValues.description = input.description;
    if (input.activityDate !== undefined) updateValues.activityDate = input.activityDate;
    if (input.startTime !== undefined) updateValues.startTime = input.startTime;
    if (input.durationMinutes !== undefined) updateValues.durationMinutes = input.durationMinutes;
    if (input.priority !== undefined) updateValues.priority = input.priority;
    if (input.status !== undefined) updateValues.status = input.status;

    await executor
      .createQueryBuilder()
      .update(ActivityEntity)
      .set(updateValues)
      .where('id = :activityId', { activityId })
      .andWhere('householdId = :householdId', { householdId })
      .andWhere('deletedAt IS NULL')
      .execute();

    return this.findById(householdId, activityId, todayDate, executor);
  }

  /**
   * Soft-deletes an activity by setting `deleted_at` without removing the row.
   *
   * @param householdId - Owning household UUID.
   * @param activityId - Activity UUID.
   * @param manager - Optional active transaction entity manager.
   * @returns True if a row was soft-deleted, false otherwise.
   */
  async softDelete(
    householdId: string,
    activityId: string,
    manager?: EntityManager,
  ): Promise<boolean> {
    const executor = manager ?? this.db.manager;
    const result = await executor
      .createQueryBuilder()
      .update(ActivityEntity)
      .set({
        deletedAt: () => 'now()',
        updatedAt: () => 'now()',
      })
      .where('id = :activityId', { activityId })
      .andWhere('householdId = :householdId', { householdId })
      .andWhere('deletedAt IS NULL')
      .execute();

    return (result.affected ?? 0) > 0;
  }

  /**
   * Computes aggregated Life Planning statistics for the household.
   *
   * @param householdId - Owning household UUID.
   * @param todayDate - Current date (`YYYY-MM-DD`) in the user's timezone.
   * @returns Summary counts for today's, completed, upcoming, overdue, and total activities.
   */
  async summary(householdId: string, todayDate: string): Promise<PlanningSummary> {
    const row = await this.db
      .createQueryBuilder()
      .from(ActivityEntity, 'a')
      .select('COUNT(*)::text', 'totalActivities')
      .addSelect(
        `COUNT(*) FILTER (WHERE a.activity_date = :todayDate)::text`,
        'todaysActivities',
      )
      .addSelect(
        `COUNT(*) FILTER (WHERE a.status = :completedStatus)::text`,
        'completed',
      )
      .addSelect(
        `COUNT(*) FILTER (
          WHERE a.activity_date > :todayDate
            AND a.status IN (:...activeStatuses)
        )::text`,
        'upcoming',
      )
      .addSelect(
        `COUNT(*) FILTER (
          WHERE a.activity_date < :todayDate
            AND a.status IN (:...activeStatuses)
        )::text`,
        'overdue',
      )
      .where('a.household_id = :householdId', { householdId })
      .andWhere('a.deleted_at IS NULL')
      .setParameters({
        todayDate,
        completedStatus: ActivityStatus.COMPLETED,
        activeStatuses: [ActivityStatus.PENDING, ActivityStatus.IN_PROGRESS],
      })
      .getRawOne<RawSummaryRow>();

    return {
      todaysActivities: Number(row?.todaysActivities ?? 0),
      completed: Number(row?.completed ?? 0),
      upcoming: Number(row?.upcoming ?? 0),
      overdue: Number(row?.overdue ?? 0),
      totalActivities: Number(row?.totalActivities ?? 0),
    };
  }

  /**
   * Applies household isolation, soft-delete exclusion, and optional query filters.
   *
   * @param qb - SelectQueryBuilder instance.
   * @param filter - Filter criteria.
   */
  private applyScopeAndFilters(
    qb: SelectQueryBuilder<any>,
    filter: Omit<ActivityListFilter, 'limit' | 'offset' | 'sortBy' | 'sortOrder'>,
  ): void {
    qb.where('a.household_id = :householdId', { householdId: filter.householdId })
      .andWhere('a.deleted_at IS NULL');

    if (filter.startDate) {
      qb.andWhere('a.activity_date >= :startDate', { startDate: filter.startDate });
    }

    if (filter.endDate) {
      qb.andWhere('a.activity_date <= :endDate', { endDate: filter.endDate });
    }

    if (filter.search && filter.search.trim().length > 0) {
      qb.andWhere('(a.title ILIKE :search OR a.description ILIKE :search)', {
        search: `%${filter.search.trim()}%`,
      });
    }

    if (filter.categoryId) {
      qb.andWhere('a.category_id = :categoryId', { categoryId: filter.categoryId });
    }

    if (filter.status) {
      qb.andWhere('a.status = :status', { status: filter.status });
    }

    if (filter.priority) {
      qb.andWhere('a.priority = :priority', { priority: filter.priority });
    }

    if (filter.overdueOnly) {
      qb.andWhere('a.activity_date < :todayDate', { todayDate: filter.todayDate })
        .andWhere('a.status IN (:...overdueStatuses)', {
          overdueStatuses: [ActivityStatus.PENDING, ActivityStatus.IN_PROGRESS],
        });
    }
  }

  /**
   * Applies deterministic sorting to the activity query builder.
   *
   * @param qb - SelectQueryBuilder instance.
   * @param sortBy - Column key to sort by.
   * @param sortOrder - Sort direction (`ASC` or `DESC`).
   */
  private applySorting(
    qb: SelectQueryBuilder<any>,
    sortBy: ActivityListFilter['sortBy'] = 'activityDate',
    sortOrder: ActivityListFilter['sortOrder'] = 'ASC',
  ): void {
    const order = sortOrder === 'DESC' ? 'DESC' : 'ASC';

    switch (sortBy) {
      case 'priority':
        qb.orderBy(
          `CASE a.priority WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END`,
          order,
        )
          .addOrderBy('a.activity_date', 'ASC')
          .addOrderBy('a.start_time', 'ASC', 'NULLS LAST');
        break;
      case 'status':
        qb.orderBy('a.status', order)
          .addOrderBy('a.activity_date', 'ASC')
          .addOrderBy('a.start_time', 'ASC', 'NULLS LAST');
        break;
      case 'title':
        qb.orderBy('a.title', order)
          .addOrderBy('a.activity_date', 'ASC');
        break;
      case 'createdAt':
        qb.orderBy('a.created_at', order)
          .addOrderBy('a.id', order);
        break;
      case 'activityDate':
      default:
        qb.orderBy('a.activity_date', order)
          .addOrderBy('a.start_time', order, 'NULLS LAST')
          .addOrderBy('a.created_at', 'DESC');
        break;
    }
  }
}
