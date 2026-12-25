"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <div className="mx-auto max-w-lg space-y-4 px-4 py-16"><h1 className="display text-4xl">This page did not load</h1><p>Please try again. In an emergency, call <a className="link" href="tel:112">112</a>.</p><button type="button" className="btn btn-primary" onClick={reset}>Try again</button></div>;
}
