import { ApiError } from '../api/http';

/**
 * Renders an API failure. The machine-readable code stays in the DOM as
 * `data-error-code` for tests and debugging, but is never shown to the user: the
 * code is an internal contract, the message is the copy.
 */
export function ErrorNotice({ error, message }: { error: unknown; message?: string }) {
  if (!error) return null;

  if (error instanceof ApiError) {
    return (
      <div
        className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        data-error-code={error.code}
      >
        <p className="font-semibold">{message ?? error.message}</p>
      </div>
    );
  }

  const fallback = error instanceof Error ? error.message : 'Something went wrong';
  return (
    <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
      {message ?? fallback}
    </div>
  );
}
