import type { EntityManager } from 'typeorm';
import type {
  ActivityPriority,
  ActivityStatus,
  RecurrenceFrequency,
  ReminderStatus,
} from '../planning.types';

/**
 * Represents a system or household activity category.
 */
export interface PlanningCategory {
  id: string;
  householdId: string | null;
  name: string;
  code: string;
  color: string | null;
  icon: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Represents an embedded category reference on an activity response.
 */
export interface PlanningCategorySummary {
  id: string;
  name: string;
  code: string;
  color: string | null;
  icon: string | null;
}

/**
 * Represents a reminder attached to an activity.
 */
export interface PlanningReminder {
  id: string;
  activityId: string;
  reminderAt: Date;
  status: ReminderStatus;
  sentAt: Date | null;
  createdAt: Date;
}

/**
 * Represents an activity occurrence with computed overdue status and optional category/reminders.
 */
export interface PlanningActivity {
  id: string;
  householdId: string;
  categoryId: string | null;
  seriesId: string | null;
  title: string;
  description: string | null;
  activityDate: string;
  startTime: string | null;
  durationMinutes: number | null;
  priority: ActivityPriority;
  status: ActivityStatus;
  isOverdue: boolean;
  category: PlanningCategorySummary | null;
  reminders?: PlanningReminder[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Represents a recurring activity series rule.
 */
export interface PlanningSeries {
  id: string;
  householdId: string;
  categoryId: string | null;
  title: string;
  description: string | null;
  startDate: string;
  startTime: string | null;
  durationMinutes: number | null;
  priority: ActivityPriority;
  frequency: RecurrenceFrequency;
  interval: number;
  weekdays: number[] | null;
  endsOn: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Represents aggregated Life Planning dashboard statistics for a household.
 */
export interface PlanningSummary {
  todaysActivities: number;
  completed: number;
  upcoming: number;
  overdue: number;
  totalActivities: number;
}

/**
 * Input payload for creating a new activity.
 */
export interface CreateActivityInput {
  householdId: string;
  categoryId?: string | null;
  seriesId?: string | null;
  title: string;
  description?: string | null;
  activityDate: string;
  startTime?: string | null;
  durationMinutes?: number | null;
  priority: ActivityPriority;
  status?: ActivityStatus;
}

/**
 * Input payload for updating an existing activity.
 */
export interface UpdateActivityInput {
  categoryId?: string | null;
  title?: string;
  description?: string | null;
  activityDate?: string;
  startTime?: string | null;
  durationMinutes?: number | null;
  priority?: ActivityPriority;
  status?: ActivityStatus;
}

/**
 * Filter, sorting, and pagination options for querying activities.
 */
export interface ActivityListFilter {
  householdId: string;
  todayDate: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  categoryId?: string;
  status?: ActivityStatus;
  priority?: ActivityPriority;
  overdueOnly?: boolean;
  sortBy?: 'activityDate' | 'priority' | 'status' | 'createdAt' | 'title';
  sortOrder?: 'ASC' | 'DESC';
  limit: number;
  offset: number;
}

/**
 * Input payload for creating a custom category.
 */
export interface CreateCategoryInput {
  householdId: string;
  name: string;
  code: string;
  color?: string | null;
  icon?: string | null;
  sortOrder?: number;
}

/**
 * Input payload for updating a custom category.
 */
export interface UpdateCategoryInput {
  name?: string;
  color?: string | null;
  icon?: string | null;
  isActive?: boolean;
  sortOrder?: number;
}

/**
 * Input payload for creating a recurring series.
 */
export interface CreateSeriesInput {
  householdId: string;
  categoryId?: string | null;
  title: string;
  description?: string | null;
  startDate: string;
  startTime?: string | null;
  durationMinutes?: number | null;
  priority: ActivityPriority;
  frequency: RecurrenceFrequency;
  interval: number;
  weekdays?: number[] | null;
  endsOn?: string | null;
}

/**
 * Input payload for updating a recurring series.
 */
export interface UpdateSeriesInput {
  categoryId?: string | null;
  title?: string;
  description?: string | null;
  startTime?: string | null;
  durationMinutes?: number | null;
  priority?: ActivityPriority;
  endsOn?: string | null;
  isActive?: boolean;
}

/** Domain error thrown when a referenced category is not found or not accessible. */
export class PlanningCategoryNotFoundError extends Error {}

/** Domain error thrown when a category code already exists in the household scope. */
export class DuplicateCategoryCodeError extends Error {}

/** Domain error thrown when attempting to modify or delete a system category. */
export class SystemCategoryReadonlyError extends Error {}

/** Domain error thrown when an activity is not found within the household. */
export class ActivityNotFoundError extends Error {}

/** Domain error thrown when a recurring series is not found within the household. */
export class SeriesNotFoundError extends Error {}

/** Domain error thrown when a reminder is not found within the household. */
export class ReminderNotFoundError extends Error {}

/**
 * Contract for household-scoped activity persistence.
 */
export abstract class PlanningActivityRepository {
  abstract create(
    input: CreateActivityInput,
    todayDate: string,
    manager?: EntityManager,
  ): Promise<PlanningActivity>;

  abstract createManyForSeries(
    inputs: CreateActivityInput[],
    manager: EntityManager,
  ): Promise<number>;

  abstract findById(
    householdId: string,
    activityId: string,
    todayDate: string,
    manager?: EntityManager,
  ): Promise<PlanningActivity | null>;

  abstract list(filter: ActivityListFilter): Promise<PlanningActivity[]>;

  abstract count(filter: Omit<ActivityListFilter, 'limit' | 'offset' | 'sortBy' | 'sortOrder'>): Promise<number>;

  abstract update(
    householdId: string,
    activityId: string,
    input: UpdateActivityInput,
    todayDate: string,
    manager?: EntityManager,
  ): Promise<PlanningActivity | null>;

  abstract softDelete(
    householdId: string,
    activityId: string,
    manager?: EntityManager,
  ): Promise<boolean>;

  abstract summary(householdId: string, todayDate: string): Promise<PlanningSummary>;
}

/**
 * Contract for system and household activity category persistence.
 */
export abstract class PlanningCategoryRepository {
  abstract listAvailable(householdId?: string | null): Promise<PlanningCategory[]>;

  abstract findAccessibleById(
    householdId: string,
    categoryId: string,
    manager?: EntityManager,
  ): Promise<PlanningCategory | null>;

  abstract findById(categoryId: string): Promise<PlanningCategory | null>;

  abstract create(input: CreateCategoryInput): Promise<PlanningCategory>;

  abstract update(
    householdId: string,
    categoryId: string,
    input: UpdateCategoryInput,
  ): Promise<PlanningCategory | null>;

  abstract deactivate(householdId: string, categoryId: string): Promise<boolean>;
}

/**
 * Contract for recurring activity series persistence.
 */
export abstract class PlanningSeriesRepository {
  abstract list(householdId: string): Promise<PlanningSeries[]>;

  abstract findById(
    householdId: string,
    seriesId: string,
    manager?: EntityManager,
  ): Promise<PlanningSeries | null>;

  abstract create(
    input: CreateSeriesInput,
    manager?: EntityManager,
  ): Promise<PlanningSeries>;

  abstract update(
    householdId: string,
    seriesId: string,
    input: UpdateSeriesInput,
  ): Promise<PlanningSeries | null>;

  abstract deactivate(householdId: string, seriesId: string): Promise<boolean>;
}

/**
 * Contract for activity reminder persistence.
 */
export abstract class PlanningReminderRepository {
  abstract listForActivity(
    householdId: string,
    activityId: string,
  ): Promise<PlanningReminder[]>;

  abstract findById(
    householdId: string,
    reminderId: string,
  ): Promise<PlanningReminder | null>;

  abstract create(
    activityId: string,
    reminderAt: Date,
    manager?: EntityManager,
  ): Promise<PlanningReminder>;

  abstract update(
    householdId: string,
    reminderId: string,
    updates: { reminderAt?: Date; status?: ReminderStatus },
  ): Promise<PlanningReminder | null>;

  abstract cancelPendingForActivity(
    activityId: string,
    manager?: EntityManager,
  ): Promise<void>;

  abstract delete(householdId: string, reminderId: string): Promise<boolean>;
}
