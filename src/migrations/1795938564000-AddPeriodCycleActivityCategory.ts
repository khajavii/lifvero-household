import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration to add the system-level Period Cycle activity category for women's monthly tracking.
 */
export class AddPeriodCycleActivityCategory1795938564000
  implements MigrationInterface
{
  /**
   * Inserts the Period Cycle category if not already present.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO household.activity_categories
        (household_id, name, code, color, icon, sort_order)
      SELECT NULL, 'Period Cycle', 'period_cycle', '#E11D48', 'calendar-heart', 8
      WHERE NOT EXISTS (
        SELECT 1
        FROM household.activity_categories
        WHERE household_id IS NULL AND code = 'period_cycle'
      )
    `);
  }

  /**
   * Removes the Period Cycle system category.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM household.activity_categories
      WHERE household_id IS NULL AND code = 'period_cycle'
    `);
  }
}
