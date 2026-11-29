/**
 * Unit test suite for the Life Planning module covering:
 * - Timezone & overdue calculation utilities
 * - Daily, weekly, and monthly recurrence generation
 * - PlanningService business logic, transactions, household isolation, and guards
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ForbiddenException, NotFoundException, BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { resolveTodayDate, isActivityOverdue } from '../dist/modules/planning/utils/planning-date.util.js';
import { generateOccurrenceDates } from '../dist/modules/planning/utils/recurrence-generator.util.js';
import { PlanningService } from '../dist/modules/planning/planning.service.js';
import { DuplicateCategoryCodeError } from '../dist/modules/planning/repositories/planning.repository.js';
import { ActivityPriority, ActivityStatus, RecurrenceFrequency, ReminderStatus } from '../dist/modules/planning/planning.types.js';
import { InventoryAccountGuard } from '../dist/modules/inventory/security/inventory-account.guard.js';

test('isActivityOverdue evaluates past pending/in_progress as overdue and completed/skipped as not overdue', () => {
  assert.equal(isActivityOverdue('2026-11-20', ActivityStatus.PENDING, '2026-11-29'), true);
  assert.equal(isActivityOverdue('2026-11-20', ActivityStatus.IN_PROGRESS, '2026-11-29'), true);
  assert.equal(isActivityOverdue('2026-11-20', ActivityStatus.COMPLETED, '2026-11-29'), false);
  assert.equal(isActivityOverdue('2026-11-20', ActivityStatus.SKIPPED, '2026-11-29'), false);
  assert.equal(isActivityOverdue('2026-11-29', ActivityStatus.PENDING, '2026-11-29'), false);
  assert.equal(isActivityOverdue('2026-11-30', ActivityStatus.PENDING, '2026-11-29'), false);
});

test('resolveTodayDate handles valid IANA timezones and falls back safely on invalid ones', () => {
  const ref = new Date('2026-11-29T22:30:00.000Z');
  assert.equal(resolveTodayDate('UTC', ref), '2026-11-29');
  assert.equal(resolveTodayDate('Asia/Tehran', ref), '2026-11-30');
  assert.equal(resolveTodayDate('Invalid/Zone', ref), '2026-11-29');
});

test('generateOccurrenceDates generates daily, weekly, and monthly dates without duplicates', () => {
  const daily = generateOccurrenceDates({
    startDate: '2026-11-01',
    frequency: RecurrenceFrequency.DAILY,
    interval: 2,
    endsOn: '2026-11-06',
    maxHorizonDays: 90,
    maxOccurrences: 100,
  });
  assert.deepEqual(daily, ['2026-11-01', '2026-11-03', '2026-11-05']);

  const weekly = generateOccurrenceDates({
    startDate: '2026-11-23', // Monday (1)
    frequency: RecurrenceFrequency.WEEKLY,
    interval: 1,
    weekdays: [1, 3, 5], // Mon, Wed, Fri
    endsOn: '2026-11-29',
    maxHorizonDays: 90,
    maxOccurrences: 100,
  });
  assert.deepEqual(weekly, ['2026-11-23', '2026-11-25', '2026-11-27']);

  const monthly = generateOccurrenceDates({
    startDate: '2026-01-31',
    frequency: RecurrenceFrequency.MONTHLY,
    interval: 1,
    endsOn: '2026-04-30',
    maxHorizonDays: 120,
    maxOccurrences: 100,
  });
  assert.deepEqual(monthly, ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
});

function createMockPlanningService() {
  const store = {
    activities: [],
    categories: [
      { id: 'cat-sys-1', householdId: null, name: 'Work', code: 'work', color: '#F97316', icon: 'briefcase', isActive: true, sortOrder: 1 },
    ],
    series: [],
    reminders: [],
  };

  const userHouseholds = { 'user-1': 'hh-1', 'user-2': 'hh-2' };

  const activitiesRepo = {
    async create(input, todayDate) {
      const item = {
        id: `act-${store.activities.length + 1}`,
        householdId: input.householdId,
        categoryId: input.categoryId ?? null,
        seriesId: input.seriesId ?? null,
        title: input.title,
        description: input.description ?? null,
        activityDate: input.activityDate,
        startTime: input.startTime ?? null,
        durationMinutes: input.durationMinutes ?? null,
        priority: input.priority,
        status: input.status ?? ActivityStatus.PENDING,
        isOverdue: isActivityOverdue(input.activityDate, input.status ?? ActivityStatus.PENDING, todayDate),
        category: null,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      store.activities.push(item);
      return { ...item };
    },
    async createManyForSeries(inputs) {
      for (const input of inputs) {
        await this.create(input, '2026-11-29');
      }
      return inputs.length;
    },
    async findById(householdId, activityId) {
      return store.activities.find((a) => a.id === activityId && a.householdId === householdId && !a.deletedAt) ?? null;
    },
    async list(filter) {
      return store.activities
        .filter((a) => a.householdId === filter.householdId && !a.deletedAt)
        .filter((a) => !filter.startDate || a.activityDate >= filter.startDate)
        .filter((a) => !filter.endDate || a.activityDate <= filter.endDate)
        .slice(filter.offset, filter.offset + filter.limit);
    },
    async count(filter) {
      return store.activities
        .filter((a) => a.householdId === filter.householdId && !a.deletedAt)
        .filter((a) => !filter.startDate || a.activityDate >= filter.startDate)
        .filter((a) => !filter.endDate || a.activityDate <= filter.endDate)
        .length;
    },
    async update(householdId, activityId, input) {
      const found = store.activities.find((a) => a.id === activityId && a.householdId === householdId && !a.deletedAt);
      if (!found) return null;
      Object.assign(found, input);
      return { ...found };
    },
    async softDelete(householdId, activityId) {
      const found = store.activities.find((a) => a.id === activityId && a.householdId === householdId && !a.deletedAt);
      if (!found) return false;
      found.deletedAt = new Date();
      return true;
    },
    async summary(householdId, todayDate) {
      const scoped = store.activities.filter((a) => a.householdId === householdId && !a.deletedAt);
      return {
        todaysActivities: scoped.filter((a) => a.activityDate === todayDate).length,
        completed: scoped.filter((a) => a.status === ActivityStatus.COMPLETED).length,
        upcoming: scoped.filter((a) => a.activityDate > todayDate && a.status === ActivityStatus.PENDING).length,
        overdue: scoped.filter((a) => isActivityOverdue(a.activityDate, a.status, todayDate)).length,
        totalActivities: scoped.length,
      };
    },
  };

  const categoriesRepo = {
    async listAvailable(householdId) {
      return store.categories.filter((c) => c.householdId === null || c.householdId === householdId);
    },
    async findAccessibleById(householdId, id) {
      return store.categories.find((c) => c.id === id && (c.householdId === null || c.householdId === householdId) && c.isActive) ?? null;
    },
    async findById(id) {
      return store.categories.find((c) => c.id === id) ?? null;
    },
    async create(input) {
      if (store.categories.some((c) => c.code === input.code && (c.householdId === null || c.householdId === input.householdId))) {
        throw new DuplicateCategoryCodeError();
      }
      const cat = { id: `cat-${store.categories.length + 1}`, ...input, isActive: true, sortOrder: 100 };
      store.categories.push(cat);
      return cat;
    },
    async update(householdId, id, input) {
      const found = store.categories.find((c) => c.id === id && c.householdId === householdId);
      if (!found) return null;
      Object.assign(found, input);
      return found;
    },
    async deactivate(householdId, id) {
      const found = store.categories.find((c) => c.id === id && c.householdId === householdId);
      if (!found) return false;
      found.isActive = false;
      return true;
    },
  };

  const seriesRepo = {
    async list(householdId) { return store.series.filter((s) => s.householdId === householdId && s.isActive); },
    async findById(householdId, id) { return store.series.find((s) => s.id === id && s.householdId === householdId) ?? null; },
    async create(input) {
      const s = { id: `ser-${store.series.length + 1}`, ...input, isActive: true };
      store.series.push(s);
      return s;
    },
  };

  const remindersRepo = {
    async listForActivity(_hh, activityId) {
      return store.reminders.filter((r) => r.activityId === activityId);
    },
    async create(activityId, reminderAt) {
      const r = { id: `rem-${store.reminders.length + 1}`, activityId, reminderAt, status: ReminderStatus.PENDING, sentAt: null, createdAt: new Date() };
      store.reminders.push(r);
      return r;
    },
    async cancelPendingForActivity(activityId) {
      for (const r of store.reminders) {
        if (r.activityId === activityId && r.status === ReminderStatus.PENDING) {
          r.status = ReminderStatus.CANCELLED;
        }
      }
    },
  };

  const householdsService = {
    async resolveMemberHouseholdId(userId) {
      return userHouseholds[userId] ?? 'hh-default';
    },
  };

  const db = {
    async transaction(_isolation, fn) {
      return fn({});
    },
  };

  const config = {
    pageSize: 20,
    maxPageSize: 100,
    defaultOccurrenceHorizonDays: 30,
    maxSeriesOccurrences: 50,
  };

  const service = new PlanningService(
    activitiesRepo,
    categoriesRepo,
    seriesRepo,
    remindersRepo,
    householdsService,
    db,
    config,
  );

  return { service, store };
}

test('PlanningService creates activity without startTime, isolates households, and soft-deletes with reminder cancellation', async () => {
  const { service, store } = createMockPlanningService();

  const created = await service.createActivity('user-1', {
    title: 'Unscheduled Task',
    activityDate: '2026-11-29',
    categoryId: 'cat-sys-1',
    priority: ActivityPriority.HIGH,
    reminderAt: '2026-11-29T08:00:00.000Z',
  });

  assert.equal(created.householdId, 'hh-1');
  assert.equal(created.startTime, null);
  assert.equal(created.reminders.length, 1);

  // Cross-household access must fail with NotFoundException
  await assert.rejects(
    () => service.getActivityById('user-2', created.id),
    NotFoundException,
  );

  // Soft delete cancels pending reminders
  await service.deleteActivity('user-1', created.id);
  assert.equal(store.reminders[0].status, ReminderStatus.CANCELLED);
  await assert.rejects(
    () => service.getActivityById('user-1', created.id),
    NotFoundException,
  );
});

test('PlanningService generates recurring occurrences with independent statuses', async () => {
  const { service, store } = createMockPlanningService();

  const first = await service.createActivity('user-1', {
    title: 'Daily Standup',
    activityDate: '2026-11-25',
    priority: ActivityPriority.MEDIUM,
    recurrence: {
      frequency: RecurrenceFrequency.DAILY,
      interval: 1,
      endsOn: '2026-11-27',
    },
  });

  assert.equal(store.activities.length, 3);
  await service.updateActivityStatus('user-1', first.id, ActivityStatus.COMPLETED);
  assert.equal(store.activities[0].status, ActivityStatus.COMPLETED);
  assert.equal(store.activities[1].status, ActivityStatus.PENDING);
  assert.equal(store.activities[2].status, ActivityStatus.PENDING);
});

test('PlanningService protects system categories and prevents duplicate codes', async () => {
  const { service } = createMockPlanningService();

  await assert.rejects(
    () => service.updateCategory('user-1', 'cat-sys-1', { name: 'Hacked' }),
    ForbiddenException,
  );

  await assert.rejects(
    () => service.createCategory('user-1', { name: 'Work Duplicate', code: 'work' }),
    ConflictException,
  );

  await assert.rejects(
    () => service.listActivities('user-1', { startDate: '2026-11-29', endDate: '2026-11-20' }),
    BadRequestException,
  );
});

test('InventoryAccountGuard enforces verified account sessions and blocks guests', () => {
  const guard = new InventoryAccountGuard();
  const mockCtx = (user) => ({
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  });

  assert.equal(guard.canActivate(mockCtx({ userId: '25', sessionType: 'account' })), true);
  assert.throws(() => guard.canActivate(mockCtx({ userId: 'guest:1', sessionType: 'guest' })), ForbiddenException);
  assert.throws(() => guard.canActivate(mockCtx(undefined)), UnauthorizedException);
});
