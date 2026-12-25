import type { Metadata } from "next";
import { LiveRefresh } from "@/components/LiveRefresh";
import { EasyBar } from "@/components/MemberShell";
import { ParentSwitcher } from "@/components/ParentSwitcher";
import { Postcard, YaadeinRecorder } from "@/components/Yaadein";
import { Empty, PageHead } from "@/components/bits";
import { engine } from "@/lib/ai/config";
import { db } from "@/lib/db";
import { firstName } from "@/lib/format";
import { withParent } from "@/lib/member";
import { promptFor } from "@/lib/yaadein";

export const metadata: Metadata = { title: "Yaadein" };

export default async function Page() {
  const { user, parents, parent } = await withParent();
  const cards = await db.memoryPostcard.findMany({ where: { parentId: parent.id }, include: { replies: { orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "desc" } });
  const name = firstName(parent.fullName), canTranslate = engine() !== "local";
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-28">
      <LiveRefresh seconds={20} />
      <EasyBar user={user} parent={parent} />
      <PageHead title="Yaadein" sub={`Memories in ${name}'s own voice. A new question arrives every Monday.`}><ParentSwitcher parents={parents.map((p) => ({ id: p.id, name: firstName(p.fullName) }))} current={parent.id} /></PageHead>
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_22rem]">
        {cards.length ? <div className="grid items-start gap-6 md:grid-cols-2">{cards.map((c) => (
          <Postcard key={c.id} name={name} canTranslate={canTranslate} c={{ id: c.id, prompt: c.promptText, language: c.language, audioUrl: c.audioUrl, original: c.transcriptOriginal, english: c.transcriptEn, photoUrl: c.photoUrl, at: c.createdAt.toISOString(), replies: c.replies.map((r) => ({ id: r.id, from: r.fromName, text: r.text, audioUrl: r.audioUrl, at: r.createdAt.toISOString() })) }} />
        ))}</div> : <Empty>No postcards yet. {name} can record one from the 50+ Easy screen, or you can record it together here.</Empty>}
        <section aria-label="Record a memory" className="card p-5 lg:sticky lg:top-32"><h2 className="display mb-4 text-3xl">Record one together</h2><YaadeinRecorder parentId={parent.id} prompt={promptFor()} canTranslate={canTranslate} /></section>
      </div>
    </div>
  );
}
