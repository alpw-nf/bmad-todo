import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import app from './app.js';
import { initDb } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env['PORT']) || 3001;
const DB_PATH = process.env['DATABASE_PATH']
  ? path.resolve(process.env['DATABASE_PATH'])
  : path.join(__dirname, '..', 'data', 'todos.db');

initDb(DB_PATH);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
