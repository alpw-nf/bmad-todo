import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import { TaskInput } from './TaskInput';

function renderTaskInput(overrides?: { isSubmitting?: boolean }) {
  const onSubmit = vi.fn();
  render(<TaskInput onSubmit={onSubmit} isSubmitting={overrides?.isSubmitting} />);
  const input = screen.getByLabelText('New task description') as HTMLInputElement;
  const button = screen.getByRole('button', { name: 'Add' });
  return { onSubmit, input, button };
}

describe('TaskInput', () => {
  it('renders with placeholder and an empty input', () => {
    const { input } = renderTaskInput();
    expect(input).toHaveAttribute('placeholder', 'What needs to be done?');
    expect(input.value).toBe('');
  });

  it('submits the trimmed value and clears the input on Enter', () => {
    const { onSubmit, input } = renderTaskInput();
    fireEvent.change(input, { target: { value: '  Buy groceries  ' } });
    fireEvent.submit(input.closest('form')!);
    expect(onSubmit).toHaveBeenCalledWith('Buy groceries');
    expect(input.value).toBe('');
  });

  it('submits via clicking the Add button (mobile path)', () => {
    const { onSubmit, input, button } = renderTaskInput();
    fireEvent.change(input, { target: { value: 'Read book' } });
    fireEvent.click(button);
    expect(onSubmit).toHaveBeenCalledWith('Read book');
    expect(input.value).toBe('');
  });

  it('shows an error, does not call onSubmit, and omits aria-describedby when empty', () => {
    const { onSubmit, input } = renderTaskInput();
    // Before submit: no aria-describedby
    expect(input).not.toHaveAttribute('aria-describedby');
    fireEvent.submit(input.closest('form')!);
    expect(onSubmit).not.toHaveBeenCalled();
    const error = screen.getByRole('alert');
    expect(error).toHaveTextContent('Please enter a task description');
    expect(input).toHaveAttribute('aria-describedby', error.id);
  });

  it('treats whitespace-only input as empty', () => {
    const { onSubmit, input } = renderTaskInput();
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.submit(input.closest('form')!);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a task description');
  });

  it('clears the error as soon as the user types anything', () => {
    const { input } = renderTaskInput();
    fireEvent.submit(input.closest('form')!);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'a' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute('aria-describedby');
  });

  it('keeps focus on the input after a successful submit', () => {
    const { input } = renderTaskInput();
    input.focus();
    fireEvent.change(input, { target: { value: 'Focus me' } });
    fireEvent.submit(input.closest('form')!);
    expect(input).toHaveFocus();
  });

  it('disables the Add button while a submit is in flight', () => {
    const { button } = renderTaskInput({ isSubmitting: true });
    expect(button).toBeDisabled();
  });
});
