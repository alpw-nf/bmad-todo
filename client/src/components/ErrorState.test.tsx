import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import { ErrorState } from './ErrorState';

describe('ErrorState', () => {
  describe('variant="fetch"', () => {
    it('renders the fetch error message verbatim inside a <p>', () => {
      render(<ErrorState variant="fetch" onRetry={() => {}} />);
      const message = screen.getByText("Couldn't load your tasks — please try again");
      expect(message.tagName).toBe('P');
    });

    it('renders a Retry button', () => {
      render(<ErrorState variant="fetch" onRetry={() => {}} />);
      expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    });

    it('calls onRetry when the Retry button is clicked', () => {
      const onRetry = vi.fn();
      render(<ErrorState variant="fetch" onRetry={onRetry} />);
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      expect(onRetry).toHaveBeenCalledTimes(1);
    });

    it('disables the Retry button when disabled is true', () => {
      render(<ErrorState variant="fetch" onRetry={() => {}} disabled />);
      expect(screen.getByRole('button', { name: 'Retry' })).toBeDisabled();
    });

    it('exposes role="alert" on the wrapper region', () => {
      render(<ErrorState variant="fetch" onRetry={() => {}} />);
      const region = screen.getByRole('alert');
      expect(region).toBeInTheDocument();
    });

    it('attaches the error-state animation hook className', () => {
      render(<ErrorState variant="fetch" onRetry={() => {}} />);
      const region = screen.getByRole('alert');
      expect(region.className).toMatch(/error-state/);
    });
  });

  describe('variant="action"', () => {
    it('renders the message prop verbatim inside a <p> with role="alert"', () => {
      render(<ErrorState variant="action" message="Couldn't add your task — try again" />);
      const region = screen.getByRole('alert');
      expect(region.tagName).toBe('P');
      expect(region.textContent).toBe("Couldn't add your task — try again");
    });

    it('does not render any button', () => {
      render(<ErrorState variant="action" message="anything" />);
      expect(screen.queryByRole('button')).toBeNull();
    });

    it('attaches the error-state animation hook className', () => {
      render(<ErrorState variant="action" message="anything" />);
      expect(screen.getByRole('alert').className).toMatch(/error-state/);
    });
  });
});
