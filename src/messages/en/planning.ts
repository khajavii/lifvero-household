/**
 * English messages, Swagger documentation strings, and validation messages for the Life Planning module.
 */
export const PlanningMessages = {
    // Swagger tags
    PLANNING_TAG: 'Life Planning',

    // Swagger summaries
    CREATE_ACTIVITY: 'Create a life planning activity',
    LIST_ACTIVITIES: 'List life planning activities',
    GET_ACTIVITY: 'Get life planning activity details',
    UPDATE_ACTIVITY: 'Update a life planning activity',
    DELETE_ACTIVITY: 'Soft delete a life planning activity',
    UPDATE_ACTIVITY_STATUS: 'Update activity status',
    PLANNING_SUMMARY: 'Get life planning dashboard summary',

    LIST_CATEGORIES: 'List activity categories',
    CREATE_CATEGORY: 'Create a custom activity category',
    UPDATE_CATEGORY: 'Update a custom activity category',
    DELETE_CATEGORY: 'Deactivate or delete a custom activity category',

    LIST_SERIES: 'List recurring activity series',
    CREATE_SERIES: 'Create a recurring activity series',
    UPDATE_SERIES: 'Update a recurring activity series',
    DELETE_SERIES: 'Delete or deactivate a recurring activity series',

    LIST_REMINDERS: 'List reminders for an activity',
    CREATE_REMINDER: 'Create a reminder for an activity',
    UPDATE_REMINDER: 'Update a reminder',
    DELETE_REMINDER: 'Delete or cancel a reminder',

    // Swagger descriptions
    CREATE_ACTIVITY_DESCRIPTION:
        'Creates a scheduled or unscheduled activity for the authenticated user household. ' +
        'Supports optional start time, duration, category, priority, recurrence series, and initial reminder.',
    LIST_ACTIVITIES_DESCRIPTION:
        'Returns paginated activities for the authenticated user household with support for calendar date range, search, category, status, priority, and sorting.',
    GET_ACTIVITY_DESCRIPTION:
        'Retrieves full details of a single activity belonging to the user household, including its category, overdue flag, and reminders.',
    UPDATE_ACTIVITY_DESCRIPTION:
        'Updates an activity title, description, date, time, duration, category, priority, or status.',
    DELETE_ACTIVITY_DESCRIPTION:
        'Soft-deletes an activity and cancels its pending reminders without removing the database record.',
    UPDATE_ACTIVITY_STATUS_DESCRIPTION:
        'Changes the status of an individual activity occurrence (pending, in_progress, completed, skipped).',
    PLANNING_SUMMARY_DESCRIPTION:
        'Returns dashboard statistics (Today Activities, Completed, Upcoming, Overdue) scoped to the user household.',

    LIST_CATEGORIES_DESCRIPTION:
        'Returns all active system categories and custom household categories.',
    CREATE_CATEGORY_DESCRIPTION:
        'Creates a custom activity category scoped to the user household.',
    UPDATE_CATEGORY_DESCRIPTION:
        'Updates a custom activity category belonging to the user household.',
    DELETE_CATEGORY_DESCRIPTION:
        'Deactivates a custom activity category belonging to the user household without deleting existing activities.',

    LIST_SERIES_DESCRIPTION:
        'Returns all recurring activity series for the user household.',
    CREATE_SERIES_DESCRIPTION:
        'Creates a recurrence rule (daily, weekly, monthly) and generates individual activity occurrences.',
    UPDATE_SERIES_DESCRIPTION:
        'Updates a recurring activity series rule.',
    DELETE_SERIES_DESCRIPTION:
        'Deactivates a recurring activity series.',

    LIST_REMINDERS_DESCRIPTION:
        'Returns all reminders associated with a specific activity.',
    CREATE_REMINDER_DESCRIPTION:
        'Adds a new reminder timestamp to an activity.',
    UPDATE_REMINDER_DESCRIPTION:
        'Updates reminder timestamp or status.',
    DELETE_REMINDER_DESCRIPTION:
        'Cancels or deletes a reminder.',

    // Success messages
    ACTIVITY_CREATED: 'Activity created successfully',
    ACTIVITY_RETRIEVED: 'Activity retrieved successfully',
    ACTIVITIES_RETRIEVED: 'Activities retrieved successfully',
    ACTIVITY_UPDATED: 'Activity updated successfully',
    ACTIVITY_DELETED: 'Activity deleted successfully',
    ACTIVITY_STATUS_UPDATED: 'Activity status updated successfully',
    SUMMARY_RETRIEVED: 'Planning summary retrieved successfully',

    CATEGORIES_RETRIEVED: 'Activity categories retrieved successfully',
    CATEGORY_CREATED: 'Activity category created successfully',
    CATEGORY_UPDATED: 'Activity category updated successfully',
    CATEGORY_DELETED: 'Activity category deleted successfully',

    SERIES_RETRIEVED: 'Activity series retrieved successfully',
    SERIES_CREATED: 'Activity series created successfully',
    SERIES_UPDATED: 'Activity series updated successfully',
    SERIES_DELETED: 'Activity series deleted successfully',

    REMINDERS_RETRIEVED: 'Activity reminders retrieved successfully',
    REMINDER_CREATED: 'Activity reminder created successfully',
    REMINDER_UPDATED: 'Activity reminder updated successfully',
    REMINDER_DELETED: 'Activity reminder deleted successfully',

    // Error messages
    ACTIVITY_NOT_FOUND: 'Activity not found',
    CATEGORY_NOT_FOUND: 'Activity category not found',
    CATEGORY_CODE_EXISTS: 'An activity category with this code already exists',
    CATEGORY_SYSTEM_READONLY: 'System categories cannot be modified or deleted',
    SERIES_NOT_FOUND: 'Activity series not found',
    REMINDER_NOT_FOUND: 'Activity reminder not found',
    INVALID_DATE_RANGE: 'End date must be on or after start date',
    INVALID_PAGINATION_BOUNDS: 'Invalid planning pagination bounds',

    // Validation messages
    VALIDATION_TITLE_REQUIRED: 'Activity title is required',
    VALIDATION_TITLE_LENGTH: 'Activity title must not exceed 150 characters',
    VALIDATION_DATE_REQUIRED: 'Activity date is required',
    VALIDATION_DATE_INVALID: 'Date must be in YYYY-MM-DD format',
    VALIDATION_TIME_INVALID: 'Start time must be in HH:MM or HH:MM:SS format',
    VALIDATION_DURATION_INVALID: 'Duration must be a positive integer in minutes',
    VALIDATION_PRIORITY_INVALID: 'Priority must be one of: low, medium, high',
    VALIDATION_STATUS_INVALID: 'Status must be one of: pending, in_progress, completed, skipped',
    VALIDATION_FREQUENCY_INVALID: 'Frequency must be one of: daily, weekly, monthly',
    VALIDATION_INTERVAL_INVALID: 'Recurrence interval must be a positive integer',
    VALIDATION_WEEKDAYS_INVALID: 'Weekdays must be an array of integers from 0 (Sunday) to 6 (Saturday)',
    VALIDATION_CATEGORY_ID_INVALID: 'Category ID must be a valid UUID',
    VALIDATION_CATEGORY_NAME_REQUIRED: 'Category name is required',
    VALIDATION_CATEGORY_NAME_LENGTH: 'Category name must not exceed 80 characters',
    VALIDATION_CATEGORY_CODE_REQUIRED: 'Category code is required',
    VALIDATION_CATEGORY_CODE_LENGTH: 'Category code must not exceed 50 characters',
    VALIDATION_REMINDER_AT_REQUIRED: 'Reminder timestamp is required',
    VALIDATION_REMINDER_AT_INVALID: 'Reminder timestamp must be a valid ISO 8601 date-time string',
    VALIDATION_REMINDER_STATUS_INVALID: 'Reminder status must be one of: pending, sent, cancelled, failed',
    VALIDATION_TIMEZONE_INVALID: 'Timezone offset or identifier is invalid',
    VALIDATION_LIMIT_INVALID: 'Limit must be a positive integer',
    VALIDATION_PAGE_INVALID: 'Page must be a positive integer',
} as const;
