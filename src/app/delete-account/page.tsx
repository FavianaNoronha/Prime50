import { BRAND } from "@/lib/catalog";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Delete my account" };

/** Open to everyone: Google Play asks for a page that explains this without the app. */
export default async function Page({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const done = (await searchParams).done === "1";
  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-10">
      <h1 className="display text-4xl sm:text-5xl">{done ? "Your account is deleted" : `Delete my ${BRAND} account`}</h1>
      {done ? <p role="status">Your details and records have been removed. Thank you for the time you spent with us.</p> : <ol className="list-decimal space-y-2 pl-5"><li><Link className="link" href="/login">Sign in</Link> on this website or in the app.</li><li>Open <Link className="link" href="/account">My account</Link>.</li><li>Under &ldquo;Delete my account&rdquo;, enter your password and confirm.</li></ol>}
      <section><h2 className="mb-1 font-semibold">What is deleted at once</h2><p>Your name, email and phone, and for each member you added: health records, medicines, documents, photos, voice notes, reports, messages and location.</p></section>
      <section><h2 className="mb-1 font-semibold">What is kept</h2><p>Records of payments and visits stay for our accounts, without the name, address or any health details. Copies in our backups are overwritten in time.</p></section>
      {!done && <p>Cannot sign in? <Link className="link" href="/contact">Write to us</Link> and choose &ldquo;My account or data&rdquo;.</p>}
    </div>
  );
}
