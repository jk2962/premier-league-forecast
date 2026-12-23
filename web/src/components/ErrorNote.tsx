// A plain inline error. No red: that would read as a club color.
export function ErrorNote({ message }: { message: string }) {
  return (
    <p role="alert" className="max-w-prose border-l-2 border-ink bg-surface px-4 py-3 text-sm">
      {message}
    </p>
  );
}
