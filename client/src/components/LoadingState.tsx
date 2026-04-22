export function LoadingState() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading tasks"
      className="flex justify-center py-12"
    >
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-(--color-border) border-t-(--color-primary)" />
    </div>
  );
}
