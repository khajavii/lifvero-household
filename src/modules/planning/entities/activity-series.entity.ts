import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { ActivityPriority, RecurrenceFrequency } from '../planning.types';

/**
 * Represents a recurring activity rule.
 *
 * Maps to `household.activity_series`. Stores recurrence metadata separately from
 * individual activity occurrences in `household.activities`.
 */
@Entity({ schema: 'household', name: 'activity_series', synchronize: false })
export class ActivitySeriesEntity {
  /** Unique series identifier. */
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Owning household identifier. */
  @Column({ name: 'household_id', type: 'uuid' })
  householdId!: string;

  /** Optional category identifier. */
  @Column({ name: 'category_id', type: 'uuid', nullable: true })
  categoryId!: string | null;

  /** Title template for generated occurrences. */
  @Column({ type: 'varchar', length: 150 })
  title!: string;

  /** Optional description template for generated occurrences. */
  @Column({ type: 'text', nullable: true })
  description!: string | null;

  /** First date of the recurrence series (YYYY-MM-DD). */
  @Column({ name: 'start_date', type: 'date' })
  startDate!: string;

  /** Optional start time for generated occurrences (HH:MM:SS). */
  @Column({ name: 'start_time', type: 'time', nullable: true })
  startTime!: string | null;

  /** Optional duration in minutes for generated occurrences. */
  @Column({ name: 'duration_minutes', type: 'integer', nullable: true })
  durationMinutes!: number | null;

  /** Priority level assigned to generated occurrences. */
  @Column({ type: 'varchar', length: 20, default: ActivityPriority.MEDIUM })
  priority!: ActivityPriority;

  /** Recurrence frequency (`daily`, `weekly`, `monthly`). */
  @Column({ type: 'varchar', length: 20 })
  frequency!: RecurrenceFrequency;

  /** Recurrence interval multiplier (e.g. every 2 weeks). */
  @Column({ type: 'integer', default: 1 })
  interval!: number;

  /** Optional array of weekday indices (0 = Sunday .. 6 = Saturday) for weekly series. */
  @Column({ type: 'jsonb', nullable: true })
  weekdays!: number[] | null;

  /** Optional inclusive end date for occurrence generation (YYYY-MM-DD). */
  @Column({ name: 'ends_on', type: 'date', nullable: true })
  endsOn!: string | null;

  /** Indicates whether the recurrence series is active. */
  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  /** Creation timestamp. */
  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt!: Date;

  /** Last update timestamp. */
  @Column({ name: 'updated_at', type: 'timestamptz', default: () => 'now()' })
  updatedAt!: Date;
}
