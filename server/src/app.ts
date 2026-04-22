import express, { type Request, type Response, type NextFunction } from 'express';

import { router } from './routes.ts';

const app = express();

app.use(express.json());
app.use(router);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' },
  });
});

export default app;
