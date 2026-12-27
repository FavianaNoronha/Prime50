import type { ParentProfile, User } from "@prisma/client";
import Link from "next/link";
import type { ReactNode } from "react";
import { firstName } from "@/lib/format";
import { AgentWidget } from "./AgentWidget";
import { SosButton } from "./Sos";

/** Shared frame for member pages: the helper, and in Easy Mode a way home plus SOS on every page. */
export function MemberShell({ user, parent, children }: { user: User; parent: ParentProfile | null; children: ReactNode }) {
  return (
    <>
      {children}
      {parent && <AgentWidget parentId={parent.id} parentName={firstName(parent.fullName)} isMember={user.role === "PARENT" || parent.relation === "Self"} measure={parent.voiceWellnessOptIn} />}
    </>
  );
}

export function EasyBar({ user, parent }: { user: User; parent: ParentProfile | null }) {
  return (
    <div className="only-senior mb-5 grid grid-cols-2 gap-3">
      <Link href={user.role === "PARENT" ? "/parent" : "/dashboard"} className="btn btn-quiet">Home</Link>
      {parent && <SosButton parentId={parent.id} contactName={parent.emergencyContactName} contactPhone={parent.emergencyContactPhone} own={user.role === "PARENT" || parent.relation === "Self"} className="btn btn-sos" />}
    </div>
  );
}
