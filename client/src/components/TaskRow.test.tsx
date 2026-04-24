import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import { TaskRow } from './TaskRow';
import type { Todo } from '../types/todo';

function renderRow(todo: Todo, onToggle: (id: string, next: boolean) => void, now?: Date) {
  return render(
    <ul>
      <TaskRow todo={todo} onToggle={onToggle} now={now} />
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
  const noopToggle = vi.fn();

  it('renders the description text', () => {
    renderRow(todo, noopToggle, new Date('2026-04-22T14:00:00'));
    expect(screen.getByText('Buy groceries')).toBeInTheDocument();
  });

  it('renders a <time> element with the original ISO in dateTime and formatted content', () => {
    renderRow(todo, noopToggle, new Date('2026-04-22T14:00:00'));
    const time = screen.getByText(/^Today,/);
    expect(time.tagName).toBe('TIME');
    expect(time).toHaveAttribute('datetime', todo.createdAt);
  });

  it('renders as a <li> (listitem role)', () => {
    renderRow(todo, noopToggle, new Date('2026-04-22T14:00:00'));
    expect(screen.getByRole('listitem')).toBeInTheDocument();
  });

  it('renders the completed variant with strikethrough and completed-text color', () => {
    const completedTodo: Todo = { ...todo, completed: true };
    renderRow(completedTodo, noopToggle, new Date('2026-04-22T14:00:00'));
    const description = screen.getByText('Buy groceries');
    expect(description.className).toMatch(/line-through/);
    expect(description.className).toMatch(/text-\(--color-completed-text\)/);
  });

  it('fires onToggle with (id, true) when clicking an unchecked row', () => {
    const onToggle = vi.fn();
    renderRow(todo, onToggle, new Date('2026-04-22T14:00:00'));
    fireEvent.click(screen.getByRole('checkbox'));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenCalledWith('a', true);
  });

  it('fires onToggle with (id, false) when clicking a checked row', () => {
    const onToggle = vi.fn();
    const completedTodo: Todo = { ...todo, completed: true };
    renderRow(completedTodo, onToggle, new Date('2026-04-22T14:00:00'));
    fireEvent.click(screen.getByRole('checkbox'));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenCalledWith('a', false);
  });

  it('does not apply strikethrough to the timestamp when completed', () => {
    const completedTodo: Todo = { ...todo, completed: true };
    renderRow(completedTodo, noopToggle, new Date('2026-04-22T14:00:00'));
    const time = screen.getByText(/^Today,/);
    expect(time.tagName).toBe('TIME');
    expect(time.className).not.toMatch(/line-through/);
  });
});
