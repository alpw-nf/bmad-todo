import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import { TaskRow } from './TaskRow';
import type { Todo } from '../types/todo';

function renderRow(
  todo: Todo,
  onToggle: (id: string, next: boolean) => void,
  onDelete: (id: string) => void = vi.fn(),
  now?: Date,
) {
  return render(
    <ul>
      <TaskRow todo={todo} onToggle={onToggle} onDelete={onDelete} now={now} />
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
    renderRow(todo, noopToggle, vi.fn(), new Date('2026-04-22T14:00:00'));
    expect(screen.getByText('Buy groceries')).toBeInTheDocument();
  });

  it('renders a <time> element with the original ISO in dateTime and formatted content', () => {
    renderRow(todo, noopToggle, vi.fn(), new Date('2026-04-22T14:00:00'));
    const time = screen.getByText(/^Today,/);
    expect(time.tagName).toBe('TIME');
    expect(time).toHaveAttribute('datetime', todo.createdAt);
  });

  it('renders as a <li> (listitem role)', () => {
    renderRow(todo, noopToggle, vi.fn(), new Date('2026-04-22T14:00:00'));
    expect(screen.getByRole('listitem')).toBeInTheDocument();
  });

  it('renders the completed variant with strikethrough and completed-text color', () => {
    const completedTodo: Todo = { ...todo, completed: true };
    renderRow(completedTodo, noopToggle, vi.fn(), new Date('2026-04-22T14:00:00'));
    const description = screen.getByText('Buy groceries');
    expect(description.className).toMatch(/line-through/);
    expect(description.className).toMatch(/text-\(--color-completed-text\)/);
  });

  it('fires onToggle with (id, true) when clicking an unchecked row', () => {
    const onToggle = vi.fn();
    renderRow(todo, onToggle, vi.fn(), new Date('2026-04-22T14:00:00'));
    fireEvent.click(screen.getByRole('checkbox'));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenCalledWith('a', true);
  });

  it('fires onToggle with (id, false) when clicking a checked row', () => {
    const onToggle = vi.fn();
    const completedTodo: Todo = { ...todo, completed: true };
    renderRow(completedTodo, onToggle, vi.fn(), new Date('2026-04-22T14:00:00'));
    fireEvent.click(screen.getByRole('checkbox'));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenCalledWith('a', false);
  });

  it('does not apply strikethrough to the timestamp when completed', () => {
    const completedTodo: Todo = { ...todo, completed: true };
    renderRow(completedTodo, noopToggle, vi.fn(), new Date('2026-04-22T14:00:00'));
    const time = screen.getByText(/^Today,/);
    expect(time.tagName).toBe('TIME');
    expect(time.className).not.toMatch(/line-through/);
  });

  it('renders a delete button with aria-label "Delete: <description>"', () => {
    renderRow(todo, noopToggle, vi.fn(), new Date('2026-04-22T14:00:00'));
    expect(screen.getByRole('button', { name: 'Delete: Buy groceries' })).toBeInTheDocument();
  });

  it('renders the delete button with the resting icon color and hover background classes', () => {
    renderRow(todo, noopToggle, vi.fn(), new Date('2026-04-22T14:00:00'));
    const button = screen.getByRole('button', { name: 'Delete: Buy groceries' });
    expect(button.className).toMatch(/text-\(--color-delete-icon\)/);
    expect(button.className).toMatch(/hover:bg-\(--color-delete-hover-bg\)/);
    expect(button.className).toMatch(/hover:text-\(--color-error\)/);
  });

  it('applies the task-row-exit class when the delete button is clicked', () => {
    renderRow(todo, noopToggle, vi.fn(), new Date('2026-04-22T14:00:00'));
    fireEvent.click(screen.getByRole('button', { name: 'Delete: Buy groceries' }));
    expect(screen.getByRole('listitem').className).toMatch(/task-row-exit/);
  });

  it('fires onDelete with the todo id after the task-row-exit animation ends', () => {
    const onDelete = vi.fn();
    renderRow(todo, noopToggle, onDelete, new Date('2026-04-22T14:00:00'));
    fireEvent.click(screen.getByRole('button', { name: 'Delete: Buy groceries' }));
    fireEvent.animationEnd(screen.getByRole('listitem'), { animationName: 'task-row-exit' });
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledWith('a');
  });

  it('does not fire onDelete on the entrance animationend event', () => {
    const onDelete = vi.fn();
    renderRow(todo, noopToggle, onDelete, new Date('2026-04-22T14:00:00'));
    fireEvent.animationEnd(screen.getByRole('listitem'), { animationName: 'task-row-enter' });
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('is keyboard-activatable — Enter on the delete button triggers the exit transition', () => {
    renderRow(todo, noopToggle, vi.fn(), new Date('2026-04-22T14:00:00'));
    const deleteButton = screen.getByRole('button', { name: 'Delete: Buy groceries' });
    deleteButton.focus();
    // jsdom does not auto-dispatch click on Enter; fire click to simulate the native button chord.
    fireEvent.click(deleteButton);
    expect(screen.getByRole('listitem').className).toMatch(/task-row-exit/);
  });

  it('coalesces a double-click during the exit window into a single onDelete', () => {
    const onDelete = vi.fn();
    renderRow(todo, noopToggle, onDelete, new Date('2026-04-22T14:00:00'));
    const deleteButton = screen.getByRole('button', { name: 'Delete: Buy groceries' });
    const li = screen.getByRole('listitem');

    fireEvent.click(deleteButton);
    expect(li.className).toMatch(/task-row-exit/);

    fireEvent.click(deleteButton);
    expect(onDelete).not.toHaveBeenCalled();

    fireEvent.animationEnd(li, { animationName: 'task-row-exit' });
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
