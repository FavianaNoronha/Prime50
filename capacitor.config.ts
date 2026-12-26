import type { CapacitorConfig } from "@capacitor/cli";

// The phone apps show the live site, so the website and both apps are always the same version.
// Capacitor's own documents describe server.url as meant for testing. It works in released apps, but it is
// why the apps must do more than the website: see "Phone apps" in README.md.
const url = process.env.PRIME50_APP_URL;

const config: CapacitorConfig = {
  // The permanent name of the app in both stores. It can never change after the first upload.
  appId: "in.prime50.app",
  appName: process.env.NEXT_PUBLIC_BRAND_NAME || "Prime50",
  webDir: "mobile/www",
  server: { errorPath: "offline.html", ...(url && { url, cleartext: url.startsWith("http://"), allowNavigation: ["checkout.stripe.com"] }) },
  plugins: { LocalNotifications: { iconColor: "#0F6A5E" } },
};
export default config;
