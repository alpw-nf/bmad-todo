import { useState, type AnimationEvent } from 'react';

import { CompletionToggle } from './CompletionToggle';
import { formatDate } from '../utils/formatDate';
import type { Todo } from '../types/todo';

interface TaskRowProps {
  todo: Todo;
  onToggle: (id: string, nextCompleted: boolean) => void;
  onDelete: (id: string) => void;
  now?: Date;
}

export function TaskRow({ todo, onToggle, onDelete, now }: TaskRowProps) {
  const [isExiting, setIsExiting] = useState(false);

  const descriptionClasses = todo.completed
    ? 'text-base line-through text-(--color-completed-text) transition-colors duration-150'
    : 'text-base text-(--color-text-primary) transition-colors duration-150';

  const liClasses = `task-row flex items-center gap-3 rounded-2xl bg-(--color-surface) p-4 shadow-sm transition-[transform,box-shadow] duration-150 [@media(hover:hover)]:hover:translate-x-1 [@media(hover:hover)]:hover:shadow-md${isExiting ? ' task-row-exit' : ''}`;

  const handleDeleteClick = () => {
    if (isExiting) return;
    setIsExiting(true);
  };

  const handleAnimationEnd = (event: AnimationEvent<HTMLLIElement>) => {
    if (event.animationName === 'task-row-exit') {
      onDelete(todo.id);
    }
  };

  return (
    <li className={liClasses} onAnimationEnd={handleAnimationEnd}>
      <CompletionToggle
        completed={todo.completed}
        taskDescription={todo.description}
        onToggle={() => onToggle(todo.id, !todo.completed)}
      />
      <div className="flex flex-1 flex-col gap-1">
        <p className={descriptionClasses}>{todo.description}</p>
        <time dateTime={todo.createdAt} className="text-xs text-(--color-text-secondary)">
          {formatDate(todo.createdAt, now)}
        </time>
      </div>
      <button
        type="button"
        data-delete-id={todo.id}
        aria-label={`Delete: ${todo.description}`}
        onClick={handleDeleteClick}
        className="ml-2 flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full bg-transparent p-0 text-(--color-delete-icon) transition-colors duration-150 [@media(hover:hover)]:hover:bg-(--color-delete-hover-bg) [@media(hover:hover)]:hover:text-(--color-error) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <line x1="4" y1="4" x2="12" y2="12" />
          <line x1="12" y1="4" x2="4" y2="12" />
        </svg>
      </button>
    </li>
  );
}
