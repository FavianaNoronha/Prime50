"use client";
// What the Android and iPhone apps add to the website. In a browser every function here does nothing or uses the browser's own way.
import { Capacitor, registerPlugin } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import { LocalNotifications } from "@capacitor/local-notifications";
import { DAILY, dailyReminders, type Slot } from "./reminder-times";

// The plugin's own web file needs a browser the moment it loads, which breaks pages made on the server. Only its phone half is used.
interface Voice { speak(o: { text: string; lang: string; rate: number; pitch: number }): Promise<void>; stop(): Promise<void> }
const TextToSpeech = registerPlugin<Voice>("TextToSpeech");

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
  if ((await LocalNotifications.requestPermissions()).display !== "granted") throw new Error("Notifications are switched off for Prime50. Please allow them in your phone's settings.");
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
