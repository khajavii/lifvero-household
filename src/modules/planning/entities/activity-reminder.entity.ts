import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { ReminderStatus } from '../planning.types';

/**
 * Represents a scheduled reminder for an individual activity.
 *
 * Maps to `household.activity_reminders`.
 */
@Entity({ schema: 'household', name: 'activity_reminders', synchronize: false })
export class ActivityReminderEntity {
  /** Unique reminder identifier. */
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Associated activity identifier. */
  @Column({ name: 'activity_id', type: 'uuid' })
  activityId!: string;

  /** Scheduled reminder timestamp. */
  @Column({ name: 'reminder_at', type: 'timestamptz' })
  reminderAt!: Date;

  /** Delivery status (`pending`, `sent`, `cancelled`, `failed`). */
  @Column({ type: 'varchar', length: 20, default: ReminderStatus.PENDING })
  status!: ReminderStatus;

  /** Timestamp when the reminder was delivered, or null if not yet sent. */
  @Column({ name: 'sent_at', type: 'timestamptz', nullable: true })
  sentAt!: Date | null;

  /** Creation timestamp. */
  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt!: Date;
}
