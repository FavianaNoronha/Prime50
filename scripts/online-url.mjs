/** Turns what someone pasted into .env.online into an address the app can use, or says in plain words what is wrong. */
export function onlineUrl(address = "", password = "") {
  if (!address.trim()) throw new Error("Paste the database address after ONLINE_DATABASE_URL in .env.online.");
  let raw = address.trim();
  if (/\[YOUR-PASSWORD\]/i.test(raw)) {
    if (!password) throw new Error("Put the database password after ONLINE_DATABASE_PASSWORD in .env.online.");
    raw = raw.replace(/\[YOUR-PASSWORD\]/i, () => encodeURIComponent(password));
  }
  let u;
  try { u = new URL(raw); } catch { throw new Error("The database address is not complete. Copy it again, and keep [YOUR-PASSWORD] in it as it is."); }
  if (!/^postgres(ql)?:$/.test(u.protocol)) throw new Error("The address must start with postgresql://. The https:// address of the project is a different thing.");
  if (u.port === "6543") throw new Error("This is the Transaction pooler address. Choose Session pooler, which ends in 5432/postgres.");
  if (/^db\..+\.supabase\.co$/.test(u.hostname)) throw new Error("This is the Direct connection address, which many home networks cannot reach. Choose Session pooler.");
  if (!["localhost", "127.0.0.1"].includes(u.hostname)) u.searchParams.set("sslmode", "require");
  // The free plan shares a small number of connections.
  if (!u.searchParams.has("connection_limit")) u.searchParams.set("connection_limit", "5");
  return u.href;
}

/** People copy a whole line from .env.online into a hosting form, with its name and its quote marks. Only the value is wanted. */
export function pasted(name, value = "") {
  const v = value.trim().replace(new RegExp(`^${name}\\s*=\\s*`), "");
  return /^(["'])[\s\S]*\1$/.test(v) && v.length > 1 ? v.slice(1, -1) : v;
}
