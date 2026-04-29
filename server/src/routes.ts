import { Router } from 'express';
import crypto from 'node:crypto';

import { createTodoSchema, updateTodoSchema, ERROR_CODES } from './schema.js';
import { getAllTodos, getHealth, createTodo, updateTodoCompleted, deleteTodo } from './db.js';

export const router = Router();

router.get('/api/health', (_req, res) => {
  const timestamp = new Date().toISOString();
  try {
    getHealth();
    res.status(200).json({ status: 'ok', db: 'ok', timestamp });
  } catch (err) {
    console.error('Health check failed:', err);
    res.status(503).json({ status: 'degraded', db: 'fail', timestamp });
  }
});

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
  const removed = deleteTodo(req.params.id);
  if (!removed) {
    res.status(404).json({
      error: { code: ERROR_CODES.NOT_FOUND, message: 'Todo not found' },
    });
    return;
  }
  res.status(204).send();
});
