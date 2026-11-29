import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Injectable,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ResponseHelper } from '../../common/helpers/response.helper';
import { messages } from '../../messages';
import type { JwtAuthenticatedRequest } from '../auth/interfaces/jwt-principal.interface';
import { JwtAuthGuard } from '../auth/strategy/jwt/jwt-auth.guard';
import {
  CurrentAccountId,
  InventoryAccountGuard,
} from '../inventory/security/inventory-auth';
import {
  ActivityDto,
  ActivityPageDto,
  ActivityReminderDto,
  ActivitySeriesDto,
  ActivityCategoryDto,
  PlanningSummaryDto,
} from './dto/planning-response.dto';
import {
  ActivityQueryDto,
  CreateActivityDto,
  CreateCategoryDto,
  CreateReminderDto,
  CreateSeriesDto,
  PlanningTimezoneQueryDto,
  UpdateActivityDto,
  UpdateActivityStatusDto,
  UpdateCategoryDto,
  UpdateReminderDto,
  UpdateSeriesDto,
} from './dto/planning.dto';
import { PlanningService } from './planning.service';

/**
 * Optional JWT guard that populates `request.user` when a valid token is present,
 * and allows unauthenticated requests to proceed with `request.user = undefined`.
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser>(_error: unknown, user: TUser | false | null): TUser | null {
    return user || null;
  }
}

/**
 * Exposes public Life Planning catalog endpoints (such as activity categories)
 * that work both without authentication (returning system defaults) and with
 * authentication (including household custom categories).
 */
@ApiTags(messages.planning.PLANNING_TAG)
@Controller('planning')
export class PlanningCatalogController {
  constructor(private readonly planning: PlanningService) {}

  /**
   * Lists active system categories (public) and household custom categories (when authenticated).
   */
  @Get('categories')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary: messages.planning.LIST_CATEGORIES,
    description: messages.planning.LIST_CATEGORIES_DESCRIPTION,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: messages.planning.CATEGORIES_RETRIEVED,
    type: [ActivityCategoryDto],
  })
  async listCategories(@Req() req: Partial<JwtAuthenticatedRequest>) {
    const userId =
      req.user?.sessionType === 'account' ? req.user.userId : undefined;
    return ResponseHelper.success(
      await this.planning.listCategories(userId),
      messages.planning.CATEGORIES_RETRIEVED,
    );
  }
}

/**
 * Exposes authenticated Life Planning endpoints for activities, dashboard statistics,
 * custom categories, recurring series, and activity reminders.
 */
@ApiTags(messages.planning.PLANNING_TAG)
@ApiBearerAuth()
@ApiResponse({
  status: HttpStatus.UNAUTHORIZED,
  description: messages.inventory.UNAUTHORIZED,
})
@ApiResponse({
  status: HttpStatus.FORBIDDEN,
  description: messages.inventory.FORBIDDEN,
})
@UseGuards(JwtAuthGuard, InventoryAccountGuard)
@Controller('planning')
export class PlanningController {
  constructor(private readonly planning: PlanningService) {}

  /**
   * Creates a new activity (and optionally generates a recurring series and/or reminder).
   */
  @Post('activities')
  @ApiOperation({
    summary: messages.planning.CREATE_ACTIVITY,
    description: messages.planning.CREATE_ACTIVITY_DESCRIPTION,
  })
  @ApiBody({ type: CreateActivityDto })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: messages.planning.ACTIVITY_CREATED,
    type: ActivityDto,
  })
  async createActivity(
    @CurrentAccountId() userId: string,
    @Body() body: CreateActivityDto,
  ) {
    return ResponseHelper.success(
      await this.planning.createActivity(userId, body),
      messages.planning.ACTIVITY_CREATED,
      HttpStatus.CREATED,
    );
  }

  /**
   * Lists paginated activities with calendar date range, search, category, status, and sorting filters.
   */
  @Get('activities')
  @ApiOperation({
    summary: messages.planning.LIST_ACTIVITIES,
    description: messages.planning.LIST_ACTIVITIES_DESCRIPTION,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: messages.planning.ACTIVITIES_RETRIEVED,
    type: ActivityPageDto,
  })
  async listActivities(
    @CurrentAccountId() userId: string,
    @Query() query: ActivityQueryDto,
  ) {
    return ResponseHelper.success(
      await this.planning.listActivities(userId, query),
      messages.planning.ACTIVITIES_RETRIEVED,
    );
  }

  /**
   * Retrieves details of a single activity including its reminders.
   */
  @Get('activities/:id')
  @ApiOperation({
    summary: messages.planning.GET_ACTIVITY,
    description: messages.planning.GET_ACTIVITY_DESCRIPTION,
  })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: messages.planning.ACTIVITY_RETRIEVED,
    type: ActivityDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: messages.planning.ACTIVITY_NOT_FOUND,
  })
  async getActivity(
    @CurrentAccountId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PlanningTimezoneQueryDto,
  ) {
    return ResponseHelper.success(
      await this.planning.getActivityById(userId, id, query.timezone),
      messages.planning.ACTIVITY_RETRIEVED,
    );
  }

  /**
   * Updates an individual activity's fields.
   */
  @Patch('activities/:id')
  @ApiOperation({
    summary: messages.planning.UPDATE_ACTIVITY,
    description: messages.planning.UPDATE_ACTIVITY_DESCRIPTION,
  })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiBody({ type: UpdateActivityDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: messages.planning.ACTIVITY_UPDATED,
    type: ActivityDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: messages.planning.ACTIVITY_NOT_FOUND,
  })
  async updateActivity(
    @CurrentAccountId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateActivityDto,
    @Query() query: PlanningTimezoneQueryDto,
  ) {
    return ResponseHelper.success(
      await this.planning.updateActivity(userId, id, body, query.timezone),
      messages.planning.ACTIVITY_UPDATED,
    );
  }

  /**
   * Soft-deletes an activity and cancels its pending reminders.
   */
  @Delete('activities/:id')
  @ApiOperation({
    summary: messages.planning.DELETE_ACTIVITY,
    description: messages.planning.DELETE_ACTIVITY_DESCRIPTION,
  })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: messages.planning.ACTIVITY_DELETED,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: messages.planning.ACTIVITY_NOT_FOUND,
  })
  async deleteActivity(
    @CurrentAccountId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.planning.deleteActivity(userId, id);
    return ResponseHelper.success(null, messages.planning.ACTIVITY_DELETED);
  }

  /**
   * Updates the status of an individual activity occurrence.
   */
  @Patch('activities/:id/status')
  @ApiOperation({
    summary: messages.planning.UPDATE_ACTIVITY_STATUS,
    description: messages.planning.UPDATE_ACTIVITY_STATUS_DESCRIPTION,
  })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiBody({ type: UpdateActivityStatusDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: messages.planning.ACTIVITY_STATUS_UPDATED,
    type: ActivityDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: messages.planning.ACTIVITY_NOT_FOUND,
  })
  async updateActivityStatus(
    @CurrentAccountId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateActivityStatusDto,
    @Query() query: PlanningTimezoneQueryDto,
  ) {
    return ResponseHelper.success(
      await this.planning.updateActivityStatus(userId, id, body.status, query.timezone),
      messages.planning.ACTIVITY_STATUS_UPDATED,
    );
  }

  /**
   * Retrieves Life Planning dashboard summary statistics.
   */
  @Get('summary')
  @ApiOperation({
    summary: messages.planning.PLANNING_SUMMARY,
    description: messages.planning.PLANNING_SUMMARY_DESCRIPTION,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: messages.planning.SUMMARY_RETRIEVED,
    type: PlanningSummaryDto,
  })
  async summary(
    @CurrentAccountId() userId: string,
    @Query() query: PlanningTimezoneQueryDto,
  ) {
    return ResponseHelper.success(
      await this.planning.summary(userId, query.timezone),
      messages.planning.SUMMARY_RETRIEVED,
    );
  }

  /**
   * Creates a custom activity category for the household.
   */
  @Post('categories')
  @ApiOperation({
    summary: messages.planning.CREATE_CATEGORY,
    description: messages.planning.CREATE_CATEGORY_DESCRIPTION,
  })
  @ApiBody({ type: CreateCategoryDto })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: messages.planning.CATEGORY_CREATED,
    type: ActivityCategoryDto,
  })
  async createCategory(
    @CurrentAccountId() userId: string,
    @Body() body: CreateCategoryDto,
  ) {
    return ResponseHelper.success(
      await this.planning.createCategory(userId, body),
      messages.planning.CATEGORY_CREATED,
      HttpStatus.CREATED,
    );
  }

  /**
   * Updates a custom activity category belonging to the household.
   */
  @Patch('categories/:id')
  @ApiOperation({
    summary: messages.planning.UPDATE_CATEGORY,
    description: messages.planning.UPDATE_CATEGORY_DESCRIPTION,
  })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiBody({ type: UpdateCategoryDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: messages.planning.CATEGORY_UPDATED,
    type: ActivityCategoryDto,
  })
  async updateCategory(
    @CurrentAccountId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateCategoryDto,
  ) {
    return ResponseHelper.success(
      await this.planning.updateCategory(userId, id, body),
      messages.planning.CATEGORY_UPDATED,
    );
  }

  /**
   * Deactivates a custom activity category belonging to the household.
   */
  @Delete('categories/:id')
  @ApiOperation({
    summary: messages.planning.DELETE_CATEGORY,
    description: messages.planning.DELETE_CATEGORY_DESCRIPTION,
  })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: messages.planning.CATEGORY_DELETED,
  })
  async deleteCategory(
    @CurrentAccountId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.planning.deleteCategory(userId, id);
    return ResponseHelper.success(null, messages.planning.CATEGORY_DELETED);
  }

  /**
   * Lists recurring activity series for the household.
   */
  @Get('series')
  @ApiOperation({
    summary: messages.planning.LIST_SERIES,
    description: messages.planning.LIST_SERIES_DESCRIPTION,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: messages.planning.SERIES_RETRIEVED,
    type: [ActivitySeriesDto],
  })
  async listSeries(@CurrentAccountId() userId: string) {
    return ResponseHelper.success(
      await this.planning.listSeries(userId),
      messages.planning.SERIES_RETRIEVED,
    );
  }

  /**
   * Creates a recurring activity series and generates activity occurrences.
   */
  @Post('series')
  @ApiOperation({
    summary: messages.planning.CREATE_SERIES,
    description: messages.planning.CREATE_SERIES_DESCRIPTION,
  })
  @ApiBody({ type: CreateSeriesDto })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: messages.planning.SERIES_CREATED,
    type: ActivitySeriesDto,
  })
  async createSeries(
    @CurrentAccountId() userId: string,
    @Body() body: CreateSeriesDto,
  ) {
    return ResponseHelper.success(
      await this.planning.createSeries(userId, body),
      messages.planning.SERIES_CREATED,
      HttpStatus.CREATED,
    );
  }

  /**
   * Updates a recurring activity series rule.
   */
  @Patch('series/:id')
  @ApiOperation({
    summary: messages.planning.UPDATE_SERIES,
    description: messages.planning.UPDATE_SERIES_DESCRIPTION,
  })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiBody({ type: UpdateSeriesDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: messages.planning.SERIES_UPDATED,
    type: ActivitySeriesDto,
  })
  async updateSeries(
    @CurrentAccountId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateSeriesDto,
  ) {
    return ResponseHelper.success(
      await this.planning.updateSeries(userId, id, body),
      messages.planning.SERIES_UPDATED,
    );
  }

  /**
   * Deactivates a recurring activity series.
   */
  @Delete('series/:id')
  @ApiOperation({
    summary: messages.planning.DELETE_SERIES,
    description: messages.planning.DELETE_SERIES_DESCRIPTION,
  })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: messages.planning.SERIES_DELETED,
  })
  async deleteSeries(
    @CurrentAccountId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.planning.deleteSeries(userId, id);
    return ResponseHelper.success(null, messages.planning.SERIES_DELETED);
  }

  /**
   * Lists reminders for a specific activity.
   */
  @Get('activities/:id/reminders')
  @ApiOperation({
    summary: messages.planning.LIST_REMINDERS,
    description: messages.planning.LIST_REMINDERS_DESCRIPTION,
  })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: messages.planning.REMINDERS_RETRIEVED,
    type: [ActivityReminderDto],
  })
  async listReminders(
    @CurrentAccountId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return ResponseHelper.success(
      await this.planning.listReminders(userId, id),
      messages.planning.REMINDERS_RETRIEVED,
    );
  }

  /**
   * Creates a reminder for an activity.
   */
  @Post('activities/:id/reminders')
  @ApiOperation({
    summary: messages.planning.CREATE_REMINDER,
    description: messages.planning.CREATE_REMINDER_DESCRIPTION,
  })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiBody({ type: CreateReminderDto })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: messages.planning.REMINDER_CREATED,
    type: ActivityReminderDto,
  })
  async createReminder(
    @CurrentAccountId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CreateReminderDto,
  ) {
    return ResponseHelper.success(
      await this.planning.createReminder(userId, id, body),
      messages.planning.REMINDER_CREATED,
      HttpStatus.CREATED,
    );
  }

  /**
   * Updates an activity reminder.
   */
  @Patch('reminders/:id')
  @ApiOperation({
    summary: messages.planning.UPDATE_REMINDER,
    description: messages.planning.UPDATE_REMINDER_DESCRIPTION,
  })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiBody({ type: UpdateReminderDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: messages.planning.REMINDER_UPDATED,
    type: ActivityReminderDto,
  })
  async updateReminder(
    @CurrentAccountId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateReminderDto,
  ) {
    return ResponseHelper.success(
      await this.planning.updateReminder(userId, id, body),
      messages.planning.REMINDER_UPDATED,
    );
  }

  /**
   * Deletes an activity reminder.
   */
  @Delete('reminders/:id')
  @ApiOperation({
    summary: messages.planning.DELETE_REMINDER,
    description: messages.planning.DELETE_REMINDER_DESCRIPTION,
  })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: messages.planning.REMINDER_DELETED,
  })
  async deleteReminder(
    @CurrentAccountId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.planning.deleteReminder(userId, id);
    return ResponseHelper.success(null, messages.planning.REMINDER_DELETED);
  }
}
