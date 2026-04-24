import { useTodos } from './hooks/useTodos';
import { LoadingState } from './components/LoadingState';
import { TaskInput } from './components/TaskInput';
import { TaskRow } from './components/TaskRow';

function App() {
  const { todos, isLoading, isError, addTodo, isAddingTodo, toggleTodo } = useTodos();

  return (
    <main className="mx-auto w-full max-w-[640px] px-4 py-12 md:px-6">
      <h1 className="mb-8 text-center text-2xl font-semibold text-(--color-text-primary)">
        bmad-todo
      </h1>

      <TaskInput onSubmit={addTodo} isSubmitting={isAddingTodo} />

      {isLoading ? (
        <LoadingState />
      ) : isError ? (
        <p role="alert" className="text-center text-sm text-(--color-error)">
          Couldn't load your tasks — please try again.
        </p>
      ) : (
        <section aria-labelledby="tasks-heading">
          <h2
            id="tasks-heading"
            className="mb-4 text-sm font-semibold uppercase tracking-wide text-(--color-text-secondary)"
          >
            Tasks
          </h2>
          {todos.length === 0 ? (
            <p className="py-8 text-center text-base text-(--color-text-secondary)">No tasks yet</p>
          ) : (
            <ul className="space-y-2">
              {todos.map((todo) => (
                <TaskRow
                  key={todo.id}
                  todo={todo}
                  onToggle={(id, nextCompleted) => toggleTodo({ id, completed: nextCompleted })}
                />
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}

export default App;
