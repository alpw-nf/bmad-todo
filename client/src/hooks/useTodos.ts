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

export function useTodos() {
  const queryClient = useQueryClient();

  const {
    data: todos = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['todos'],
    queryFn: fetchTodos,
  });

  const addMutation = useMutation({
    mutationFn: postTodo,
    onMutate: async (description: string) => {
      await queryClient.cancelQueries({ queryKey: ['todos'] });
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
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['todos'] });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, completed }: { id: string; completed: boolean }) => patchTodo(id, completed),
    onMutate: async ({ id, completed }) => {
      await queryClient.cancelQueries({ queryKey: ['todos'] });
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
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['todos'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTodoRequest(id),
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: ['todos'] });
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
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['todos'] });
    },
  });

  return {
    todos,
    isLoading,
    isError,
    error,
    addTodo: (description: string) => addMutation.mutate(description),
    isAddingTodo: addMutation.isPending,
    toggleTodo: (vars: { id: string; completed: boolean }) => toggleMutation.mutate(vars),
    isTogglingTodo: toggleMutation.isPending,
    deleteTodo: (id: string) => deleteMutation.mutate(id),
    isDeletingTodo: deleteMutation.isPending,
  };
}
