import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { ActivitySeriesEntity } from '../entities/activity-series.entity';
import {
  CreateSeriesInput,
  PlanningSeries,
  PlanningSeriesRepository,
  UpdateSeriesInput,
} from './planning.repository';

/**
 * PostgreSQL TypeORM implementation of `PlanningSeriesRepository`.
 */
@Injectable()
export class PostgresPlanningSeriesRepository implements PlanningSeriesRepository {
  /**
   * Initializes the series repository.
   *
   * @param db - Injected TypeORM data source.
   */
  constructor(
    @InjectDataSource()
    private readonly db: DataSource,
  ) {}

  /**
   * Lists all active recurring activity series for the household.
   *
   * @param householdId - Owning household UUID.
   * @returns Array of active series records.
   */
  async list(householdId: string): Promise<PlanningSeries[]> {
    return this.db
      .getRepository(ActivitySeriesEntity)
      .createQueryBuilder('s')
      .where('s.household_id = :householdId', { householdId })
      .andWhere('s.is_active = TRUE')
      .orderBy('s.created_at', 'DESC')
      .getMany();
  }

  /**
   * Retrieves a recurring series by ID within the household scope.
   *
   * @param householdId - Owning household UUID.
   * @param seriesId - Series UUID.
   * @param manager - Optional active transaction entity manager.
   * @returns Series entity or null.
   */
  async findById(
    householdId: string,
    seriesId: string,
    manager?: EntityManager,
  ): Promise<PlanningSeries | null> {
    const executor = manager ?? this.db.manager;
    return executor
      .getRepository(ActivitySeriesEntity)
      .findOne({ where: { id: seriesId, householdId } });
  }

  /**
   * Creates a new recurring activity series.
   *
   * @param input - Series creation payload.
   * @param manager - Optional active transaction entity manager.
   * @returns Created series entity.
   */
  async create(
    input: CreateSeriesInput,
    manager?: EntityManager,
  ): Promise<PlanningSeries> {
    const executor = manager ?? this.db.manager;
    const repo = executor.getRepository(ActivitySeriesEntity);
    const entity = repo.create({
      householdId: input.householdId,
      categoryId: input.categoryId ?? null,
      title: input.title,
      description: input.description ?? null,
      startDate: input.startDate,
      startTime: input.startTime ?? null,
      durationMinutes: input.durationMinutes ?? null,
      priority: input.priority,
      frequency: input.frequency,
      interval: input.interval,
      weekdays: input.weekdays ?? null,
      endsOn: input.endsOn ?? null,
      isActive: true,
    });

    return repo.save(entity);
  }

  /**
   * Updates an existing recurring series belonging to the household.
   *
   * @param householdId - Owning household UUID.
   * @param seriesId - Series UUID.
   * @param input - Partial update payload.
   * @returns Updated series entity, or null if not found.
   */
  async update(
    householdId: string,
    seriesId: string,
    input: UpdateSeriesInput,
  ): Promise<PlanningSeries | null> {
    const repo = this.db.getRepository(ActivitySeriesEntity);
    const existing = await repo.findOne({ where: { id: seriesId, householdId } });
    if (!existing) {
      return null;
    }

    if (input.categoryId !== undefined) existing.categoryId = input.categoryId;
    if (input.title !== undefined) existing.title = input.title;
    if (input.description !== undefined) existing.description = input.description;
    if (input.startTime !== undefined) existing.startTime = input.startTime;
    if (input.durationMinutes !== undefined) existing.durationMinutes = input.durationMinutes;
    if (input.priority !== undefined) existing.priority = input.priority;
    if (input.endsOn !== undefined) existing.endsOn = input.endsOn;
    if (input.isActive !== undefined) existing.isActive = input.isActive;

    return repo.save(existing);
  }

  /**
   * Deactivates a recurring series without modifying existing occurrences.
   *
   * @param householdId - Owning household UUID.
   * @param seriesId - Series UUID.
   * @returns True if deactivated, false otherwise.
   */
  async deactivate(householdId: string, seriesId: string): Promise<boolean> {
    const result = await this.db
      .getRepository(ActivitySeriesEntity)
      .createQueryBuilder()
      .update(ActivitySeriesEntity)
      .set({ isActive: false, updatedAt: () => 'now()' })
      .where('id = :seriesId', { seriesId })
      .andWhere('householdId = :householdId', { householdId })
      .andWhere('isActive = TRUE')
      .execute();

    return (result.affected ?? 0) > 0;
  }
}
