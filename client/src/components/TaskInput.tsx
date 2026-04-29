import { useRef, useState, type FormEvent } from 'react';

interface TaskInputProps {
  onSubmit: (description: string) => void;
  isSubmitting?: boolean;
}

const EMPTY_ERROR = 'Please enter a task description';
const ERROR_ELEMENT_ID = 'task-input-error';

export function TaskInput({ onSubmit, isSubmitting = false }: TaskInputProps) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      setError(EMPTY_ERROR);
      return;
    }
    onSubmit(trimmed);
    setValue('');
    inputRef.current?.focus();
  };

  const baseInputClasses =
    'flex-1 min-h-[44px] rounded-xl border bg-(--color-surface) px-4 text-base text-(--color-text-primary) placeholder:text-(--color-text-secondary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)';
  const borderClass = error ? 'border-(--color-error)' : 'border-(--color-border)';

  return (
    <form onSubmit={handleSubmit} className="mb-6" noValidate>
      <div className="flex gap-2">
        <input
          ref={inputRef}
          type="text"
          value={value}
          placeholder="What needs to be done?"
          aria-label="New task description"
          aria-describedby={error ? ERROR_ELEMENT_ID : undefined}
          onChange={(event) => {
            setValue(event.target.value);
            if (error) {
              setError(null);
            }
          }}
          className={`${baseInputClasses} ${borderClass}`}
        />
        <button
          type="submit"
          disabled={isSubmitting}
          className="min-h-[44px] rounded-xl bg-(--color-primary) px-4 text-base font-medium text-white hover:bg-(--color-primary-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) disabled:opacity-60"
        >
          Add
        </button>
      </div>
      {error && (
        <p id={ERROR_ELEMENT_ID} role="alert" className="mt-2 text-sm text-(--color-error-text)">
          {error}
        </p>
      )}
    </form>
  );
}
