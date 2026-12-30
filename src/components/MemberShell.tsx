import type { ParentProfile, User } from "@prisma/client";
import type { ReactNode } from "react";
import { firstName } from "@/lib/format";
import { switchesFor } from "@/lib/switches";
import { isMember } from "@/lib/view";
import { AgentWidget } from "./AgentWidget";

/** Shared frame for member and family pages. The assistant is there only while it is switched on. */
export async function MemberShell({ user, parent, children }: { user: User; parent: ParentProfile | null; children: ReactNode }) {
  const on = await switchesFor(parent?.city);
  return (
    <>
      {children}
      {parent && on.assistant && <AgentWidget parentId={parent.id} parentName={firstName(parent.fullName)} isMember={isMember(user, parent)} measure={parent.voiceWellnessOptIn && on.voice_wellness} />}
    </>
  );
}
