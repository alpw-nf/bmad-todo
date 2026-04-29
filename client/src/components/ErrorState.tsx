interface FetchErrorStateProps {
  variant: 'fetch';
  onRetry: () => void;
  disabled?: boolean;
}

interface ActionErrorStateProps {
  variant: 'action';
  message: string;
}

type ErrorStateProps = FetchErrorStateProps | ActionErrorStateProps;

export function ErrorState(props: ErrorStateProps) {
  if (props.variant === 'fetch') {
    return (
      <div role="alert" className="error-state py-8 text-center">
        <p className="text-base text-(--color-text-secondary)">
          Couldn't load your tasks — please try again
        </p>
        <button
          type="button"
          onClick={props.onRetry}
          disabled={props.disabled ?? false}
          className="mt-4 min-h-[44px] rounded-xl bg-(--color-primary) px-4 text-base font-medium text-white hover:bg-(--color-primary-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) disabled:opacity-60"
        >
          Retry
        </button>
      </div>
    );
  }
  return (
    <p role="alert" className="error-state py-2 text-center text-sm text-(--color-error-text)">
      {props.message}
    </p>
  );
}
