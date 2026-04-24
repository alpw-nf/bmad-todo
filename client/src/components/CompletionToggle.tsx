interface CompletionToggleProps {
  completed: boolean;
  taskDescription: string;
  onToggle: () => void;
}

export function CompletionToggle({ completed, taskDescription, onToggle }: CompletionToggleProps) {
  const label = completed
    ? `Mark ${taskDescription} as incomplete`
    : `Mark ${taskDescription} as complete`;

  const circleClasses = completed
    ? 'flex h-6 w-6 items-center justify-center rounded-full border-2 border-(--color-success) bg-(--color-success) transition-[background-color,border-color] duration-150'
    : 'h-6 w-6 rounded-full border-2 border-(--color-toggle-border) bg-transparent transition-[background-color,border-color] duration-150 [@media(hover:hover)]:hover:border-(--color-primary)';

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={completed}
      aria-label={label}
      onClick={onToggle}
      className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
    >
      <span className={circleClasses}>
        {completed && (
          <svg
            className="toggle-check-pop"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="white"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="3,8.5 6.5,12 13,4.5" />
          </svg>
        )}
      </span>
    </button>
  );
}
