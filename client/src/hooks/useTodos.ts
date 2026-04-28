import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { ApiError, Todo } from '../types/todo';

async function fetchTodos(): Promise<Todo[]> {
  const response = await fetch('/api/todos');
  if (!response.ok) {
    throw new Error('Failed to fetch todos');
  }
  return response.json();
}

async function postTodo(description: string): Promise<Todo> {
  const response = await fetch('/api/todos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ description }),
  });
  if (!response.ok) {
    const message = await response
      .json()
      .then((body: ApiError) => body?.error?.message)
      .catch(() => undefined);
    throw new Error(message ?? 'Failed to create todo');
  }
  return response.json();
}

async function patchTodo(id: string, completed: boolean): Promise<Todo> {
  const response = await fetch(`/api/todos/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ completed }),
  });
  if (!response.ok) {
    const message = await response
      .json()
      .then((body: ApiError) => body?.error?.message)
      .catch(() => undefined);
    throw new Error(message ?? 'Failed to update todo');
  }
  return response.json();
}

async function deleteTodoRequest(id: string): Promise<void> {
  const response = await fetch(`/api/todos/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const message = await response
      .json()
      .then((body: ApiError) => body?.error?.message)
      .catch(() => undefined);
    throw new Error(message ?? 'Failed to delete todo');
  }
}

type ActionErrorKind = 'create' | 'toggle' | 'delete';

interface ActionError {
  kind: ActionErrorKind;
  message: string;
}

const ACTION_ERROR_MESSAGES: Record<ActionErrorKind, string> = {
  create: "Couldn't add your task — try again",
  toggle: "Couldn't update your task — try again",
  delete: "Couldn't delete your task — try again",
};

const ACTION_ERROR_DISMISS_MS = 5_000;

export function useTodos() {
  const queryClient = useQueryClient();

  const {
    data: todos = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['todos'],
    queryFn: fetchTodos,
    retry: false,
  });

  const [actionError, setActionError] = useState<ActionError | null>(null);
  const actionErrorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearActionErrorTimer = () => {
    if (actionErrorTimerRef.current !== null) {
      clearTimeout(actionErrorTimerRef.current);
      actionErrorTimerRef.current = null;
    }
  };

  const setActionErrorWithTimer = (next: ActionError) => {
    clearActionErrorTimer();
    setActionError(next);
    actionErrorTimerRef.current = setTimeout(() => {
      setActionError(null);
      actionErrorTimerRef.current = null;
    }, ACTION_ERROR_DISMISS_MS);
  };

  useEffect(() => {
    return () => {
      clearActionErrorTimer();
    };
  }, []);

  // AC #9: fetch-error wins. Clear any pending action-error (and its dismiss
  // timer) the moment the fetch query enters error state, so the inline
  // action-error doesn't pop back into view when a subsequent retry succeeds.
  useEffect(() => {
    if (isError) {
      clearActionErrorTimer();
      setActionError(null);
    }
  }, [isError]);

  const addMutation = useMutation({
    mutationFn: postTodo,
    onMutate: async (description: string) => {
      await queryClient.cancelQueries({ queryKey: ['todos'] });
      clearActionErrorTimer();
      setActionError(null);
      const previousTodos = queryClient.getQueryData<Todo[]>(['todos']) ?? [];
      const optimisticTodo: Todo = {
        id: `optimistic-${crypto.randomUUID()}`,
        description: description.trim(),
        completed: false,
        createdAt: new Date().toISOString(),
      };
      queryClient.setQueryData<Todo[]>(['todos'], [optimisticTodo, ...previousTodos]);
      return { previousTodos };
    },
    onError: (_err, _description, context) => {
      if (context?.previousTodos) {
        queryClient.setQueryData(['todos'], context.previousTodos);
      }
      setActionErrorWithTimer({ kind: 'create', message: ACTION_ERROR_MESSAGES.create });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['todos'] });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, completed }: { id: string; completed: boolean }) => patchTodo(id, completed),
    onMutate: async ({ id, completed }) => {
      await queryClient.cancelQueries({ queryKey: ['todos'] });
      clearActionErrorTimer();
      setActionError(null);
      const previousTodos = queryClient.getQueryData<Todo[]>(['todos']) ?? [];
      queryClient.setQueryData<Todo[]>(
        ['todos'],
        previousTodos.map((t) => (t.id === id ? { ...t, completed } : t)),
      );
      return { previousTodos };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousTodos) {
        queryClient.setQueryData(['todos'], context.previousTodos);
      }
      setActionErrorWithTimer({ kind: 'toggle', message: ACTION_ERROR_MESSAGES.toggle });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['todos'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTodoRequest(id),
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: ['todos'] });
      clearActionErrorTimer();
      setActionError(null);
      const previousTodos = queryClient.getQueryData<Todo[]>(['todos']) ?? [];
      queryClient.setQueryData<Todo[]>(
        ['todos'],
        previousTodos.filter((t) => t.id !== id),
      );
      return { previousTodos };
    },
    onError: (_err, _id, context) => {
      if (context?.previousTodos) {
        queryClient.setQueryData(['todos'], context.previousTodos);
      }
      setActionErrorWithTimer({ kind: 'delete', message: ACTION_ERROR_MESSAGES.delete });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['todos'] });
    },
  });

  return {
    todos,
    isLoading,
    isError,
    isFetching,
    error,
    refetch: () => {
      void refetch();
    },
    actionError,
    addTodo: (description: string) => addMutation.mutate(description),
    isAddingTodo: addMutation.isPending,
    toggleTodo: (vars: { id: string; completed: boolean }) => toggleMutation.mutate(vars),
    isTogglingTodo: toggleMutation.isPending,
    deleteTodo: (id: string) => deleteMutation.mutate(id),
    isDeletingTodo: deleteMutation.isPending,
  };
}
