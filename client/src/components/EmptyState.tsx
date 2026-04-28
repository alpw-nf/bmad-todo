interface EmptyStateProps {
  variant: 'full' | 'active-empty';
}

const MESSAGES = {
  full: 'No tasks yet — type one above to get started',
  'active-empty': 'All caught up!',
} as const;

export function EmptyState({ variant }: EmptyStateProps) {
  const padding = variant === 'full' ? 'py-8' : 'py-4';
  return (
    <p
      aria-live="polite"
      className={`empty-state ${padding} text-center text-base text-(--color-text-secondary)`}
    >
      {MESSAGES[variant]}
    </p>
  );
}
