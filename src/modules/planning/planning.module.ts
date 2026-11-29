import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { HouseholdsModule } from '../households/households.module';
import { planningConfig } from './config/planning.config';
import { ActivityCategoryEntity } from './entities/activity-category.entity';
import { ActivityReminderEntity } from './entities/activity-reminder.entity';
import { ActivitySeriesEntity } from './entities/activity-series.entity';
import { ActivityEntity } from './entities/activity.entity';
import {
  PlanningCatalogController,
  PlanningController,
} from './planning.controller';
import { PlanningService } from './planning.service';
import {
  PlanningActivityRepository,
  PlanningCategoryRepository,
  PlanningReminderRepository,
  PlanningSeriesRepository,
} from './repositories/planning.repository';
import { PostgresPlanningActivityRepository } from './repositories/postgres-planning-activity.repository';
import { PostgresPlanningCategoryRepository } from './repositories/postgres-planning-category.repository';
import { PostgresPlanningReminderRepository } from './repositories/postgres-planning-reminder.repository';
import { PostgresPlanningSeriesRepository } from './repositories/postgres-planning-series.repository';

/**
 * Provides Life Planning functionality including activities, categories,
 * recurring series, reminders, and dashboard statistics.
 */
@Module({
  imports: [
    ConfigModule.forFeature(planningConfig),
    TypeOrmModule.forFeature([
      ActivityEntity,
      ActivityCategoryEntity,
      ActivitySeriesEntity,
      ActivityReminderEntity,
    ]),
    AuthModule,
    HouseholdsModule,
  ],
  controllers: [PlanningCatalogController, PlanningController],
  providers: [
    PlanningService,
    {
      provide: PlanningActivityRepository,
      useClass: PostgresPlanningActivityRepository,
    },
    {
      provide: PlanningCategoryRepository,
      useClass: PostgresPlanningCategoryRepository,
    },
    {
      provide: PlanningSeriesRepository,
      useClass: PostgresPlanningSeriesRepository,
    },
    {
      provide: PlanningReminderRepository,
      useClass: PostgresPlanningReminderRepository,
    },
  ],
  exports: [PlanningService],
})
export class PlanningModule {}
