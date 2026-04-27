import type { ReactNode } from 'react';

interface SectionHeaderProps {
  id: string;
  children: ReactNode;
}

export function SectionHeader({ id, children }: SectionHeaderProps) {
  return (
    <h2
      id={id}
      className="mb-4 text-sm font-semibold uppercase tracking-wide text-(--color-text-secondary)"
    >
      {children}
    </h2>
  );
}
