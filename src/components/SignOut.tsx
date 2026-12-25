"use client";
export const SignOut = () => <button type="button" className="btn btn-quiet" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); location.assign("/"); }}>Sign out</button>;
