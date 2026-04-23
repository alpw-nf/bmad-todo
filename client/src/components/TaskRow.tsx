import { formatDate } from '../utils/formatDate';
import type { Todo } from '../types/todo';

interface TaskRowProps {
  todo: Todo;
  now?: Date;
}

export function TaskRow({ todo, now }: TaskRowProps) {
  return (
    <li className="task-row rounded-2xl bg-(--color-surface) p-4 shadow-sm transition-[transform,box-shadow] duration-150 [@media(hover:hover)]:hover:translate-x-1 [@media(hover:hover)]:hover:shadow-md">
      <div className="flex flex-col gap-1">
        <p className="text-base text-(--color-text-primary)">{todo.description}</p>
        <time dateTime={todo.createdAt} className="text-xs text-(--color-text-secondary)">
          {formatDate(todo.createdAt, now)}
        </time>
      </div>
    </li>
  );
}
