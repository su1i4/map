import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { ErrorCode } from '../../common/error-codes';
import { CourseDto, LessonDto } from '../dto/learn.dto';
import { Course, Lesson } from '../learn.entity';
import { StepValidationError, validateSteps } from '../steps';

@Injectable()
export class LearnAdminService {
  constructor(
    @InjectRepository(Course) private readonly courses: Repository<Course>,
    @InjectRepository(Lesson) private readonly lessons: Repository<Lesson>,
  ) {}

  async listCourses() {
    const rows = await this.courses.find({
      relations: { lessons: true },
      order: { level: 'ASC', order: 'ASC', slug: 'ASC' },
    });
    return rows.map((c) => ({
      id: c.id,
      slug: c.slug,
      level: c.level,
      order: c.order,
      title: c.title,
      description: c.description,
      published: c.published,
      premium: c.premium,
      lessons: (c.lessons ?? [])
        .sort((a, b) => a.order - b.order)
        .map((l) => ({
          id: l.id,
          slug: l.slug,
          order: l.order,
          title: l.title,
          published: l.published,
          steps: l.steps.length,
          updatedAt: l.updatedAt.toISOString(),
        })),
    }));
  }

  async createCourse(dto: CourseDto): Promise<Course> {
    return this.saveUnique(() =>
      this.courses.save(
        this.courses.create({
          ...dto,
          description: dto.description ?? '',
          published: dto.published ?? false,
          premium: dto.premium ?? false,
        }),
      ),
    );
  }

  async updateCourse(id: string, dto: CourseDto): Promise<Course> {
    const course = await this.courses.findOneBy({ id });
    if (!course) throw new NotFoundException(ErrorCode.CourseNotFound);
    Object.assign(course, {
      ...dto,
      description: dto.description ?? course.description,
    });
    return this.saveUnique(() => this.courses.save(course));
  }

  async deleteCourse(id: string): Promise<void> {
    const res = await this.courses.delete({ id });
    if (!res.affected) throw new NotFoundException(ErrorCode.CourseNotFound);
  }

  async getLesson(id: string): Promise<Lesson> {
    const lesson = await this.lessons.findOneBy({ id });
    if (!lesson) throw new NotFoundException(ErrorCode.LessonNotFound);
    return lesson;
  }

  async createLesson(dto: LessonDto): Promise<Lesson> {
    await this.ensureCourse(dto.courseId);
    const steps = checkSteps(dto.steps);
    return this.saveUnique(() =>
      this.lessons.save(
        this.lessons.create({
          ...dto,
          steps,
          summary: dto.summary ?? '',
          published: dto.published ?? false,
        }),
      ),
    );
  }

  async updateLesson(id: string, dto: LessonDto): Promise<Lesson> {
    const lesson = await this.getLesson(id);
    await this.ensureCourse(dto.courseId);
    const steps = checkSteps(dto.steps);
    Object.assign(lesson, {
      ...dto,
      steps,
      summary: dto.summary ?? lesson.summary,
    });
    return this.saveUnique(() => this.lessons.save(lesson));
  }

  async deleteLesson(id: string): Promise<void> {
    const res = await this.lessons.delete({ id });
    if (!res.affected) throw new NotFoundException(ErrorCode.LessonNotFound);
  }

  private async ensureCourse(id: string): Promise<void> {
    if (!(await this.courses.existsBy({ id })))
      throw new NotFoundException(ErrorCode.CourseNotFound);
  }

  private async saveUnique<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      const code = (e as QueryFailedError & { driverError?: { code?: string } })
        .driverError?.code;
      if (e instanceof QueryFailedError && code === '23505')
        throw new ConflictException(ErrorCode.SlugTaken);
      throw e;
    }
  }
}

export function checkSteps(raw: unknown[]) {
  try {
    return validateSteps(raw);
  } catch (e) {
    if (e instanceof StepValidationError) {
      throw new BadRequestException({
        statusCode: 400,
        message: ErrorCode.InvalidSteps,
        stepIndex: e.stepIndex,
        error: e.message,
      });
    }
    throw e;
  }
}
