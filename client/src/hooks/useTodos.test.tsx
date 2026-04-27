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
});
