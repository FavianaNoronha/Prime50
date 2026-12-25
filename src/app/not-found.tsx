import Link from "next/link";

export default function NotFound() {
  return <div className="mx-auto max-w-lg space-y-4 px-4 py-16"><h1 className="display text-4xl">We could not find that page</h1><p>It may have moved, or it may belong to another account.</p><Link href="/" className="btn btn-primary">Go home</Link></div>;
}
