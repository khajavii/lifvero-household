import { registerAs } from '@nestjs/config';

/**
 * Configuration settings for the Life Planning module.
 */
export const planningConfig = registerAs('planning', () => ({
  pageSize: Number(process.env.PLANNING_PAGE_SIZE ?? process.env.INVENTORY_PAGE_SIZE ?? '10'),
  maxPageSize: Number(process.env.PLANNING_MAX_PAGE_SIZE ?? process.env.INVENTORY_MAX_PAGE_SIZE ?? '100'),
  defaultOccurrenceHorizonDays: Number(process.env.PLANNING_SERIES_HORIZON_DAYS ?? '90'),
  maxSeriesOccurrences: Number(process.env.PLANNING_MAX_SERIES_OCCURRENCES ?? '365'),
}));
