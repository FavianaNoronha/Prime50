"use client";
import { useEffect, useState } from "react";
import { inApp } from "@/lib/native";

/** Google does not allow its sign-in page inside an app's own window, so the phone apps leave this out. */
export function GoogleButton({ query = "", children = "Continue with Google" }: { query?: string; children?: string }) {
  const [hide, setHide] = useState(false);
  useEffect(() => setHide(inApp()), []);
  if (hide) return null;
  return (
    <a href={`/api/auth/google${query}`} className="btn btn-quiet w-full">
      <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z" /><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9.1h12.4c-.5 2.9-2.1 5.3-4.6 7l7.6 5.9c4.4-4.1 6.7-10.1 6.7-17.4z" /><path fill="#FBBC05" d="M10.5 28.6A14.5 14.5 0 0 1 9.7 24c0-1.6.3-3.1.8-4.6l-7.9-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.2z" /><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.4-6l-7.6-5.9c-2.1 1.4-4.8 2.3-7.8 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z" /></svg>
      {children}
    </a>
  );
}
