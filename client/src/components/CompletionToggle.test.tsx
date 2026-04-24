import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import { CompletionToggle } from './CompletionToggle';

describe('CompletionToggle', () => {
  it('renders a <button> with role="checkbox"', () => {
    render(
      <CompletionToggle completed={false} taskDescription="Buy groceries" onToggle={() => {}} />,
    );
    const toggle = screen.getByRole('checkbox');
    expect(toggle.tagName).toBe('BUTTON');
  });

  it('sets aria-checked="false" when completed is false', () => {
    render(
      <CompletionToggle completed={false} taskDescription="Buy groceries" onToggle={() => {}} />,
    );
    expect(screen.getByRole('checkbox')).toHaveAttribute('aria-checked', 'false');
  });

  it('sets aria-checked="true" when completed is true', () => {
    render(
      <CompletionToggle completed={true} taskDescription="Buy groceries" onToggle={() => {}} />,
    );
    expect(screen.getByRole('checkbox')).toHaveAttribute('aria-checked', 'true');
  });

  it('uses aria-label "Mark {desc} as complete" when unchecked', () => {
    render(
      <CompletionToggle completed={false} taskDescription="Buy groceries" onToggle={() => {}} />,
    );
    expect(screen.getByRole('checkbox')).toHaveAttribute(
      'aria-label',
      'Mark Buy groceries as complete',
    );
  });

  it('uses aria-label "Mark {desc} as incomplete" when checked', () => {
    render(
      <CompletionToggle completed={true} taskDescription="Buy groceries" onToggle={() => {}} />,
    );
    expect(screen.getByRole('checkbox')).toHaveAttribute(
      'aria-label',
      'Mark Buy groceries as incomplete',
    );
  });

  it('fires onToggle exactly once when clicked', () => {
    const onToggle = vi.fn();
    render(
      <CompletionToggle completed={false} taskDescription="Buy groceries" onToggle={onToggle} />,
    );
    fireEvent.click(screen.getByRole('checkbox'));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('renders the checkmark SVG only when completed is true', () => {
    const { container, rerender } = render(
      <CompletionToggle completed={false} taskDescription="Buy groceries" onToggle={() => {}} />,
    );
    expect(container.querySelector('svg')).toBeNull();

    rerender(
      <CompletionToggle completed={true} taskDescription="Buy groceries" onToggle={() => {}} />,
    );
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it('applies the 44px minimum touch target classes', () => {
    render(
      <CompletionToggle completed={false} taskDescription="Buy groceries" onToggle={() => {}} />,
    );
    const toggle = screen.getByRole('checkbox');
    expect(toggle.className).toMatch(/min-h-\[44px\]/);
    expect(toggle.className).toMatch(/min-w-\[44px\]/);
  });

  it('applies the focus-visible outline classes required by AC #8', () => {
    render(
      <CompletionToggle completed={false} taskDescription="Buy groceries" onToggle={() => {}} />,
    );
    const toggle = screen.getByRole('checkbox');
    expect(toggle.className).toMatch(/focus-visible:outline-2/);
    expect(toggle.className).toMatch(/focus-visible:outline-offset-2/);
    expect(toggle.className).toMatch(/focus-visible:outline-\(--color-primary\)/);
  });
});
