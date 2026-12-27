import type { BookingStatus } from "@prisma/client";
import type { ReactNode } from "react";
import { STATUS_LABEL } from "@/lib/catalog";
import { initials } from "@/lib/format";

/** The photo our desk has approved, or a monogram until there is one. */
export function Avatar({ name, big, photo }: { name: string; big?: boolean; photo?: string | null }) {
  // eslint-disable-next-line @next/next/no-img-element -- private files are served by our own route, after an access check
  if (photo) return <img src={photo} alt={`Photo of ${name}`} className={`shrink-0 rounded-full bg-sage object-cover ${big ? "size-20" : "size-11"}`} />;
  return <span aria-hidden className={`display inline-flex shrink-0 items-center justify-center rounded-full bg-marigold text-ink ${big ? "size-20 text-4xl" : "size-11 text-xl"}`}>{initials(name)}</span>;
}

export function StatusTag({ status }: { status: BookingStatus }) {
  const tone = status === "CANCELLED" ? "" : status === "PENDING" ? "tag-clay" : "tag-teal";
  return <span className={`tag ${tone}`}>{status === "PENDING" ? "Choosing a companion" : STATUS_LABEL[status]}</span>;
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="page-head mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="display text-4xl sm:text-6xl">{title}</h1>{sub && <p className="mt-2 max-w-prose text-muted">{sub}</p>}</div>
      {children}
    </div>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <div className="rounded-[14px] border border-dashed border-[#8a9a93] p-6 text-ink-2">{children}</div>;
export const ErrorNote = ({ children }: { children: ReactNode }) => (children ? <p role="alert" className="rounded-lg bg-sos-soft p-3 text-sm font-semibold text-sos">{children}</p> : null);
