import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/user.entity';
import { LearnAdminService } from './admin/learn-admin.service';
import {
  CompleteLessonDto,
  CourseDto,
  LessonDto,
  SaveProgressDto,
} from './dto/learn.dto';
import { LearnService } from './learn.service';

@Controller('learn')
export class LearnController {
  constructor(private readonly learn: LearnService) {}

  @Get()
  map(@CurrentUser() user: AuthenticatedUser) {
    return this.learn.map(user.id, user.role);
  }

  @Get('lessons/:slug')
  lesson(@CurrentUser() user: AuthenticatedUser, @Param('slug') slug: string) {
    return this.learn.lesson(user.id, user.role, slug);
  }

  @Put('lessons/:slug/progress')
  @HttpCode(HttpStatus.NO_CONTENT)
  saveProgress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('slug') slug: string,
    @Body() dto: SaveProgressDto,
  ) {
    return this.learn.saveProgress(user.id, user.role, slug, dto.stepIndex);
  }

  @Post('lessons/:slug/complete')
  @HttpCode(HttpStatus.OK)
  complete(
    @CurrentUser() user: AuthenticatedUser,
    @Param('slug') slug: string,
    @Body() dto: CompleteLessonDto,
  ) {
    return this.learn.complete(user.id, user.role, slug, dto.answers);
  }
}

@Controller('admin/learn')
@Roles(UserRole.Admin, UserRole.ContentManager)
export class LearnAdminController {
  constructor(private readonly admin: LearnAdminService) {}

  @Get('courses')
  courses() {
    return this.admin.listCourses();
  }

  @Post('courses')
  createCourse(@Body() dto: CourseDto) {
    return this.admin.createCourse(dto);
  }

  @Put('courses/:id')
  updateCourse(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CourseDto,
  ) {
    return this.admin.updateCourse(id, dto);
  }

  @Delete('courses/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteCourse(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.admin.deleteCourse(id);
  }

  @Get('lessons/:id')
  lesson(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.admin.getLesson(id);
  }

  @Post('lessons')
  createLesson(@Body() dto: LessonDto) {
    return this.admin.createLesson(dto);
  }

  @Put('lessons/:id')
  updateLesson(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: LessonDto,
  ) {
    return this.admin.updateLesson(id, dto);
  }

  @Delete('lessons/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteLesson(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.admin.deleteLesson(id);
  }
}
