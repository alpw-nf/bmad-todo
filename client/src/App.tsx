import { useEffect, useRef, useState } from 'react';

import { useTodos } from './hooks/useTodos';
import { LoadingState } from './components/LoadingState';
import { TaskInput } from './components/TaskInput';
import { TaskRow } from './components/TaskRow';
import { SectionHeader } from './components/SectionHeader';
import { EmptyState } from './components/EmptyState';
import { ErrorState } from './components/ErrorState';
import type { Todo } from './types/todo';

function App() {
  const {
    todos,
    isLoading,
    isError,
    isFetching,
    addTodo,
    isAddingTodo,
    toggleTodo,
    deleteTodo,
    refetch,
    actionError,
  } = useTodos();

  const activeTodos = todos.filter((t) => !t.completed);
  const completedTodos = todos.filter((t) => t.completed);

  // Latch fetch-error visibility across in-flight refetch. TanStack Query 5
  // resets `status` to 'pending' (so isError flips false) when refetch starts
  // with no cached data; keeping a sticky flag preserves the ErrorState (with
  // its disabled Retry button) until the refetch settles.
  const [hadFetchError, setHadFetchError] = useState(false);
  useEffect(() => {
    if (isError) {
      setHadFetchError(true);
    } else if (!isFetching) {
      setHadFetchError(false);
    }
  }, [isError, isFetching]);
  const showFetchError = isError || hadFetchError;

  const pendingFocusRef = useRef<{ nextTaskId: string | null } | null>(null);

  const handleDelete = (id: string, sectionTodos: Todo[]) => {
    const idx = sectionTodos.findIndex((t) => t.id === id);
    const nextInSection = idx >= 0 ? sectionTodos[idx + 1] : undefined;
    pendingFocusRef.current = { nextTaskId: nextInSection?.id ?? null };
    deleteTodo(id);
  };

  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending) return;
    pendingFocusRef.current = null;

    if (pending.nextTaskId) {
      const nextDeleteButton = document.querySelector<HTMLButtonElement>(
        `button[data-delete-id="${pending.nextTaskId}"]`,
      );
      if (nextDeleteButton) {
        nextDeleteButton.focus();
        return;
      }
    }
    const input = document.querySelector<HTMLInputElement>(
      'input[aria-label="New task description"]',
    );
    input?.focus();
  });

  return (
    <main className="mx-auto w-full max-w-[640px] px-4 py-12 md:px-6">
      <h1 className="mb-8 text-center text-2xl font-semibold text-(--color-text-primary)">
        bmad-todo
      </h1>

      <TaskInput onSubmit={addTodo} isSubmitting={isAddingTodo} />

      {actionError && !showFetchError && (
        <ErrorState variant="action" message={actionError.message} />
      )}

      {showFetchError ? (
        <ErrorState variant="fetch" onRetry={refetch} disabled={isFetching} />
      ) : isLoading ? (
        <LoadingState />
      ) : todos.length === 0 ? (
        <EmptyState variant="full" />
      ) : (
        <div className="space-y-8">
          <section aria-labelledby="active-heading">
            <SectionHeader id="active-heading">Active</SectionHeader>
            <ul aria-live="polite" className="space-y-2">
              {activeTodos.map((todo) => (
                <TaskRow
                  key={todo.id}
                  todo={todo}
                  onToggle={(id, nextCompleted) => toggleTodo({ id, completed: nextCompleted })}
                  onDelete={(id) => handleDelete(id, activeTodos)}
                />
              ))}
            </ul>
            {activeTodos.length === 0 && <EmptyState variant="active-empty" />}
          </section>
          {completedTodos.length > 0 && (
            <section aria-labelledby="completed-heading">
              <SectionHeader id="completed-heading">Completed</SectionHeader>
              <ul aria-live="polite" className="space-y-2">
                {completedTodos.map((todo) => (
                  <TaskRow
                    key={todo.id}
                    todo={todo}
                    onToggle={(id, nextCompleted) => toggleTodo({ id, completed: nextCompleted })}
                    onDelete={(id) => handleDelete(id, completedTodos)}
                  />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </main>
  );
}

export default App;
