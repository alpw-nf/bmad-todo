import { z } from 'zod';

export const createTodoSchema = z
  .object({
    description: z
      .string()
      .trim()
      .min(1, 'Description must not be empty')
      .max(500, 'Description too long'),
  })
  .strict();

export const updateTodoSchema = z
  .object({
    completed: z.boolean(),
  })
  .strict();

export interface Todo {
  id: string;
  description: string;
  completed: boolean;
  createdAt: string;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
  };
}

export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;
