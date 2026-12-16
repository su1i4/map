/** Коды ошибок API. Фронт переводит их в текст на нужном языке. */
export const ErrorCode = {
  EmailTaken: 'EMAIL_TAKEN',
  InvalidCredentials: 'INVALID_CREDENTIALS',
  AccountLocked: 'ACCOUNT_LOCKED',
  InvalidRefreshToken: 'INVALID_REFRESH_TOKEN',
  Unauthorized: 'UNAUTHORIZED',
  ValidationFailed: 'VALIDATION_FAILED',
  InvalidFen: 'INVALID_FEN',
  IllegalMove: 'ILLEGAL_MOVE',
  GameNotFound: 'GAME_NOT_FOUND',
  GameFinished: 'GAME_FINISHED',
  PositionIsGameOver: 'POSITION_IS_GAME_OVER',
  GameNotFinished: 'GAME_NOT_FINISHED',
  ReviewLengthMismatch: 'REVIEW_LENGTH_MISMATCH',
  PositionNotFound: 'POSITION_NOT_FOUND',
  PositionsLimit: 'POSITIONS_LIMIT',
  NoPuzzles: 'NO_PUZZLES',
  AttemptNotFound: 'ATTEMPT_NOT_FOUND',
  AttemptFinished: 'ATTEMPT_FINISHED',
  AttemptOutOfSync: 'ATTEMPT_OUT_OF_SYNC',
  LessonNotFound: 'LESSON_NOT_FOUND',
  LessonLocked: 'LESSON_LOCKED',
  CourseNotFound: 'COURSE_NOT_FOUND',
  SlugTaken: 'SLUG_TAKEN',
  InvalidSteps: 'INVALID_STEPS',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];
