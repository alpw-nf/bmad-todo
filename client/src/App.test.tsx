import {
  render,
  screen,
  waitForElementToBeRemoved,
  within,
  waitFor,
  fireEvent,
  act,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, beforeEach, vi } from 'vitest';

import App from './App';
import type { Todo } from './types/todo';

function renderWithProviders() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  );
}

function withSeed(todos: Todo[]) {
  globalThis.fetch = async () =>
    new Response(JSON.stringify(todos), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
}

// Stateful stub for delete flows: GET returns current list, DELETE mutates and returns 204.
function withMutableSeed(initial: Todo[]) {
  let state = [...initial];
  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    const method = (init?.method ?? 'GET').toUpperCase();
    if (method === 'DELETE') {
      const id = url.split('/').pop() ?? '';
      const before = state.length;
      state = state.filter((t) => t.id !== id);
      const status = state.length < before ? 204 : 404;
      if (status === 204) return new Response(null, { status: 204 });
      return new Response(
        JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Todo not found' } }),
        { status: 404, headers: { 'Content-Type': 'application/json' } },
      );
    }
    // default: GET /api/todos
    return new Response(JSON.stringify(state), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
}

describe('App', () => {
  beforeEach(() => {
    globalThis.fetch = async () =>
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
  });

  it('renders the app title', () => {
    renderWithProviders();
    expect(screen.getByText('bmad-todo')).toBeInTheDocument();
  });

  it('shows loading state initially', () => {
    renderWithProviders();
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByLabelText('Loading tasks')).toBeInTheDocument();
  });

  it('renders the app shell with main element', () => {
    renderWithProviders();
    expect(screen.getByRole('main')).toBeInTheDocument();
  });

  it('renders both Active and Completed section headers when both lists are non-empty', async () => {
    withSeed([
      {
        id: '1',
        description: 'Read book',
        completed: false,
        createdAt: '2026-04-24T10:00:00.000Z',
      },
      {
        id: '2',
        description: 'Buy groceries',
        completed: true,
        createdAt: '2026-04-24T09:00:00.000Z',
      },
    ]);
    renderWithProviders();
    await screen.findByRole('heading', { level: 2, name: /active/i });
    expect(screen.getByRole('heading', { level: 2, name: /completed/i })).toBeInTheDocument();
  });

  it('does not render the Completed section when there are no completed tasks', async () => {
    withSeed([
      {
        id: '1',
        description: 'Read book',
        completed: false,
        createdAt: '2026-04-24T10:00:00.000Z',
      },
    ]);
    renderWithProviders();
    await screen.findByRole('heading', { level: 2, name: /active/i });
    expect(screen.queryByRole('heading', { level: 2, name: /completed/i })).toBeNull();
  });

  it('renders the Active section header even when all tasks are completed', async () => {
    withSeed([
      {
        id: '1',
        description: 'Buy groceries',
        completed: true,
        createdAt: '2026-04-24T09:00:00.000Z',
      },
    ]);
    renderWithProviders();
    await screen.findByRole('heading', { level: 2, name: /active/i });
    expect(screen.getByRole('heading', { level: 2, name: /completed/i })).toBeInTheDocument();

    const activeSection = document.querySelector('section[aria-labelledby="active-heading"]');
    expect(activeSection).not.toBeNull();
    const activeList = within(activeSection as HTMLElement).getByRole('list');
    expect(activeList.children).toHaveLength(0);
  });

  it('renders the EmptyState full variant when there are zero todos', async () => {
    renderWithProviders();
    await waitForElementToBeRemoved(() => screen.queryByRole('status'));
    expect(screen.getByText('No tasks yet — type one above to get started')).toBeInTheDocument();
    expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0);
  });

  it('preserves the API response order within each section', async () => {
    withSeed([
      {
        id: '1',
        description: 'Task newest active',
        completed: false,
        createdAt: '2026-04-24T12:00:00.000Z',
      },
      {
        id: '2',
        description: 'Task older completed',
        completed: true,
        createdAt: '2026-04-24T11:00:00.000Z',
      },
      {
        id: '3',
        description: 'Task oldest active',
        completed: false,
        createdAt: '2026-04-24T10:00:00.000Z',
      },
    ]);
    renderWithProviders();
    await screen.findByRole('heading', { level: 2, name: /active/i });

    const activeSection = document.querySelector(
      'section[aria-labelledby="active-heading"]',
    ) as HTMLElement;
    const completedSection = document.querySelector(
      'section[aria-labelledby="completed-heading"]',
    ) as HTMLElement;

    const activeItems = within(activeSection).getAllByRole('listitem');
    expect(activeItems.map((li) => li.textContent)).toEqual([
      expect.stringContaining('Task newest active'),
      expect.stringContaining('Task oldest active'),
    ]);

    const completedItems = within(completedSection).getAllByRole('listitem');
    expect(completedItems.map((li) => li.textContent)).toEqual([
      expect.stringContaining('Task older completed'),
    ]);
  });

  it('deletes a row from the list when the delete button is activated and the exit animation completes', async () => {
    withMutableSeed([
      {
        id: '1',
        description: 'Buy groceries',
        completed: false,
        createdAt: '2026-04-24T10:00:00.000Z',
      },
      {
        id: '2',
        description: 'Read book',
        completed: false,
        createdAt: '2026-04-24T09:00:00.000Z',
      },
    ]);
    renderWithProviders();
    await screen.findByRole('button', { name: 'Delete: Buy groceries' });

    fireEvent.click(screen.getByRole('button', { name: 'Delete: Buy groceries' }));
    const li = screen.getByText('Buy groceries').closest('li') as HTMLLIElement;
    fireEvent.animationEnd(li, { animationName: 'task-row-exit' });

    await waitFor(() => {
      expect(screen.queryByText('Buy groceries')).toBeNull();
    });
    expect(screen.getByText('Read book')).toBeInTheDocument();
  });

  it('falls back to the No tasks yet placeholder when the last task is deleted', async () => {
    withMutableSeed([
      {
        id: '1',
        description: 'Buy groceries',
        completed: false,
        createdAt: '2026-04-24T10:00:00.000Z',
      },
    ]);
    renderWithProviders();
    await screen.findByRole('button', { name: 'Delete: Buy groceries' });

    fireEvent.click(screen.getByRole('button', { name: 'Delete: Buy groceries' }));
    const li = screen.getByText('Buy groceries').closest('li') as HTMLLIElement;
    fireEvent.animationEnd(li, { animationName: 'task-row-exit' });

    await waitFor(() => {
      expect(screen.getByText('No tasks yet — type one above to get started')).toBeInTheDocument();
    });
  });

  it('moves focus to the next task delete button in the same section after a deletion', async () => {
    withMutableSeed([
      {
        id: '1',
        description: 'First',
        completed: false,
        createdAt: '2026-04-24T10:00:00.000Z',
      },
      {
        id: '2',
        description: 'Second',
        completed: false,
        createdAt: '2026-04-24T09:00:00.000Z',
      },
    ]);
    renderWithProviders();
    await screen.findByRole('button', { name: 'Delete: First' });

    fireEvent.click(screen.getByRole('button', { name: 'Delete: First' }));
    const li = screen.getByText('First').closest('li') as HTMLLIElement;
    fireEvent.animationEnd(li, { animationName: 'task-row-exit' });

    await waitFor(() => {
      expect(screen.queryByText('First')).toBeNull();
    });
    await waitFor(() => {
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Delete: Second');
    });
  });

  it('falls focus back to the task description input when the last task is deleted', async () => {
    withMutableSeed([
      {
        id: '1',
        description: 'Only',
        completed: false,
        createdAt: '2026-04-24T10:00:00.000Z',
      },
    ]);
    renderWithProviders();
    await screen.findByRole('button', { name: 'Delete: Only' });

    fireEvent.click(screen.getByRole('button', { name: 'Delete: Only' }));
    const li = screen.getByText('Only').closest('li') as HTMLLIElement;
    fireEvent.animationEnd(li, { animationName: 'task-row-exit' });

    await waitFor(() => {
      expect(screen.getByText('No tasks yet — type one above to get started')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(document.activeElement?.getAttribute('aria-label')).toBe('New task description');
    });
  });

  it('renders the EmptyState full variant after deleting the last task', async () => {
    withMutableSeed([
      {
        id: '1',
        description: 'Buy groceries',
        completed: false,
        createdAt: '2026-04-27T10:00:00.000Z',
      },
    ]);
    renderWithProviders();
    await screen.findByRole('button', { name: 'Delete: Buy groceries' });

    fireEvent.click(screen.getByRole('button', { name: 'Delete: Buy groceries' }));
    const li = screen.getByText('Buy groceries').closest('li') as HTMLLIElement;
    fireEvent.animationEnd(li, { animationName: 'task-row-exit' });

    await waitFor(() => {
      expect(screen.getByText('No tasks yet — type one above to get started')).toBeInTheDocument();
    });
    expect(screen.queryByText(/^No tasks yet$/)).toBeNull();
  });

  it('renders the EmptyState active-empty variant when only completed tasks exist', async () => {
    withSeed([
      {
        id: '1',
        description: 'Buy groceries',
        completed: true,
        createdAt: '2026-04-24T09:00:00.000Z',
      },
    ]);
    renderWithProviders();
    await screen.findByRole('heading', { level: 2, name: /active/i });

    const activeSection = document.querySelector(
      'section[aria-labelledby="active-heading"]',
    ) as HTMLElement;
    const activeList = within(activeSection).getByRole('list');
    expect(activeList.children).toHaveLength(0);

    expect(within(activeSection).getByText('All caught up!')).toBeInTheDocument();

    expect(screen.getByRole('heading', { level: 2, name: /completed/i })).toBeInTheDocument();
    expect(screen.getByText('Buy groceries')).toBeInTheDocument();
  });

  it('transitions Active to active-empty when the last active task is toggled completed', async () => {
    let state: Todo[] = [
      {
        id: '1',
        description: 'Buy groceries',
        completed: false,
        createdAt: '2026-04-24T10:00:00.000Z',
      },
      {
        id: '2',
        description: 'Read book',
        completed: true,
        createdAt: '2026-04-24T09:00:00.000Z',
      },
    ];
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = (init?.method ?? 'GET').toUpperCase();
      if (method === 'PATCH') {
        const id = url.split('/').pop() ?? '';
        const body = JSON.parse((init?.body as string) ?? '{}') as { completed: boolean };
        state = state.map((t) => (t.id === id ? { ...t, completed: body.completed } : t));
        return new Response(JSON.stringify(state.find((t) => t.id === id) ?? {}), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(state), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    renderWithProviders();
    await screen.findByText('Buy groceries');

    fireEvent.click(screen.getByRole('checkbox', { name: /Mark Buy groceries as complete/ }));

    await waitFor(() => {
      expect(screen.getByText('All caught up!')).toBeInTheDocument();
    });
  });

  it('does not render any EmptyState when both sections have rows', async () => {
    withSeed([
      {
        id: '1',
        description: 'Buy groceries',
        completed: false,
        createdAt: '2026-04-24T10:00:00.000Z',
      },
      {
        id: '2',
        description: 'Read book',
        completed: true,
        createdAt: '2026-04-24T09:00:00.000Z',
      },
    ]);
    renderWithProviders();
    await screen.findByText('Buy groceries');
    expect(screen.queryByText('No tasks yet — type one above to get started')).toBeNull();
    expect(screen.queryByText('All caught up!')).toBeNull();
  });

  // Spec A — fetch-error renders ErrorState fetch variant
  it('renders the ErrorState fetch variant when the initial GET fails', async () => {
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });

    renderWithProviders();
    await waitForElementToBeRemoved(() => screen.queryByRole('status'));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/Couldn't load your tasks — please try again/);
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0);

    // Regression guard: the legacy placeholder ended in a period; the new ErrorState does not.
    expect(screen.queryByText(/please try again\.$/)).toBeNull();
  });

  // Spec B — Retry click triggers refetch and recovers to populated list
  it('recovers to a populated list when Retry is clicked after a fetch failure', async () => {
    let getCount = 0;
    globalThis.fetch = async () => {
      getCount += 1;
      if (getCount === 1) {
        return new Response(
          JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }),
          { status: 500, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify([
          {
            id: '1',
            description: 'Seeded task',
            completed: false,
            createdAt: '2026-04-27T10:00:00.000Z',
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    renderWithProviders();
    await screen.findByRole('button', { name: 'Retry' });

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByText('Seeded task');
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  // Spec C — Retry click recovers to empty state
  it('recovers to the EmptyState when Retry succeeds with no todos', async () => {
    let getCount = 0;
    globalThis.fetch = async () => {
      getCount += 1;
      if (getCount === 1) {
        return new Response(JSON.stringify({ error: {} }), { status: 500 });
      }
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    renderWithProviders();
    await screen.findByRole('button', { name: 'Retry' });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByText('No tasks yet — type one above to get started');
  });

  // Spec D — Retry button disabled while retry is in flight
  it('disables the Retry button while the retry is in flight', async () => {
    let resolveSecondGet: (value: Response) => void = () => {};
    let getCount = 0;
    globalThis.fetch = async () => {
      getCount += 1;
      if (getCount === 1) {
        return new Response(JSON.stringify({ error: {} }), { status: 500 });
      }
      return new Promise<Response>((resolve) => {
        resolveSecondGet = resolve;
      });
    };

    renderWithProviders();
    await screen.findByRole('button', { name: 'Retry' });

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Retry' })).toBeDisabled();
    });

    resolveSecondGet(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    await screen.findByText('No tasks yet — type one above to get started');
  });

  // Spec E — addTodo failure renders inline action error and reverts the optimistic row
  it('renders the action ErrorState when addTodo fails on the server', async () => {
    let postCalled = false;
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const method = (init?.method ?? 'GET').toUpperCase();
      void input;
      if (method === 'POST') {
        postCalled = true;
        return new Response(
          JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }),
          { status: 500, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    renderWithProviders();
    await screen.findByText('No tasks yet — type one above to get started');

    const input = screen.getByLabelText('New task description');
    fireEvent.change(input, { target: { value: 'Buy groceries' } });
    fireEvent.submit(input.closest('form')!);

    await waitFor(() => {
      expect(postCalled).toBe(true);
    });

    await screen.findByText("Couldn't add your task — try again");
    expect(screen.queryByText('Buy groceries')).toBeNull();
    expect(screen.getByText('No tasks yet — type one above to get started')).toBeInTheDocument();
  });

  // Spec F — toggleTodo failure renders inline action error and flips the toggle back
  it('renders the action ErrorState when toggleTodo fails on the server', async () => {
    const seeded: Todo = {
      id: '1',
      description: 'Buy groceries',
      completed: false,
      createdAt: '2026-04-27T10:00:00.000Z',
    };
    const state: Todo[] = [seeded];
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      const method = (init?.method ?? 'GET').toUpperCase();
      if (method === 'PATCH') {
        return new Response(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'boom' } }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(state), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    renderWithProviders();
    await screen.findByText('Buy groceries');

    fireEvent.click(screen.getByRole('checkbox', { name: /Mark Buy groceries as complete/ }));

    await screen.findByText("Couldn't update your task — try again");
    // Row is back in Active (not Completed) — assert via the active-heading section landmark
    const activeSection = document.querySelector(
      'section[aria-labelledby="active-heading"]',
    ) as HTMLElement;
    expect(within(activeSection).getByText('Buy groceries')).toBeInTheDocument();
  });

  // Spec G — deleteTodo failure renders inline action error and restores the row
  it('renders the action ErrorState when deleteTodo fails on the server', async () => {
    const seeded: Todo = {
      id: '1',
      description: 'Buy groceries',
      completed: false,
      createdAt: '2026-04-27T10:00:00.000Z',
    };
    const state: Todo[] = [seeded];
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      const method = (init?.method ?? 'GET').toUpperCase();
      if (method === 'DELETE') {
        return new Response(
          JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }),
          { status: 500, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify(state), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    renderWithProviders();
    await screen.findByRole('button', { name: 'Delete: Buy groceries' });

    fireEvent.click(screen.getByRole('button', { name: 'Delete: Buy groceries' }));
    const li = screen.getByText('Buy groceries').closest('li') as HTMLLIElement;
    fireEvent.animationEnd(li, { animationName: 'task-row-exit' });

    await screen.findByText("Couldn't delete your task — try again");
    expect(screen.getByText('Buy groceries')).toBeInTheDocument();
  });

  // Spec H — action error auto-dismisses after 5 seconds
  it('auto-dismisses the action ErrorState after 5 seconds', async () => {
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      const method = (init?.method ?? 'GET').toUpperCase();
      if (method === 'POST') {
        return new Response(
          JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }),
          { status: 500, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    renderWithProviders();
    await screen.findByText('No tasks yet — type one above to get started');

    const input = screen.getByLabelText('New task description');
    fireEvent.change(input, { target: { value: 'bad task' } });
    fireEvent.submit(input.closest('form')!);

    // Wait for inline error to mount under real timers (so the 5s setTimeout is scheduled
    // on the real clock — but also under control of the fake timer once we switch).
    await screen.findByText("Couldn't add your task — try again");

    // Switch to fake timers and re-trigger a fresh failure under fake-timer control so
    // the auto-dismiss setTimeout is scheduled against the fake clock.
    vi.useFakeTimers();
    try {
      // Trigger another failing submit — this re-fires onMutate (clears actionError),
      // then onError fires with fake setTimeout active, scheduling the 5s timer on the
      // fake clock.
      fireEvent.change(input, { target: { value: 'second bad' } });
      fireEvent.submit(input.closest('form')!);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(screen.getByText("Couldn't add your task — try again")).toBeInTheDocument();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(5_001);
      });
      expect(screen.queryByText("Couldn't add your task — try again")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  // Spec I — action error dismisses on the next user-action submit (fresh onMutate)
  it('clears the action ErrorState when the next mutation begins', async () => {
    let resolveSecondPost: (value: Response) => void = () => {};
    let postCount = 0;
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      void input;
      const method = (init?.method ?? 'GET').toUpperCase();
      if (method === 'POST') {
        postCount += 1;
        if (postCount === 1) {
          return new Response(JSON.stringify({ error: {} }), { status: 500 });
        }
        return new Promise<Response>((resolve) => {
          resolveSecondPost = resolve;
        });
      }
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    renderWithProviders();
    await screen.findByText('No tasks yet — type one above to get started');

    const input = screen.getByLabelText('New task description');
    fireEvent.change(input, { target: { value: 'first' } });
    fireEvent.submit(input.closest('form')!);
    await screen.findByText("Couldn't add your task — try again");

    fireEvent.change(input, { target: { value: 'second' } });
    fireEvent.submit(input.closest('form')!);

    await waitFor(() => {
      expect(screen.queryByText("Couldn't add your task — try again")).toBeNull();
    });

    // Settle the blocked POST so React Query doesn't leak a pending mutation
    resolveSecondPost(
      new Response(
        JSON.stringify({
          id: 'server-id',
          description: 'second',
          completed: false,
          createdAt: '2026-04-27T10:00:00.000Z',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    );
  });

  // Spec J — fetch-error and action-error never coexist
  it('does not render an inline action ErrorState while a fetch ErrorState is on screen', async () => {
    globalThis.fetch = async () => new Response(JSON.stringify({ error: {} }), { status: 500 });

    renderWithProviders();
    await screen.findByRole('button', { name: 'Retry' });

    const alerts = screen.getAllByRole('alert');
    expect(alerts).toHaveLength(1);
    expect(
      within(alerts[0] as HTMLElement).getByRole('button', { name: 'Retry' }),
    ).toBeInTheDocument();
  });
});
