import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CareChat } from "@/components/CareChat";
import { PageHead } from "@/components/bits";
import { requirePage } from "@/lib/auth";
import { openChat } from "@/lib/care-chat";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Care chat" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("ADMIN");
  const p = await db.parentProfile.findUnique({ where: { id: (await params).id }, include: { payer: true, careManager: true } });
  if (!p) notFound();
  const items = await openChat(p.id, true);
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/admin/care" className="link">All families</Link>
      <PageHead title={p.fullName} sub={`Family: ${p.payer.name}, ${p.payer.phone ?? p.payer.email}. Care manager: ${p.careManager?.name ?? "nobody chosen"}.`} />
      <section className="card p-5"><CareChat parentId={p.id} items={items} team canWrite /><p className="mt-3 text-sm text-muted">The family sees your name, {user.name}. Do not give medical advice here.</p></section>
    </div>
  );
}
