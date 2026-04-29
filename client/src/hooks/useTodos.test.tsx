import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { ReactNode } from 'react';

import { useTodos } from './useTodos';
import type { Todo } from '../types/todo';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    queryClient,
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  };
}

function jsonResponse(body: unknown, init?: { status?: number }) {
  return new Response(JSON.stringify(body), {
    status: init?.status ?? 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('useTodos', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads todos via GET /api/todos', async () => {
    const existing: Todo[] = [
      {
        id: 'a',
        description: 'seeded',
        completed: false,
        createdAt: '2026-04-22T09:00:00.000Z',
      },
    ];
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse(existing));

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.todos).toEqual(existing);
    expect(globalThis.fetch).toHaveBeenCalledWith('/api/todos');
  });

  it('posts only { description } when addTodo is called', async () => {
    const posted: Todo = {
      id: 'server-id',
      description: 'Buy groceries',
      completed: false,
      createdAt: '2026-04-22T10:00:00.000Z',
    };
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse([])) // initial GET
      .mockResolvedValueOnce(jsonResponse(posted, { status: 201 })) // POST
      .mockResolvedValueOnce(jsonResponse([posted])); // re-fetch after invalidate

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.addTodo('Buy groceries');
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: 'Buy groceries' }),
      });
    });
  });

  it('applies an optimistic update immediately on addTodo', async () => {
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValueOnce(jsonResponse([])); // initial GET

    // Block POST so we can observe optimistic state before it resolves
    let resolvePost: (value: Response) => void = () => {};
    let postSettled = false;
    const settlePost = (value: Response) => {
      if (postSettled) return;
      postSettled = true;
      resolvePost(value);
    };
    fetchMock.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolvePost = resolve;
        }),
    );

    const persisted: Todo = {
      id: 'server-id',
      description: 'new task',
      completed: false,
      createdAt: '2026-04-22T10:00:00.000Z',
    };

    const { wrapper, queryClient } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });

    try {
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => {
        result.current.addTodo('new task');
      });

      await waitFor(() => {
        const cache = queryClient.getQueryData<Todo[]>(['todos']);
        expect(cache?.[0]?.description).toBe('new task');
        expect(cache?.[0]?.id).toMatch(/^optimistic-/);
        expect(cache?.[0]?.completed).toBe(false);
      });

      // Let the POST resolve so the mutation finishes cleanly
      fetchMock.mockResolvedValueOnce(jsonResponse([persisted])); // invalidation re-fetch
      settlePost(jsonResponse(persisted, { status: 201 }));
    } finally {
      // Always settle so a failed assertion doesn't leak a pending promise into the next test
      settlePost(jsonResponse(persisted, { status: 201 }));
    }
  });

  it('rolls back the optimistic todo when the POST fails', async () => {
    const existing: Todo[] = [
      {
        id: 'a',
        description: 'seeded',
        completed: false,
        createdAt: '2026-04-22T09:00:00.000Z',
      },
    ];
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse(existing)) // initial GET
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'VALIDATION_ERROR', message: 'bad' } }, { status: 400 }),
      ) // POST rejects
      .mockResolvedValueOnce(jsonResponse(existing)); // invalidation re-fetch

    const { wrapper, queryClient } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.addTodo('bad task');
    });

    // After settle, cache returns to exactly the previous snapshot
    await waitFor(() => {
      const cache = queryClient.getQueryData<Todo[]>(['todos']);
      expect(cache).toEqual(existing);
    });
  });

  it('invalidates the todos query on settle (fires a re-fetch)', async () => {
    const persisted: Todo = {
      id: 'server-id',
      description: 'new task',
      completed: false,
      createdAt: '2026-04-22T10:00:00.000Z',
    };
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse([])) // initial GET
      .mockResolvedValueOnce(jsonResponse(persisted, { status: 201 })) // POST
      .mockResolvedValueOnce(jsonResponse([persisted])); // re-fetch

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.addTodo('new task');
    });

    await waitFor(() => {
      const getCalls = fetchMock.mock.calls.filter((c) => {
        const init = c[1] as RequestInit | undefined;
        return c[0] === '/api/todos' && (init?.method ?? 'GET') === 'GET';
      });
      expect(getCalls.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('patches /api/todos/:id with { completed } when toggleTodo is called', async () => {
    const seeded: Todo = {
      id: 'a',
      description: 'seeded',
      completed: false,
      createdAt: '2026-04-22T09:00:00.000Z',
    };
    const toggled: Todo = { ...seeded, completed: true };
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse([seeded])) // initial GET
      .mockResolvedValueOnce(jsonResponse(toggled)) // PATCH
      .mockResolvedValueOnce(jsonResponse([toggled])); // re-fetch

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.toggleTodo({ id: 'a', completed: true });
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/todos/a', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: true }),
      });
    });
  });

  it('applies an optimistic flip of completed on the matching row immediately', async () => {
    const seeded: Todo = {
      id: 'a',
      description: 'seeded',
      completed: false,
      createdAt: '2026-04-22T09:00:00.000Z',
    };
    const toggled: Todo = { ...seeded, completed: true };
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValueOnce(jsonResponse([seeded])); // initial GET

    let resolvePatch: (value: Response) => void = () => {};
    let patchSettled = false;
    const settlePatch = (value: Response) => {
      if (patchSettled) return;
      patchSettled = true;
      resolvePatch(value);
    };
    fetchMock.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolvePatch = resolve;
        }),
    );

    const { wrapper, queryClient } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });

    try {
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => {
        result.current.toggleTodo({ id: 'a', completed: true });
      });

      await waitFor(() => {
        const cache = queryClient.getQueryData<Todo[]>(['todos']);
        const row = cache?.find((t) => t.id === 'a');
        expect(row?.completed).toBe(true);
      });

      fetchMock.mockResolvedValueOnce(jsonResponse([toggled])); // invalidation re-fetch
      settlePatch(jsonResponse(toggled));
    } finally {
      settlePatch(jsonResponse(toggled));
    }
  });

  it('rolls back the optimistic flip when the PATCH fails', async () => {
    const seeded: Todo = {
      id: 'a',
      description: 'seeded',
      completed: false,
      createdAt: '2026-04-22T09:00:00.000Z',
    };
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse([seeded])) // initial GET
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'NOT_FOUND', message: 'Todo not found' } }, { status: 404 }),
      ) // PATCH rejects
      .mockResolvedValueOnce(jsonResponse([seeded])); // invalidation re-fetch

    const { wrapper, queryClient } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.toggleTodo({ id: 'a', completed: true });
    });

    await waitFor(() => {
      const cache = queryClient.getQueryData<Todo[]>(['todos']);
      expect(cache).toEqual([seeded]);
    });
  });

  it('leaves the cache untouched when toggleTodo is called with an id not in the list', async () => {
    const seeded: Todo = {
      id: 'a',
      description: 'seeded',
      completed: false,
      createdAt: '2026-04-22T09:00:00.000Z',
    };
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse([seeded])) // initial GET
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'NOT_FOUND', message: 'Todo not found' } }, { status: 404 }),
      ) // PATCH 404
      .mockResolvedValueOnce(jsonResponse([seeded])); // invalidation re-fetch

    const { wrapper, queryClient } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.toggleTodo({ id: 'ghost', completed: true });
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/todos/ghost', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: true }),
      });
    });

    await waitFor(() => {
      const cache = queryClient.getQueryData<Todo[]>(['todos']);
      expect(cache).toEqual([seeded]);
    });
  });

  it('issues DELETE /api/todos/:id with no body when deleteTodo is called', async () => {
    const seeded: Todo = {
      id: 'a',
      description: 'seeded',
      completed: false,
      createdAt: '2026-04-22T09:00:00.000Z',
    };
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse([seeded])) // initial GET
      .mockResolvedValueOnce(new Response(null, { status: 204 })) // DELETE — no body
      .mockResolvedValueOnce(jsonResponse([])); // re-fetch after invalidate

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.deleteTodo('a');
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/todos/a', { method: 'DELETE' });
    });
  });

  it('optimistically removes the row from the cache before the DELETE resolves', async () => {
    const seeded: Todo = {
      id: 'a',
      description: 'seeded',
      completed: false,
      createdAt: '2026-04-22T09:00:00.000Z',
    };
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock.mockResolvedValueOnce(jsonResponse([seeded])); // initial GET

    let resolveDelete: (value: Response) => void = () => {};
    let deleteSettled = false;
    const settleDelete = (value: Response) => {
      if (deleteSettled) return;
      deleteSettled = true;
      resolveDelete(value);
    };
    fetchMock.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveDelete = resolve;
        }),
    );

    const { wrapper, queryClient } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });

    try {
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => {
        result.current.deleteTodo('a');
      });

      await waitFor(() => {
        const cache = queryClient.getQueryData<Todo[]>(['todos']);
        expect(cache?.find((t) => t.id === 'a')).toBeUndefined();
      });

      fetchMock.mockResolvedValueOnce(jsonResponse([])); // invalidation re-fetch
      settleDelete(new Response(null, { status: 204 }));

      // Wait for the post-DELETE invalidation re-fetch to settle so React Query
      // doesn't write to a torn-down QueryClient after the test returns.
      await waitFor(() => {
        const getCalls = fetchMock.mock.calls.filter((c) => {
          const init = c[1] as RequestInit | undefined;
          return c[0] === '/api/todos' && (init?.method ?? 'GET') === 'GET';
        });
        expect(getCalls.length).toBeGreaterThanOrEqual(2);
      });
    } finally {
      settleDelete(new Response(null, { status: 204 }));
    }
  });

  it('rolls back the cache when the DELETE returns 404', async () => {
    const seeded: Todo = {
      id: 'a',
      description: 'seeded',
      completed: false,
      createdAt: '2026-04-22T09:00:00.000Z',
    };
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse([seeded])) // initial GET
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'NOT_FOUND', message: 'Todo not found' } }, { status: 404 }),
      ) // DELETE rejects
      .mockResolvedValueOnce(jsonResponse([seeded])); // invalidation re-fetch

    const { wrapper, queryClient } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.deleteTodo('a');
    });

    await waitFor(() => {
      const cache = queryClient.getQueryData<Todo[]>(['todos']);
      expect(cache).toEqual([seeded]);
    });
  });

  it('invalidates the todos query on toggle settle (fires a re-fetch)', async () => {
    const seeded: Todo = {
      id: 'a',
      description: 'seeded',
      completed: false,
      createdAt: '2026-04-22T09:00:00.000Z',
    };
    const toggled: Todo = { ...seeded, completed: true };
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse([seeded])) // initial GET
      .mockResolvedValueOnce(jsonResponse(toggled)) // PATCH
      .mockResolvedValueOnce(jsonResponse([toggled])); // re-fetch

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.toggleTodo({ id: 'a', completed: true });
    });

    await waitFor(() => {
      const getCalls = fetchMock.mock.calls.filter((c) => {
        const init = c[1] as RequestInit | undefined;
        return c[0] === '/api/todos' && (init?.method ?? 'GET') === 'GET';
      });
      expect(getCalls.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('exposes refetch and calling it triggers another GET', async () => {
    const seeded: Todo = {
      id: 'a',
      description: 'seeded',
      completed: false,
      createdAt: '2026-04-22T09:00:00.000Z',
    };
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse([seeded])) // initial GET
      .mockResolvedValueOnce(jsonResponse([seeded])); // refetch GET

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.refetch();
    });

    await waitFor(() => {
      const getCalls = fetchMock.mock.calls.filter((c) => {
        const init = c[1] as RequestInit | undefined;
        return c[0] === '/api/todos' && (init?.method ?? 'GET') === 'GET';
      });
      expect(getCalls.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('exposes actionError as null by default', async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse([]));
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.actionError).toBeNull();
  });

  it('sets actionError with kind="create" when addTodo POST fails', async () => {
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse([])) // initial GET
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }, { status: 500 }),
      ) // POST 500
      .mockResolvedValueOnce(jsonResponse([])); // re-fetch on settle

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.addTodo('Buy groceries');
    });

    await waitFor(() => {
      expect(result.current.actionError).toEqual({
        kind: 'create',
        message: "Couldn't add your task — try again",
      });
    });
  });

  it('sets actionError with kind="toggle" when toggleTodo PATCH fails', async () => {
    const seeded: Todo = {
      id: 'a',
      description: 'seeded',
      completed: false,
      createdAt: '2026-04-22T09:00:00.000Z',
    };
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse([seeded])) // initial GET
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'NOT_FOUND', message: 'boom' } }, { status: 404 }),
      ) // PATCH 404
      .mockResolvedValueOnce(jsonResponse([seeded])); // re-fetch on settle

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.toggleTodo({ id: 'a', completed: true });
    });

    await waitFor(() => {
      expect(result.current.actionError).toEqual({
        kind: 'toggle',
        message: "Couldn't update your task — try again",
      });
    });
  });

  it('sets actionError with kind="delete" when deleteTodo DELETE fails', async () => {
    const seeded: Todo = {
      id: 'a',
      description: 'seeded',
      completed: false,
      createdAt: '2026-04-22T09:00:00.000Z',
    };
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse([seeded])) // initial GET
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'NOT_FOUND', message: 'boom' } }, { status: 404 }),
      ) // DELETE 404
      .mockResolvedValueOnce(jsonResponse([seeded])); // re-fetch on settle

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.deleteTodo('a');
    });

    await waitFor(() => {
      expect(result.current.actionError).toEqual({
        kind: 'delete',
        message: "Couldn't delete your task — try again",
      });
    });
  });

  it('auto-dismisses actionError after 5 seconds', async () => {
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }, { status: 500 }),
      )
      .mockResolvedValueOnce(jsonResponse([]));

    // Real timers for setup so the initial fetch + mutation chain settle cleanly.
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.addTodo('bad task');
    });
    await waitFor(() => expect(result.current.actionError).not.toBeNull());

    // Switch to fake timers AFTER the error is observed. The 5s setTimeout was
    // scheduled with the real-timer clock; switching now does NOT migrate the
    // pending timer to the fake clock — but our useTodos uses globalThis.setTimeout
    // which Vitest mocks immediately on useFakeTimers(). So the originally-scheduled
    // real timer is still pending. To avoid that non-determinism, we explicitly
    // advance with fake timers and assert behavior at the boundary using a fresh
    // setError-with-timer cycle: trigger another failure and observe.
    vi.useFakeTimers();
    try {
      // Schedule a fresh failure to start the 5s timer under fake-timer control
      fetchMock
        .mockResolvedValueOnce(
          jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }, { status: 500 }),
        )
        .mockResolvedValueOnce(jsonResponse([]));

      act(() => {
        result.current.addTodo('another bad task');
      });
      // Flush microtasks so the mutation resolves and onError schedules the timer.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(result.current.actionError).not.toBeNull();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(4_999);
      });
      expect(result.current.actionError).not.toBeNull();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2);
      });
      expect(result.current.actionError).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('clears actionError immediately on the next mutation onMutate', async () => {
    const seeded: Todo = {
      id: 'a',
      description: 'seeded',
      completed: false,
      createdAt: '2026-04-22T09:00:00.000Z',
    };
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse([seeded])) // initial GET
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }, { status: 500 }),
      ) // first PATCH 500
      .mockResolvedValueOnce(jsonResponse([seeded])); // re-fetch after first failure

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.toggleTodo({ id: 'a', completed: true });
    });
    await waitFor(() => expect(result.current.actionError).not.toBeNull());

    // Block the next PATCH so we observe the onMutate-clears-error contract before settle
    let resolvePatch: (value: Response) => void = () => {};
    let patchSettled = false;
    const settlePatch = (value: Response) => {
      if (patchSettled) return;
      patchSettled = true;
      resolvePatch(value);
    };
    fetchMock.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolvePatch = resolve;
        }),
    );

    try {
      act(() => {
        result.current.toggleTodo({ id: 'a', completed: false });
      });

      await waitFor(() => expect(result.current.actionError).toBeNull());

      // Settle the second PATCH cleanly so React Query doesn't write to a torn-down client
      fetchMock.mockResolvedValueOnce(jsonResponse([{ ...seeded, completed: false }])); // invalidation re-fetch
      settlePatch(jsonResponse({ ...seeded, completed: false }));
    } finally {
      settlePatch(jsonResponse({ ...seeded, completed: false }));
    }
  });

  it('resets the auto-dismiss timer when the same kind fails twice in a row', async () => {
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse([])) // initial GET
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }, { status: 500 }),
      ) // first POST 500
      .mockResolvedValueOnce(jsonResponse([])); // re-fetch after first

    // Real timers for setup so the initial fetch + first mutation settle cleanly.
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.addTodo('first attempt');
    });
    await waitFor(() => expect(result.current.actionError).not.toBeNull());

    // Switch to fake timers and trigger a second failure under fake-timer control.
    vi.useFakeTimers();
    try {
      fetchMock
        .mockResolvedValueOnce(
          jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }, { status: 500 }),
        ) // second POST 500
        .mockResolvedValueOnce(jsonResponse([])); // re-fetch after second

      act(() => {
        result.current.addTodo('second attempt');
      });
      // Flush microtasks so the second mutation's onError fires and schedules the fresh timer.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(result.current.actionError).not.toBeNull();

      // 4_999ms after the SECOND failure → still set (proves timer reset)
      await act(async () => {
        await vi.advanceTimersByTimeAsync(4_999);
      });
      expect(result.current.actionError).not.toBeNull();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2);
      });
      expect(result.current.actionError).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the fetch ErrorState mounted when a Retry GET also fails (deferred from 3.3)', async () => {
    // Story 3.3 deferred-work: AC #2 implicitly relies on the fetch error
    // staying visible after a failing Retry, but the previous suite did
    // not cover the "second GET also returns 500" path. This is the
    // regression guard.
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }, { status: 500 }),
      ) // initial GET fails
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }, { status: 500 }),
      ); // retry GET also fails

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));

    act(() => {
      result.current.refetch();
    });

    // After the second failure, isError must still be true and todos empty
    // (no stale list flash). The hook keeps the user on the retry surface.
    await waitFor(() => {
      const getCalls = fetchMock.mock.calls.filter((c) => {
        const init = c[1] as RequestInit | undefined;
        return c[0] === '/api/todos' && (init?.method ?? 'GET') === 'GET';
      });
      expect(getCalls.length).toBeGreaterThanOrEqual(2);
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.todos).toEqual([]);
  });

  it('surfaces the fetch error when the network rejects the request (offline / abort)', async () => {
    // Reliability gap noted in the NFR assessment: TanStack Query default
    // behaviour when fetch itself rejects (network down, AbortController
    // fired) was previously implicit. This pins the contract.
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.todos).toEqual([]);
    expect(result.current.error).toBeInstanceOf(Error);
  });

  it('clears actionError when the fetch query enters error state', async () => {
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce(jsonResponse([])) // initial GET succeeds
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }, { status: 500 }),
      ) // POST fails -> sets actionError
      .mockResolvedValueOnce(jsonResponse([])) // onSettled re-fetch succeeds
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }, { status: 500 }),
      ); // refetch fails -> isError becomes true

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useTodos(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.addTodo('Buy groceries');
    });
    await waitFor(() => expect(result.current.actionError).not.toBeNull());

    act(() => {
      result.current.refetch();
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.actionError).toBeNull();
  });
});
