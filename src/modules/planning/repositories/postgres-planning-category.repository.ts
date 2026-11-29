import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { ActivityCategoryEntity } from '../entities/activity-category.entity';
import {
  CreateCategoryInput,
  DuplicateCategoryCodeError,
  PlanningCategory,
  PlanningCategoryRepository,
  UpdateCategoryInput,
} from './planning.repository';

/**
 * PostgreSQL TypeORM implementation of `PlanningCategoryRepository`.
 */
@Injectable()
export class PostgresPlanningCategoryRepository implements PlanningCategoryRepository {
  /**
   * Initializes the category repository.
   *
   * @param db - Injected TypeORM data source.
   */
  constructor(
    @InjectDataSource()
    private readonly db: DataSource,
  ) {}

  /**
   * Lists all active system categories and, when a household ID is supplied,
   * custom categories belonging to that household.
   *
   * @param householdId - Optional owning household UUID.
   * @returns Ordered array of accessible categories.
   */
  async listAvailable(householdId?: string | null): Promise<PlanningCategory[]> {
    const qb = this.db
      .getRepository(ActivityCategoryEntity)
      .createQueryBuilder('c')
      .where('c.is_active = TRUE');

    if (householdId) {
      qb.andWhere('(c.household_id IS NULL OR c.household_id = :householdId)', {
        householdId,
      });
    } else {
      qb.andWhere('c.household_id IS NULL');
    }

    return qb
      .orderBy('CASE WHEN c.household_id IS NULL THEN 0 ELSE 1 END', 'ASC')
      .addOrderBy('c.sort_order', 'ASC')
      .addOrderBy('c.name', 'ASC')
      .getMany();
  }

  /**
   * Finds an active category by ID if it is either a system category or owned by the household.
   *
   * @param householdId - Owning household UUID.
   * @param categoryId - Category UUID.
   * @param manager - Optional active transaction entity manager.
   * @returns Category entity, or null if inaccessible or inactive.
   */
  async findAccessibleById(
    householdId: string,
    categoryId: string,
    manager?: EntityManager,
  ): Promise<PlanningCategory | null> {
    const executor = manager ?? this.db.manager;
    return executor
      .getRepository(ActivityCategoryEntity)
      .createQueryBuilder('c')
      .where('c.id = :categoryId', { categoryId })
      .andWhere('(c.household_id IS NULL OR c.household_id = :householdId)', { householdId })
      .andWhere('c.is_active = TRUE')
      .getOne();
  }

  /**
   * Finds a category by ID regardless of scope.
   *
   * @param categoryId - Category UUID.
   * @returns Category entity or null.
   */
  async findById(categoryId: string): Promise<PlanningCategory | null> {
    return this.db
      .getRepository(ActivityCategoryEntity)
      .findOne({ where: { id: categoryId } });
  }

  /**
   * Creates a custom household category after verifying code uniqueness.
   *
   * @param input - Category creation payload.
   * @returns Created category entity.
   * @throws DuplicateCategoryCodeError When the code already exists in system or household scope.
   */
  async create(input: CreateCategoryInput): Promise<PlanningCategory> {
    const repo = this.db.getRepository(ActivityCategoryEntity);
    const duplicate = await repo
      .createQueryBuilder('c')
      .where('c.code = :code', { code: input.code })
      .andWhere('(c.household_id IS NULL OR c.household_id = :householdId)', {
        householdId: input.householdId,
      })
      .getOne();

    if (duplicate) {
      throw new DuplicateCategoryCodeError();
    }

    const entity = repo.create({
      householdId: input.householdId,
      name: input.name,
      code: input.code,
      color: input.color ?? '#F97316',
      icon: input.icon ?? 'tag',
      sortOrder: input.sortOrder ?? 100,
      isActive: true,
    });

    return repo.save(entity);
  }

  /**
   * Updates a custom category owned by the specified household.
   *
   * @param householdId - Owning household UUID.
   * @param categoryId - Category UUID.
   * @param input - Partial update payload.
   * @returns Updated category, or null if not found.
   */
  async update(
    householdId: string,
    categoryId: string,
    input: UpdateCategoryInput,
  ): Promise<PlanningCategory | null> {
    const repo = this.db.getRepository(ActivityCategoryEntity);
    const existing = await repo.findOne({
      where: { id: categoryId, householdId },
    });

    if (!existing) {
      return null;
    }

    if (input.name !== undefined) existing.name = input.name;
    if (input.color !== undefined) existing.color = input.color;
    if (input.icon !== undefined) existing.icon = input.icon;
    if (input.isActive !== undefined) existing.isActive = input.isActive;
    if (input.sortOrder !== undefined) existing.sortOrder = input.sortOrder;

    return repo.save(existing);
  }

  /**
   * Deactivates a custom household category without deleting existing activities.
   *
   * @param householdId - Owning household UUID.
   * @param categoryId - Category UUID.
   * @returns True if deactivated, false otherwise.
   */
  async deactivate(householdId: string, categoryId: string): Promise<boolean> {
    const result = await this.db
      .getRepository(ActivityCategoryEntity)
      .createQueryBuilder()
      .update(ActivityCategoryEntity)
      .set({ isActive: false, updatedAt: () => 'now()' })
      .where('id = :categoryId', { categoryId })
      .andWhere('householdId = :householdId', { householdId })
      .andWhere('isActive = TRUE')
      .execute();

    return (result.affected ?? 0) > 0;
  }
}
