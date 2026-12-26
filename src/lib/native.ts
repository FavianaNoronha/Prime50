"use client";
// What the Android and iPhone apps add to the website. In a browser every function here does nothing or uses the browser's own way.
import { BRAND } from "@/lib/catalog";
import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import { LocalNotifications } from "@capacitor/local-notifications";
import { DAILY, dailyReminders, type Slot } from "./reminder-times";

// The plugin's own web file needs a browser the moment it loads, which breaks pages made on the server. Only its phone half is used.
interface Voice { speak(o: { text: string; lang: string; rate: number; pitch: number }): Promise<void>; stop(): Promise<void>; isLanguageSupported(o: { lang: string }): Promise<{ supported: boolean }> }
const TextToSpeech = registerPlugin<Voice>("TextToSpeech");

interface Ear {
  available(): Promise<{ available: boolean }>;
  requestPermissions(): Promise<{ speechRecognition: string }>;
  start(o: { language: string; maxResults: number; partialResults: boolean; popup: boolean }): Promise<unknown>;
  stop(): Promise<void>;
  addListener(event: "partialResults", fn: (d: { matches: string[] }) => void): Promise<PluginListenerHandle>;
  addListener(event: "listeningState", fn: (d: { status: "started" | "stopped" }) => void): Promise<PluginListenerHandle>;
}
const SpeechRecognition = registerPlugin<Ear>("SpeechRecognition");

export const canListenInApp = () => SpeechRecognition.available().then((r) => r.available, () => false);
/**
 * Listens with the phone's own speech service, because the app window has none it can rely on. Returns a way to stop.
 * An iPhone never says that someone has finished speaking, and Android says nothing after an error, so a pause ends it here.
 */
export async function listenInApp(lang: string, heard: (text: string) => void, done: (text: string) => void) {
  if ((await SpeechRecognition.requestPermissions()).speechRecognition !== "granted") throw new Error("not-allowed");
  let text = "", over = false, stopped = false, timer: ReturnType<typeof setTimeout>;
  const handles: PluginListenerHandle[] = [];
  const finish = () => {
    if (over) return;
    over = true;
    void SpeechRecognition.stop().catch(() => {}); // on Android this never answers, so nothing waits for it
    handles.forEach((h) => void h.remove());
    done(text);
  };
  const within = (ms: number) => { clearTimeout(timer); timer = setTimeout(finish, ms); };
  handles.push(await SpeechRecognition.addListener("partialResults", ({ matches }) => { if (over || !matches?.[0]) return; text = matches[0]; heard(text); within(stopped ? 500 : 2200); }));
  handles.push(await SpeechRecognition.addListener("listeningState", ({ status }) => { if (status === "stopped") { stopped = true; within(900); } }));
  within(10_000);
  try { await SpeechRecognition.start({ language: lang, maxResults: 1, partialResults: true, popup: false }); } catch (e) { clearTimeout(timer!); over = true; handles.forEach((h) => void h.remove()); throw e; }
  return () => { void SpeechRecognition.stop().catch(() => {}); within(900); };
}
export const canSpeakInApp = (lang: string) => TextToSpeech.isLanguageSupported({ lang }).then((r) => r.supported, () => true);

export const inApp = () => Capacitor.isNativePlatform();
export const openOutside = (url: string) => Browser.open({ url });

/** Android's app window cannot read aloud by itself, so the phone's own voice does it. */
export async function speakInApp(text: string, lang: string, rate: number, pitch: number, then?: () => void) {
  try { await TextToSpeech.stop(); await TextToSpeech.speak({ text, lang, rate, pitch }); } catch { /* no voice on this phone */ }
  then?.();
}
export const hushInApp = () => void TextToSpeech.stop().catch(() => {});

const KEY = "p50_med_reminders";
export const remindersOn = () => localStorage.getItem(KEY) !== null;

/** Daily reminders made by the phone itself, so they ring without internet. They never name a medicine, because lock screens are public. */
export async function setReminders(slots: Slot[]) {
  if ((await LocalNotifications.requestPermissions()).display !== "granted") throw new Error(`Notifications are switched off for ${BRAND}. Please allow them in your phone's settings.`);
  await LocalNotifications.cancel({ notifications: Object.values(DAILY).map(({ id }) => ({ id })) });
  const notifications = dailyReminders(slots);
  if (notifications.length) await LocalNotifications.schedule({ notifications });
  localStorage.setItem(KEY, slots.join());
}
export async function stopReminders() {
  await LocalNotifications.cancel({ notifications: Object.values(DAILY).map(({ id }) => ({ id })) });
  localStorage.removeItem(KEY);
}
/** Called whenever the list is shown, so a changed prescription changes the reminders too. */
export const refreshReminders = async (slots: Slot[]) => { if (remindersOn() && localStorage.getItem(KEY) !== slots.join()) await setReminders(slots); };
