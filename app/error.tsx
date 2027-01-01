"use client";
export default function Failure({ reset }: { reset: () => void }) {
  return (
    <main className="fallback">
      <h1>Compass couldn’t open this view.</h1>
      <button onClick={reset}>Try again</button>
      <a href="/demo">Return to the demo</a>
    </main>
  );
}
