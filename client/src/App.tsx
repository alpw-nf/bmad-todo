import { useTodos } from './hooks/useTodos';
import { LoadingState } from './components/LoadingState';
import { TaskInput } from './components/TaskInput';
import { TaskRow } from './components/TaskRow';
import { SectionHeader } from './components/SectionHeader';

function App() {
  const { todos, isLoading, isError, addTodo, isAddingTodo, toggleTodo } = useTodos();

  const activeTodos = todos.filter((t) => !t.completed);
  const completedTodos = todos.filter((t) => t.completed);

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
      ) : todos.length === 0 ? (
        <p className="py-8 text-center text-base text-(--color-text-secondary)">No tasks yet</p>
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
                />
              ))}
            </ul>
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
