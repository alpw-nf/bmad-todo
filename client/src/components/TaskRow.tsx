import { CompletionToggle } from './CompletionToggle';
import { formatDate } from '../utils/formatDate';
import type { Todo } from '../types/todo';

interface TaskRowProps {
  todo: Todo;
  onToggle: (id: string, nextCompleted: boolean) => void;
  now?: Date;
}

export function TaskRow({ todo, onToggle, now }: TaskRowProps) {
  const descriptionClasses = todo.completed
    ? 'text-base line-through text-(--color-completed-text) transition-colors duration-150'
    : 'text-base text-(--color-text-primary) transition-colors duration-150';

  return (
    <li className="task-row flex items-center gap-3 rounded-2xl bg-(--color-surface) p-4 shadow-sm transition-[transform,box-shadow] duration-150 [@media(hover:hover)]:hover:translate-x-1 [@media(hover:hover)]:hover:shadow-md">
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
    </li>
  );
}
