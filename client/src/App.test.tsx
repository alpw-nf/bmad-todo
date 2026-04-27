import { render, screen, waitForElementToBeRemoved, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, beforeEach } from 'vitest';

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

  it('still renders the "No tasks yet" placeholder when there are zero todos', async () => {
    renderWithProviders();
    await waitForElementToBeRemoved(() => screen.queryByRole('status'));
    expect(screen.getByText('No tasks yet')).toBeInTheDocument();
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
});
