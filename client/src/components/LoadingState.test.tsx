import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';

import { LoadingState } from './LoadingState';

describe('LoadingState', () => {
  it('renders a loading indicator', () => {
    render(<LoadingState />);
    const status = screen.getByRole('status');
    expect(status).toBeInTheDocument();
  });

  it('has aria-live="polite" for screen reader announcements', () => {
    render(<LoadingState />);
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
  });

  it('has aria-label="Loading tasks"', () => {
    render(<LoadingState />);
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-label', 'Loading tasks');
  });
});
