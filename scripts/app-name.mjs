// Gives the phone apps the same name as the website: NEXT_PUBLIC_BRAND_NAME. Runs as part of `npm run app:sync`.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
const STRINGS = "android/app/src/main/res/values/strings.xml";
const name = process.env.NEXT_PUBLIC_BRAND_NAME || "Prime50";
if (/[<>&"'\\]/.test(name)) throw new Error("Please use a name without < > & quotes or backslashes for the phone apps.");
const old = readFileSync(STRINGS, "utf8").match(/<string name="app_name">([^<]+)</)[1];
if (old !== name) {
  for (const f of [STRINGS, "ios/App/App/Info.plist", "mobile/www/index.html", "mobile/www/offline.html"]) writeFileSync(f, readFileSync(f, "utf8").replaceAll(old, name));
  console.log(`The phone apps are now called ${name}. The app id in capacitor.config.ts stays as it is.`);
}
