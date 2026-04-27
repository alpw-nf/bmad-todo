import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';

import { SectionHeader } from './SectionHeader';

describe('SectionHeader', () => {
  it('renders an h2 element', () => {
    render(<SectionHeader id="x">Active</SectionHeader>);
    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading.textContent).toBe('Active');
  });

  it('applies the id attribute so a parent <section> can reference it via aria-labelledby', () => {
    render(<SectionHeader id="active-heading">Active</SectionHeader>);
    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading.getAttribute('id')).toBe('active-heading');
  });

  it('applies the typography and color tokens required by the UX spec', () => {
    render(<SectionHeader id="x">Active</SectionHeader>);
    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading.className).toMatch(/text-sm/);
    expect(heading.className).toMatch(/font-semibold/);
    expect(heading.className).toMatch(/uppercase/);
    expect(heading.className).toMatch(/tracking-wide/);
    expect(heading.className).toMatch(/text-\(--color-text-secondary\)/);
  });

  it('accepts arbitrary children', () => {
    render(
      <SectionHeader id="x">
        <span>Done</span>
      </SectionHeader>,
    );
    const inner = screen.getByText('Done');
    expect(inner).toBeInTheDocument();
    expect(inner.parentElement?.tagName).toBe('H2');
  });
});
