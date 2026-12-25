import type { ReactNode } from "react";
import { MemberShell } from "@/components/MemberShell";
import { memberContext } from "@/lib/member";

export default async function Layout({ children }: { children: ReactNode }) {
  const { user, parent } = await memberContext();
  return <MemberShell user={user} parent={parent}>{children}</MemberShell>;
}
