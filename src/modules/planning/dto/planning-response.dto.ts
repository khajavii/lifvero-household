import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationResource } from '../../../common/pagination';
import {
  ActivityPriority,
  ActivityStatus,
  RecurrenceFrequency,
  ReminderStatus,
} from '../planning.types';

/**
 * Swagger DTO representing an activity category.
 */
export class ActivityCategoryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  householdId!: string | null;

  @ApiProperty({ example: 'Work' })
  name!: string;

  @ApiProperty({ example: 'work' })
  code!: string;

  @ApiPropertyOptional({ example: '#F97316', nullable: true })
  color!: string | null;

  @ApiPropertyOptional({ example: 'briefcase', nullable: true })
  icon!: string | null;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ example: 1 })
  sortOrder!: number;
}

/**
 * Swagger DTO representing embedded category metadata on an activity.
 */
export class ActivityCategorySummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Work' })
  name!: string;

  @ApiProperty({ example: 'work' })
  code!: string;

  @ApiPropertyOptional({ example: '#F97316', nullable: true })
  color!: string | null;

  @ApiPropertyOptional({ example: 'briefcase', nullable: true })
  icon!: string | null;
}

/**
 * Swagger DTO representing an activity reminder.
 */
export class ActivityReminderDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  activityId!: string;

  @ApiProperty({ format: 'date-time' })
  reminderAt!: Date;

  @ApiProperty({ enum: ReminderStatus, example: ReminderStatus.PENDING })
  status!: ReminderStatus;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  sentAt!: Date | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: Date;
}

/**
 * Swagger DTO representing a Life Planning activity.
 */
export class ActivityDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  householdId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  categoryId!: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  seriesId!: string | null;

  @ApiProperty({ example: 'Read a book' })
  title!: string;

  @ApiPropertyOptional({ example: 'Chapter 4 notes', nullable: true })
  description!: string | null;

  @ApiProperty({ example: '2026-11-29' })
  activityDate!: string;

  @ApiPropertyOptional({ example: '09:00', nullable: true })
  startTime!: string | null;

  @ApiPropertyOptional({ example: 60, nullable: true })
  durationMinutes!: number | null;

  @ApiProperty({ enum: ActivityPriority, example: ActivityPriority.MEDIUM })
  priority!: ActivityPriority;

  @ApiProperty({ enum: ActivityStatus, example: ActivityStatus.PENDING })
  status!: ActivityStatus;

  @ApiProperty({ example: false })
  isOverdue!: boolean;

  @ApiPropertyOptional({ type: ActivityCategorySummaryDto, nullable: true })
  category!: ActivityCategorySummaryDto | null;

  @ApiPropertyOptional({ type: [ActivityReminderDto] })
  reminders?: ActivityReminderDto[];

  @ApiProperty({ format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: Date;
}

/**
 * Swagger DTO representing a paginated list of activities.
 */
export class ActivityPageDto {
  @ApiProperty({ type: [ActivityDto] })
  result!: ActivityDto[];

  @ApiProperty({ type: PaginationResource })
  pagination!: PaginationResource;
}

/**
 * Swagger DTO representing dashboard summary statistics.
 */
export class PlanningSummaryDto {
  @ApiProperty({ example: 5 })
  todaysActivities!: number;

  @ApiProperty({ example: 2 })
  completed!: number;

  @ApiProperty({ example: 8 })
  upcoming!: number;

  @ApiProperty({ example: 1 })
  overdue!: number;

  @ApiProperty({ example: 15 })
  totalActivities!: number;
}

/**
 * Swagger DTO representing a recurring activity series.
 */
export class ActivitySeriesDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  householdId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  categoryId!: string | null;

  @ApiProperty({ example: 'Morning Exercise' })
  title!: string;

  @ApiPropertyOptional({ nullable: true })
  description!: string | null;

  @ApiProperty({ example: '2026-11-29' })
  startDate!: string;

  @ApiPropertyOptional({ example: '07:00', nullable: true })
  startTime!: string | null;

  @ApiPropertyOptional({ example: 45, nullable: true })
  durationMinutes!: number | null;

  @ApiProperty({ enum: ActivityPriority, example: ActivityPriority.MEDIUM })
  priority!: ActivityPriority;

  @ApiProperty({ enum: RecurrenceFrequency, example: RecurrenceFrequency.WEEKLY })
  frequency!: RecurrenceFrequency;

  @ApiProperty({ example: 1 })
  interval!: number;

  @ApiPropertyOptional({ type: [Number], nullable: true, example: [1, 3, 5] })
  weekdays!: number[] | null;

  @ApiPropertyOptional({ example: '2026-12-31', nullable: true })
  endsOn!: string | null;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: Date;
}
