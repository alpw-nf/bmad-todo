import { Router } from 'express';
import crypto from 'node:crypto';

import { createTodoSchema, updateTodoSchema, ERROR_CODES } from './schema.ts';
import { getAllTodos, getTodoById, createTodo, updateTodoCompleted, deleteTodo } from './db.ts';

export const router = Router();

router.get('/api/todos', (_req, res) => {
  const todos = getAllTodos();
  res.json(todos);
});

router.post('/api/todos', (req, res) => {
  const result = createTodoSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      error: {
        code: ERROR_CODES.VALIDATION_ERROR,
        message: result.error.issues[0]?.message ?? 'Invalid input',
      },
    });
    return;
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const todo = createTodo(id, result.data.description, createdAt);
  res.status(201).json(todo);
});

router.patch('/api/todos/:id', (req, res) => {
  const result = updateTodoSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      error: {
        code: ERROR_CODES.VALIDATION_ERROR,
        message: result.error.issues[0]?.message ?? 'Invalid input',
      },
    });
    return;
  }

  const todo = updateTodoCompleted(req.params.id, result.data.completed);
  if (!todo) {
    res.status(404).json({
      error: { code: ERROR_CODES.NOT_FOUND, message: 'Todo not found' },
    });
    return;
  }

  res.json(todo);
});

router.delete('/api/todos/:id', (req, res) => {
  const found = getTodoById(req.params.id);
  if (!found) {
    res.status(404).json({
      error: { code: ERROR_CODES.NOT_FOUND, message: 'Todo not found' },
    });
    return;
  }

  deleteTodo(req.params.id);
  res.status(204).send();
});
