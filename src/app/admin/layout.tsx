import type { ReactNode } from "react";
import { requirePage } from "@/lib/auth";

export default async function Layout({ children }: { children: ReactNode }) {
  await requirePage("ADMIN", "HOSPITAL_DESK", "HR_ADMIN");
  return <div className="mx-auto max-w-6xl px-4 py-8">{children}</div>;
}
