import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';

import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('renders the full-variant message verbatim inside a <p>', () => {
    render(<EmptyState variant="full" />);
    const message = screen.getByText('No tasks yet — type one above to get started');
    expect(message.tagName).toBe('P');
  });

  it('renders the active-empty-variant message verbatim inside a <p>', () => {
    render(<EmptyState variant="active-empty" />);
    const message = screen.getByText('All caught up!');
    expect(message.tagName).toBe('P');
  });

  it('exposes the message via an aria-live="polite" region', () => {
    render(<EmptyState variant="full" />);
    const message = screen.getByText('No tasks yet — type one above to get started');
    expect(message).toHaveAttribute('aria-live', 'polite');
  });

  it('uses py-8 spacing for the full variant', () => {
    render(<EmptyState variant="full" />);
    const message = screen.getByText('No tasks yet — type one above to get started');
    expect(message.className).toMatch(/py-8/);
  });

  it('uses tighter py-4 spacing for the active-empty variant', () => {
    render(<EmptyState variant="active-empty" />);
    const message = screen.getByText('All caught up!');
    expect(message.className).toMatch(/py-4/);
  });

  it('attaches the empty-state animation hook className', () => {
    render(<EmptyState variant="full" />);
    const message = screen.getByText('No tasks yet — type one above to get started');
    expect(message.className).toMatch(/empty-state/);
  });
});
