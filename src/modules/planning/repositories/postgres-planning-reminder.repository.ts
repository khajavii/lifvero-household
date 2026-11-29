import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { ActivityEntity } from '../entities/activity.entity';
import { ActivityReminderEntity } from '../entities/activity-reminder.entity';
import { ReminderStatus } from '../planning.types';
import {
  PlanningReminder,
  PlanningReminderRepository,
} from './planning.repository';

/**
 * PostgreSQL TypeORM implementation of `PlanningReminderRepository`.
 */
@Injectable()
export class PostgresPlanningReminderRepository implements PlanningReminderRepository {
  /**
   * Initializes the reminder repository.
   *
   * @param db - Injected TypeORM data source.
   */
  constructor(
    @InjectDataSource()
    private readonly db: DataSource,
  ) {}

  /**
   * Lists all reminders attached to a household activity ordered chronologically.
   *
   * @param householdId - Owning household UUID.
   * @param activityId - Activity UUID.
   * @returns Ordered array of reminders.
   */
  async listForActivity(
    householdId: string,
    activityId: string,
  ): Promise<PlanningReminder[]> {
    return this.db
      .getRepository(ActivityReminderEntity)
      .createQueryBuilder('r')
      .innerJoin(ActivityEntity, 'a', 'a.id = r.activity_id')
      .where('r.activity_id = :activityId', { activityId })
      .andWhere('a.household_id = :householdId', { householdId })
      .andWhere('a.deleted_at IS NULL')
      .orderBy('r.reminder_at', 'ASC')
      .getMany();
  }

  /**
   * Finds a reminder by ID if its parent activity belongs to the household and is not soft-deleted.
   *
   * @param householdId - Owning household UUID.
   * @param reminderId - Reminder UUID.
   * @returns Reminder entity or null.
   */
  async findById(
    householdId: string,
    reminderId: string,
  ): Promise<PlanningReminder | null> {
    return this.db
      .getRepository(ActivityReminderEntity)
      .createQueryBuilder('r')
      .innerJoin(ActivityEntity, 'a', 'a.id = r.activity_id')
      .where('r.id = :reminderId', { reminderId })
      .andWhere('a.household_id = :householdId', { householdId })
      .andWhere('a.deleted_at IS NULL')
      .getOne();
  }

  /**
   * Creates a pending reminder for an activity.
   *
   * @param activityId - Activity UUID.
   * @param reminderAt - Scheduled reminder timestamp.
   * @param manager - Optional active transaction entity manager.
   * @returns Created reminder entity.
   */
  async create(
    activityId: string,
    reminderAt: Date,
    manager?: EntityManager,
  ): Promise<PlanningReminder> {
    const executor = manager ?? this.db.manager;
    const repo = executor.getRepository(ActivityReminderEntity);
    const entity = repo.create({
      activityId,
      reminderAt,
      status: ReminderStatus.PENDING,
      sentAt: null,
    });
    return repo.save(entity);
  }

  /**
   * Updates a reminder timestamp or delivery status.
   *
   * @param householdId - Owning household UUID.
   * @param reminderId - Reminder UUID.
   * @param updates - Partial update fields.
   * @returns Updated reminder entity, or null if not found.
   */
  async update(
    householdId: string,
    reminderId: string,
    updates: { reminderAt?: Date; status?: ReminderStatus },
  ): Promise<PlanningReminder | null> {
    const existing = await this.findById(householdId, reminderId);
    if (!existing) {
      return null;
    }

    const repo = this.db.getRepository(ActivityReminderEntity);
    const setValues: Record<string, unknown> = {};
    if (updates.reminderAt !== undefined) setValues.reminderAt = updates.reminderAt;
    if (updates.status !== undefined) setValues.status = updates.status;

    if (Object.keys(setValues).length > 0) {
      await repo
        .createQueryBuilder()
        .update(ActivityReminderEntity)
        .set(setValues)
        .where('id = :reminderId', { reminderId })
        .execute();
    }

    return this.findById(householdId, reminderId);
  }

  /**
   * Cancels all pending reminders associated with a soft-deleted activity.
   *
   * @param activityId - Activity UUID.
   * @param manager - Optional active transaction entity manager.
   */
  async cancelPendingForActivity(
    activityId: string,
    manager?: EntityManager,
  ): Promise<void> {
    const executor = manager ?? this.db.manager;
    await executor
      .getRepository(ActivityReminderEntity)
      .createQueryBuilder()
      .update(ActivityReminderEntity)
      .set({ status: ReminderStatus.CANCELLED })
      .where('activityId = :activityId', { activityId })
      .andWhere('status = :status', { status: ReminderStatus.PENDING })
      .execute();
  }

  /**
   * Deletes a reminder belonging to the household.
   *
   * @param householdId - Owning household UUID.
   * @param reminderId - Reminder UUID.
   * @returns True if deleted, false otherwise.
   */
  async delete(householdId: string, reminderId: string): Promise<boolean> {
    const existing = await this.findById(householdId, reminderId);
    if (!existing) {
      return false;
    }

    const result = await this.db
      .getRepository(ActivityReminderEntity)
      .delete({ id: reminderId });

    return (result.affected ?? 0) > 0;
  }
}
