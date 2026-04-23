import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';

import { TaskRow } from './TaskRow';
import type { Todo } from '../types/todo';

function renderRow(todo: Todo, now?: Date) {
  return render(
    <ul>
      <TaskRow todo={todo} now={now} />
    </ul>,
  );
}

describe('TaskRow', () => {
  const todo: Todo = {
    id: 'a',
    description: 'Buy groceries',
    completed: false,
    createdAt: '2026-04-22T09:30:00.000Z',
  };

  it('renders the description text', () => {
    renderRow(todo, new Date('2026-04-22T14:00:00'));
    expect(screen.getByText('Buy groceries')).toBeInTheDocument();
  });

  it('renders a <time> element with the original ISO in dateTime and formatted content', () => {
    renderRow(todo, new Date('2026-04-22T14:00:00'));
    const time = screen.getByText(/^Today,/);
    expect(time.tagName).toBe('TIME');
    expect(time).toHaveAttribute('datetime', todo.createdAt);
  });

  it('renders as a <li> (listitem role)', () => {
    renderRow(todo, new Date('2026-04-22T14:00:00'));
    expect(screen.getByRole('listitem')).toBeInTheDocument();
  });
});
