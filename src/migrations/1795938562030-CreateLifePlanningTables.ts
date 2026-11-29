import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration to create the Life Planning tables in the `household` schema:
 * `activity_categories`, `activity_series`, `activities`, and `activity_reminders`.
 */
export class CreateLifePlanningTables1795938562030 implements MigrationInterface {
  /**
   * Creates Life Planning tables, constraints, indexes, and update triggers.
   *
   * @param queryRunner - TypeORM query runner.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE household.activity_categories (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        household_id uuid NULL,
        name varchar(80) NOT NULL,
        code varchar(50) NOT NULL,
        color varchar(20) NULL,
        icon varchar(50) NULL,
        is_active boolean NOT NULL DEFAULT true,
        sort_order integer NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),

        CONSTRAINT activity_categories_household_fk
          FOREIGN KEY (household_id)
          REFERENCES household.households(id)
          ON DELETE CASCADE,

        CONSTRAINT activity_categories_name_not_blank
          CHECK (length(btrim(name)) > 0),

        CONSTRAINT activity_categories_code_not_blank
          CHECK (length(btrim(code)) > 0)
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX activity_categories_system_code_uq
        ON household.activity_categories (code)
        WHERE household_id IS NULL
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX activity_categories_household_code_uq
        ON household.activity_categories (household_id, code)
        WHERE household_id IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE INDEX activity_categories_household_idx
        ON household.activity_categories (household_id)
    `);

    await queryRunner.query(`
      CREATE TRIGGER activity_categories_set_updated_at
      BEFORE UPDATE ON household.activity_categories
      FOR EACH ROW
      EXECUTE FUNCTION household.set_updated_at()
    `);

    await queryRunner.query(`
      CREATE TABLE household.activity_series (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        household_id uuid NOT NULL,
        category_id uuid NULL,
        title varchar(150) NOT NULL,
        description text NULL,
        start_date date NOT NULL,
        start_time time NULL,
        duration_minutes integer NULL,
        priority varchar(20) NOT NULL DEFAULT 'medium',
        frequency varchar(20) NOT NULL,
        interval integer NOT NULL DEFAULT 1,
        weekdays jsonb NULL,
        ends_on date NULL,
        is_active boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),

        CONSTRAINT activity_series_household_fk
          FOREIGN KEY (household_id)
          REFERENCES household.households(id)
          ON DELETE CASCADE,

        CONSTRAINT activity_series_category_fk
          FOREIGN KEY (category_id)
          REFERENCES household.activity_categories(id)
          ON DELETE SET NULL,

        CONSTRAINT activity_series_title_not_blank
          CHECK (length(btrim(title)) > 0),

        CONSTRAINT activity_series_priority_check
          CHECK (priority IN ('low', 'medium', 'high')),

        CONSTRAINT activity_series_frequency_check
          CHECK (frequency IN ('daily', 'weekly', 'monthly')),

        CONSTRAINT activity_series_interval_check
          CHECK (interval >= 1),

        CONSTRAINT activity_series_duration_check
          CHECK (duration_minutes IS NULL OR duration_minutes > 0),

        CONSTRAINT activity_series_ends_on_check
          CHECK (ends_on IS NULL OR ends_on >= start_date)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX activity_series_household_idx
        ON household.activity_series (household_id)
    `);

    await queryRunner.query(`
      CREATE TRIGGER activity_series_set_updated_at
      BEFORE UPDATE ON household.activity_series
      FOR EACH ROW
      EXECUTE FUNCTION household.set_updated_at()
    `);

    await queryRunner.query(`
      CREATE TABLE household.activities (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        household_id uuid NOT NULL,
        category_id uuid NULL,
        series_id uuid NULL,
        title varchar(150) NOT NULL,
        description text NULL,
        activity_date date NOT NULL,
        start_time time NULL,
        duration_minutes integer NULL,
        priority varchar(20) NOT NULL DEFAULT 'medium',
        status varchar(20) NOT NULL DEFAULT 'pending',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz NULL,

        CONSTRAINT activities_household_fk
          FOREIGN KEY (household_id)
          REFERENCES household.households(id)
          ON DELETE CASCADE,

        CONSTRAINT activities_category_fk
          FOREIGN KEY (category_id)
          REFERENCES household.activity_categories(id)
          ON DELETE SET NULL,

        CONSTRAINT activities_series_fk
          FOREIGN KEY (series_id)
          REFERENCES household.activity_series(id)
          ON DELETE SET NULL,

        CONSTRAINT activities_title_not_blank
          CHECK (length(btrim(title)) > 0),

        CONSTRAINT activities_priority_check
          CHECK (priority IN ('low', 'medium', 'high')),

        CONSTRAINT activities_status_check
          CHECK (status IN ('pending', 'in_progress', 'completed', 'skipped')),

        CONSTRAINT activities_duration_check
          CHECK (duration_minutes IS NULL OR duration_minutes > 0)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX activities_household_date_idx
        ON household.activities (household_id, activity_date)
    `);

    await queryRunner.query(`
      CREATE INDEX activities_household_status_idx
        ON household.activities (household_id, status)
    `);

    await queryRunner.query(`
      CREATE INDEX activities_household_category_idx
        ON household.activities (household_id, category_id)
    `);

    await queryRunner.query(`
      CREATE INDEX activities_household_series_idx
        ON household.activities (household_id, series_id)
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX activities_series_date_uq
        ON household.activities (series_id, activity_date)
        WHERE series_id IS NOT NULL AND deleted_at IS NULL
    `);

    await queryRunner.query(`
      CREATE TRIGGER activities_set_updated_at
      BEFORE UPDATE ON household.activities
      FOR EACH ROW
      EXECUTE FUNCTION household.set_updated_at()
    `);

    await queryRunner.query(`
      CREATE TABLE household.activity_reminders (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        activity_id uuid NOT NULL,
        reminder_at timestamptz NOT NULL,
        status varchar(20) NOT NULL DEFAULT 'pending',
        sent_at timestamptz NULL,
        created_at timestamptz NOT NULL DEFAULT now(),

        CONSTRAINT activity_reminders_activity_fk
          FOREIGN KEY (activity_id)
          REFERENCES household.activities(id)
          ON DELETE CASCADE,

        CONSTRAINT activity_reminders_status_check
          CHECK (status IN ('pending', 'sent', 'cancelled', 'failed'))
      )
    `);

    await queryRunner.query(`
      CREATE INDEX activity_reminders_activity_idx
        ON household.activity_reminders (activity_id, reminder_at, status)
    `);

    await queryRunner.query(`
      REVOKE ALL ON TABLE
        household.activity_categories,
        household.activity_series,
        household.activities,
        household.activity_reminders
      FROM PUBLIC, anon, authenticated
    `);
  }

  /**
   * Drops all Life Planning tables in reverse dependency order.
   *
   * @param queryRunner - TypeORM query runner.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS household.activity_reminders`);
    await queryRunner.query(`DROP TABLE IF EXISTS household.activities`);
    await queryRunner.query(`DROP TABLE IF EXISTS household.activity_series`);
    await queryRunner.query(`DROP TABLE IF EXISTS household.activity_categories`);
  }
}
