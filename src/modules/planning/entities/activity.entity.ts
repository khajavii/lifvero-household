import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { ActivityPriority, ActivityStatus } from '../planning.types';

/**
 * Represents a scheduled or unscheduled household activity occurrence.
 *
 * Maps to `household.activities`. Supports soft deletion via `deletedAt`.
 */
@Entity({ schema: 'household', name: 'activities', synchronize: false })
export class ActivityEntity {
  /** Unique activity identifier. */
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Owning household identifier. */
  @Column({ name: 'household_id', type: 'uuid' })
  householdId!: string;

  /** Optional category identifier. */
  @Column({ name: 'category_id', type: 'uuid', nullable: true })
  categoryId!: string | null;

  /** Optional parent recurrence series identifier. */
  @Column({ name: 'series_id', type: 'uuid', nullable: true })
  seriesId!: string | null;

  /** Activity title. */
  @Column({ type: 'varchar', length: 150 })
  title!: string;

  /** Optional detailed notes or description. */
  @Column({ type: 'text', nullable: true })
  description!: string | null;

  /** Scheduled date in YYYY-MM-DD format. */
  @Column({ name: 'activity_date', type: 'date' })
  activityDate!: string;

  /** Optional start time in HH:MM:SS format. */
  @Column({ name: 'start_time', type: 'time', nullable: true })
  startTime!: string | null;

  /** Optional duration in minutes. */
  @Column({ name: 'duration_minutes', type: 'integer', nullable: true })
  durationMinutes!: number | null;

  /** Priority level (`low`, `medium`, `high`). */
  @Column({ type: 'varchar', length: 20, default: ActivityPriority.MEDIUM })
  priority!: ActivityPriority;

  /** Current execution status (`pending`, `in_progress`, `completed`, `skipped`). */
  @Column({ type: 'varchar', length: 20, default: ActivityStatus.PENDING })
  status!: ActivityStatus;

  /** Creation timestamp. */
  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt!: Date;

  /** Last update timestamp. */
  @Column({ name: 'updated_at', type: 'timestamptz', default: () => 'now()' })
  updatedAt!: Date;

  /** Soft-deletion timestamp, or null when active. */
  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;
}
