import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { messages } from '../../../messages';
import {
  ActivityPriority,
  ActivityStatus,
  RecurrenceFrequency,
  ReminderStatus,
} from '../planning.types';

const datePattern = /^(?!0000)\d{4}-\d{2}-\d{2}$/;
const timePattern = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const queryInt = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;

const queryBool = ({ value }: { value: unknown }): unknown => {
  if (value === 'true' || value === true || value === '1' || value === 1) return true;
  if (value === 'false' || value === false || value === '0' || value === 0) return false;
  return value;
};

const provided = (_object: unknown, value: unknown): boolean =>
  value !== undefined && value !== null;

/**
 * Optional inline recurrence configuration when creating an activity.
 */
export class InlineRecurrenceDto {
  @ApiProperty({ enum: RecurrenceFrequency, example: RecurrenceFrequency.WEEKLY })
  @IsEnum(RecurrenceFrequency, { message: messages.planning.VALIDATION_FREQUENCY_INVALID })
  frequency!: RecurrenceFrequency;

  @ApiPropertyOptional({ type: Number, example: 1, default: 1 })
  @ValidateIf(provided)
  @IsInt({ message: messages.planning.VALIDATION_INTERVAL_INVALID })
  @Min(1, { message: messages.planning.VALIDATION_INTERVAL_INVALID })
  @Max(365, { message: messages.planning.VALIDATION_INTERVAL_INVALID })
  interval?: number;

  @ApiPropertyOptional({ type: [Number], example: [1, 3, 5] })
  @ValidateIf(provided)
  @IsArray({ message: messages.planning.VALIDATION_WEEKDAYS_INVALID })
  @ArrayMaxSize(7)
  @IsInt({ each: true, message: messages.planning.VALIDATION_WEEKDAYS_INVALID })
  @Min(0, { each: true, message: messages.planning.VALIDATION_WEEKDAYS_INVALID })
  @Max(6, { each: true, message: messages.planning.VALIDATION_WEEKDAYS_INVALID })
  weekdays?: number[];

  @ApiPropertyOptional({ type: String, example: '2026-12-31' })
  @ValidateIf(provided)
  @IsString()
  @Matches(datePattern, { message: messages.planning.VALIDATION_DATE_INVALID })
  @IsISO8601({ strict: true }, { message: messages.planning.VALIDATION_DATE_INVALID })
  endsOn?: string;
}

/**
 * DTO for creating a new activity (or recurring series of activities).
 */
export class CreateActivityDto {
  @ApiProperty({ example: 'Read a book', maxLength: 150 })
  @Transform(trim)
  @IsString({ message: messages.planning.VALIDATION_TITLE_REQUIRED })
  @MinLength(1, { message: messages.planning.VALIDATION_TITLE_REQUIRED })
  @MaxLength(150, { message: messages.planning.VALIDATION_TITLE_LENGTH })
  title!: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @ValidateIf(provided)
  @IsUUID('4', { message: messages.planning.VALIDATION_CATEGORY_ID_INVALID })
  categoryId?: string | null;

  @ApiProperty({ example: '2026-11-29' })
  @IsString({ message: messages.planning.VALIDATION_DATE_REQUIRED })
  @Matches(datePattern, { message: messages.planning.VALIDATION_DATE_INVALID })
  @IsISO8601({ strict: true }, { message: messages.planning.VALIDATION_DATE_INVALID })
  activityDate!: string;

  @ApiPropertyOptional({ example: '09:00', nullable: true })
  @ValidateIf(provided)
  @IsString({ message: messages.planning.VALIDATION_TIME_INVALID })
  @Matches(timePattern, { message: messages.planning.VALIDATION_TIME_INVALID })
  startTime?: string | null;

  @ApiPropertyOptional({ example: 60, nullable: true })
  @ValidateIf(provided)
  @IsInt({ message: messages.planning.VALIDATION_DURATION_INVALID })
  @Min(1, { message: messages.planning.VALIDATION_DURATION_INVALID })
  @Max(1440, { message: messages.planning.VALIDATION_DURATION_INVALID })
  durationMinutes?: number | null;

  @ApiPropertyOptional({ enum: ActivityPriority, default: ActivityPriority.MEDIUM })
  @ValidateIf(provided)
  @IsEnum(ActivityPriority, { message: messages.planning.VALIDATION_PRIORITY_INVALID })
  priority?: ActivityPriority;

  @ApiPropertyOptional({ example: 'Finish chapter 4 and take notes', nullable: true })
  @ValidateIf(provided)
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({ type: InlineRecurrenceDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => InlineRecurrenceDto)
  recurrence?: InlineRecurrenceDto;

  @ApiPropertyOptional({ example: '2026-11-29T08:45:00.000Z', nullable: true })
  @ValidateIf(provided)
  @IsISO8601({ strict: true }, { message: messages.planning.VALIDATION_REMINDER_AT_INVALID })
  reminderAt?: string | null;

  @ApiPropertyOptional({ example: 'Asia/Tehran' })
  @ValidateIf(provided)
  @IsString()
  @MaxLength(64)
  timezone?: string;
}

/**
 * DTO for updating an existing activity.
 */
export class UpdateActivityDto {
  @ApiPropertyOptional({ example: 'Read a book (Updated)', maxLength: 150 })
  @ValidateIf(provided)
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: messages.planning.VALIDATION_TITLE_REQUIRED })
  @MaxLength(150, { message: messages.planning.VALIDATION_TITLE_LENGTH })
  title?: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @ValidateIf((_o, val) => val !== undefined && val !== null)
  @IsUUID('4', { message: messages.planning.VALIDATION_CATEGORY_ID_INVALID })
  categoryId?: string | null;

  @ApiPropertyOptional({ example: '2026-11-30' })
  @ValidateIf(provided)
  @IsString()
  @Matches(datePattern, { message: messages.planning.VALIDATION_DATE_INVALID })
  @IsISO8601({ strict: true }, { message: messages.planning.VALIDATION_DATE_INVALID })
  activityDate?: string;

  @ApiPropertyOptional({ example: '10:30', nullable: true })
  @ValidateIf((_o, val) => val !== undefined && val !== null)
  @IsString({ message: messages.planning.VALIDATION_TIME_INVALID })
  @Matches(timePattern, { message: messages.planning.VALIDATION_TIME_INVALID })
  startTime?: string | null;

  @ApiPropertyOptional({ example: 45, nullable: true })
  @ValidateIf((_o, val) => val !== undefined && val !== null)
  @IsInt({ message: messages.planning.VALIDATION_DURATION_INVALID })
  @Min(1, { message: messages.planning.VALIDATION_DURATION_INVALID })
  @Max(1440, { message: messages.planning.VALIDATION_DURATION_INVALID })
  durationMinutes?: number | null;

  @ApiPropertyOptional({ enum: ActivityPriority })
  @ValidateIf(provided)
  @IsEnum(ActivityPriority, { message: messages.planning.VALIDATION_PRIORITY_INVALID })
  priority?: ActivityPriority;

  @ApiPropertyOptional({ enum: ActivityStatus })
  @ValidateIf(provided)
  @IsEnum(ActivityStatus, { message: messages.planning.VALIDATION_STATUS_INVALID })
  status?: ActivityStatus;

  @ApiPropertyOptional({ example: 'Updated notes', nullable: true })
  @ValidateIf((_o, val) => val !== undefined && val !== null)
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  description?: string | null;
}

/**
 * DTO for updating an activity status.
 */
export class UpdateActivityStatusDto {
  @ApiProperty({ enum: ActivityStatus, example: ActivityStatus.COMPLETED })
  @IsEnum(ActivityStatus, { message: messages.planning.VALIDATION_STATUS_INVALID })
  status!: ActivityStatus;
}

/**
 * Query DTO for listing and filtering activities across Calendar and List views.
 */
export class ActivityQueryDto {
  @ApiPropertyOptional({ type: Number, example: 1 })
  @ValidateIf(provided)
  @Transform(queryInt)
  @IsInt({ message: messages.planning.VALIDATION_PAGE_INVALID })
  @Min(1, { message: messages.planning.VALIDATION_PAGE_INVALID })
  page?: number;

  @ApiPropertyOptional({ type: Number, example: 20 })
  @ValidateIf(provided)
  @Transform(queryInt)
  @IsInt({ message: messages.planning.VALIDATION_LIMIT_INVALID })
  @Min(1, { message: messages.planning.VALIDATION_LIMIT_INVALID })
  @Max(500, { message: messages.planning.VALIDATION_LIMIT_INVALID })
  limit?: number;

  @ApiPropertyOptional({ example: '2026-11-23' })
  @ValidateIf(provided)
  @IsString()
  @Matches(datePattern, { message: messages.planning.VALIDATION_DATE_INVALID })
  @IsISO8601({ strict: true }, { message: messages.planning.VALIDATION_DATE_INVALID })
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-11-29' })
  @ValidateIf(provided)
  @IsString()
  @Matches(datePattern, { message: messages.planning.VALIDATION_DATE_INVALID })
  @IsISO8601({ strict: true }, { message: messages.planning.VALIDATION_DATE_INVALID })
  endDate?: string;

  @ApiPropertyOptional({ example: 'Read' })
  @ValidateIf(provided)
  @Transform(trim)
  @IsString()
  @MaxLength(150)
  search?: string;

  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @ValidateIf(provided)
  @IsUUID('4', { message: messages.planning.VALIDATION_CATEGORY_ID_INVALID })
  categoryId?: string;

  @ApiPropertyOptional({ enum: ActivityStatus })
  @ValidateIf(provided)
  @IsEnum(ActivityStatus, { message: messages.planning.VALIDATION_STATUS_INVALID })
  status?: ActivityStatus;

  @ApiPropertyOptional({ enum: ActivityPriority })
  @ValidateIf(provided)
  @IsEnum(ActivityPriority, { message: messages.planning.VALIDATION_PRIORITY_INVALID })
  priority?: ActivityPriority;

  @ApiPropertyOptional({ type: Boolean, example: false })
  @ValidateIf(provided)
  @Transform(queryBool)
  @IsBoolean()
  overdueOnly?: boolean;

  @ApiPropertyOptional({ enum: ['activityDate', 'priority', 'status', 'createdAt', 'title'] })
  @ValidateIf(provided)
  @IsIn(['activityDate', 'priority', 'status', 'createdAt', 'title'])
  sortBy?: 'activityDate' | 'priority' | 'status' | 'createdAt' | 'title';

  @ApiPropertyOptional({ enum: ['ASC', 'DESC'] })
  @ValidateIf(provided)
  @IsIn(['ASC', 'DESC'])
  sortOrder?: 'ASC' | 'DESC';

  @ApiPropertyOptional({ example: 'Asia/Tehran' })
  @ValidateIf(provided)
  @IsString()
  @MaxLength(64)
  timezone?: string;
}

/**
 * Query DTO for timezone-aware summary or detail requests.
 */
export class PlanningTimezoneQueryDto {
  @ApiPropertyOptional({ example: 'Asia/Tehran' })
  @ValidateIf(provided)
  @IsString()
  @MaxLength(64)
  timezone?: string;
}

/**
 * DTO for creating a custom household activity category.
 */
export class CreateCategoryDto {
  @ApiProperty({ example: 'Hobbies', maxLength: 80 })
  @Transform(trim)
  @IsString({ message: messages.planning.VALIDATION_CATEGORY_NAME_REQUIRED })
  @MinLength(1, { message: messages.planning.VALIDATION_CATEGORY_NAME_REQUIRED })
  @MaxLength(80, { message: messages.planning.VALIDATION_CATEGORY_NAME_LENGTH })
  name!: string;

  @ApiProperty({ example: 'hobbies', maxLength: 50 })
  @Transform(trim)
  @IsString({ message: messages.planning.VALIDATION_CATEGORY_CODE_REQUIRED })
  @MinLength(1, { message: messages.planning.VALIDATION_CATEGORY_CODE_REQUIRED })
  @MaxLength(50, { message: messages.planning.VALIDATION_CATEGORY_CODE_LENGTH })
  code!: string;

  @ApiPropertyOptional({ example: '#F97316' })
  @ValidateIf(provided)
  @Transform(trim)
  @IsString()
  @MaxLength(20)
  color?: string;

  @ApiPropertyOptional({ example: 'sparkles' })
  @ValidateIf(provided)
  @Transform(trim)
  @IsString()
  @MaxLength(50)
  icon?: string;

  @ApiPropertyOptional({ example: 10 })
  @ValidateIf(provided)
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

/**
 * DTO for updating a custom household activity category.
 */
export class UpdateCategoryDto {
  @ApiPropertyOptional({ example: 'Creative Hobbies', maxLength: 80 })
  @ValidateIf(provided)
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: messages.planning.VALIDATION_CATEGORY_NAME_REQUIRED })
  @MaxLength(80, { message: messages.planning.VALIDATION_CATEGORY_NAME_LENGTH })
  name?: string;

  @ApiPropertyOptional({ example: '#EC4899', nullable: true })
  @ValidateIf((_o, val) => val !== undefined && val !== null)
  @Transform(trim)
  @IsString()
  @MaxLength(20)
  color?: string | null;

  @ApiPropertyOptional({ example: 'palette', nullable: true })
  @ValidateIf((_o, val) => val !== undefined && val !== null)
  @Transform(trim)
  @IsString()
  @MaxLength(50)
  icon?: string | null;

  @ApiPropertyOptional({ type: Boolean })
  @ValidateIf(provided)
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: 10 })
  @ValidateIf(provided)
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

/**
 * DTO for creating a recurring activity series.
 */
export class CreateSeriesDto {
  @ApiProperty({ example: 'Morning Exercise', maxLength: 150 })
  @Transform(trim)
  @IsString({ message: messages.planning.VALIDATION_TITLE_REQUIRED })
  @MinLength(1, { message: messages.planning.VALIDATION_TITLE_REQUIRED })
  @MaxLength(150, { message: messages.planning.VALIDATION_TITLE_LENGTH })
  title!: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @ValidateIf(provided)
  @IsUUID('4', { message: messages.planning.VALIDATION_CATEGORY_ID_INVALID })
  categoryId?: string | null;

  @ApiProperty({ example: '2026-11-29' })
  @IsString({ message: messages.planning.VALIDATION_DATE_REQUIRED })
  @Matches(datePattern, { message: messages.planning.VALIDATION_DATE_INVALID })
  @IsISO8601({ strict: true }, { message: messages.planning.VALIDATION_DATE_INVALID })
  startDate!: string;

  @ApiPropertyOptional({ example: '07:00', nullable: true })
  @ValidateIf(provided)
  @IsString()
  @Matches(timePattern, { message: messages.planning.VALIDATION_TIME_INVALID })
  startTime?: string | null;

  @ApiPropertyOptional({ example: 45, nullable: true })
  @ValidateIf(provided)
  @IsInt()
  @Min(1, { message: messages.planning.VALIDATION_DURATION_INVALID })
  @Max(1440, { message: messages.planning.VALIDATION_DURATION_INVALID })
  durationMinutes?: number | null;

  @ApiPropertyOptional({ enum: ActivityPriority, default: ActivityPriority.MEDIUM })
  @ValidateIf(provided)
  @IsEnum(ActivityPriority, { message: messages.planning.VALIDATION_PRIORITY_INVALID })
  priority?: ActivityPriority;

  @ApiPropertyOptional({ example: '30 min cardio', nullable: true })
  @ValidateIf(provided)
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiProperty({ enum: RecurrenceFrequency, example: RecurrenceFrequency.WEEKLY })
  @IsEnum(RecurrenceFrequency, { message: messages.planning.VALIDATION_FREQUENCY_INVALID })
  frequency!: RecurrenceFrequency;

  @ApiPropertyOptional({ type: Number, example: 1, default: 1 })
  @ValidateIf(provided)
  @IsInt({ message: messages.planning.VALIDATION_INTERVAL_INVALID })
  @Min(1, { message: messages.planning.VALIDATION_INTERVAL_INVALID })
  @Max(365, { message: messages.planning.VALIDATION_INTERVAL_INVALID })
  interval?: number;

  @ApiPropertyOptional({ type: [Number], example: [1, 3, 5] })
  @ValidateIf(provided)
  @IsArray({ message: messages.planning.VALIDATION_WEEKDAYS_INVALID })
  @ArrayMaxSize(7)
  @IsInt({ each: true, message: messages.planning.VALIDATION_WEEKDAYS_INVALID })
  @Min(0, { each: true, message: messages.planning.VALIDATION_WEEKDAYS_INVALID })
  @Max(6, { each: true, message: messages.planning.VALIDATION_WEEKDAYS_INVALID })
  weekdays?: number[];

  @ApiPropertyOptional({ example: '2026-12-31', nullable: true })
  @ValidateIf(provided)
  @IsString()
  @Matches(datePattern, { message: messages.planning.VALIDATION_DATE_INVALID })
  @IsISO8601({ strict: true }, { message: messages.planning.VALIDATION_DATE_INVALID })
  endsOn?: string | null;
}

/**
 * DTO for updating a recurring activity series.
 */
export class UpdateSeriesDto {
  @ApiPropertyOptional({ example: 'Morning Run', maxLength: 150 })
  @ValidateIf(provided)
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: messages.planning.VALIDATION_TITLE_REQUIRED })
  @MaxLength(150, { message: messages.planning.VALIDATION_TITLE_LENGTH })
  title?: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @ValidateIf((_o, val) => val !== undefined && val !== null)
  @IsUUID('4', { message: messages.planning.VALIDATION_CATEGORY_ID_INVALID })
  categoryId?: string | null;

  @ApiPropertyOptional({ example: 'Updated series notes', nullable: true })
  @ValidateIf((_o, val) => val !== undefined && val !== null)
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({ example: '07:30', nullable: true })
  @ValidateIf((_o, val) => val !== undefined && val !== null)
  @IsString()
  @Matches(timePattern, { message: messages.planning.VALIDATION_TIME_INVALID })
  startTime?: string | null;

  @ApiPropertyOptional({ example: 30, nullable: true })
  @ValidateIf((_o, val) => val !== undefined && val !== null)
  @IsInt()
  @Min(1, { message: messages.planning.VALIDATION_DURATION_INVALID })
  @Max(1440, { message: messages.planning.VALIDATION_DURATION_INVALID })
  durationMinutes?: number | null;

  @ApiPropertyOptional({ enum: ActivityPriority })
  @ValidateIf(provided)
  @IsEnum(ActivityPriority, { message: messages.planning.VALIDATION_PRIORITY_INVALID })
  priority?: ActivityPriority;

  @ApiPropertyOptional({ example: '2026-12-31', nullable: true })
  @ValidateIf((_o, val) => val !== undefined && val !== null)
  @IsString()
  @Matches(datePattern, { message: messages.planning.VALIDATION_DATE_INVALID })
  @IsISO8601({ strict: true }, { message: messages.planning.VALIDATION_DATE_INVALID })
  endsOn?: string | null;

  @ApiPropertyOptional({ type: Boolean })
  @ValidateIf(provided)
  @IsBoolean()
  isActive?: boolean;
}

/**
 * DTO for creating an activity reminder.
 */
export class CreateReminderDto {
  @ApiProperty({ example: '2026-11-29T08:45:00.000Z' })
  @IsISO8601({ strict: true }, { message: messages.planning.VALIDATION_REMINDER_AT_INVALID })
  reminderAt!: string;
}

/**
 * DTO for updating an activity reminder.
 */
export class UpdateReminderDto {
  @ApiPropertyOptional({ example: '2026-11-29T08:30:00.000Z' })
  @ValidateIf(provided)
  @IsISO8601({ strict: true }, { message: messages.planning.VALIDATION_REMINDER_AT_INVALID })
  reminderAt?: string;

  @ApiPropertyOptional({ enum: ReminderStatus })
  @ValidateIf(provided)
  @IsEnum(ReminderStatus, { message: messages.planning.VALIDATION_REMINDER_STATUS_INVALID })
  status?: ReminderStatus;
}
