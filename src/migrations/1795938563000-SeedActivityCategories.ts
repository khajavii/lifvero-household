import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration to seed default system-level activity categories.
 */
export class SeedActivityCategories1795938563000 implements MigrationInterface {
  /**
   * Inserts default system categories with household_id = NULL.
   *
   * @param queryRunner - TypeORM query runner.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO household.activity_categories
        (household_id, name, code, color, icon, sort_order)
      VALUES
        (NULL, 'Work', 'work', '#F97316', 'briefcase', 1),
        (NULL, 'Study', 'study', '#3B82F6', 'book-open', 2),
        (NULL, 'Health', 'health', '#10B981', 'heart', 3),
        (NULL, 'Personal', 'personal', '#8B5CF6', 'user', 4),
        (NULL, 'Family', 'family', '#EC4899', 'users', 5),
        (NULL, 'Exercise', 'exercise', '#14B8A6', 'dumbbell', 6),
        (NULL, 'Shopping', 'shopping', '#F59E0B', 'shopping-bag', 7)
    `);
  }

  /**
   * Removes seeded system categories.
   *
   * @param queryRunner - TypeORM query runner.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM household.activity_categories
      WHERE household_id IS NULL
        AND code IN ('work', 'study', 'health', 'personal', 'family', 'exercise', 'shopping')
    `);
  }
}
