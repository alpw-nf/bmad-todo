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

  return {
    todos,
    isLoading,
    isError,
    error,
    addTodo: (description: string) => addMutation.mutate(description),
    isAddingTodo: addMutation.isPending,
  };
}
