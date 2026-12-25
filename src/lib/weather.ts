import "server-only";
import type { City } from "@prisma/client";

// Open-Meteo needs no key and is sent the city's coordinates only, never anything about a member.
// Its free tier is for non-commercial use: take a paid plan, or change this file, before launch.
const AT: Record<City, [number, number]> = {
  NORTH_GOA_PANJIM_PORVORIM: [15.51, 73.83], NORTH_GOA_MAPUSA: [15.59, 73.81], SOUTH_GOA_MARGAO: [15.27, 73.96],
  MNG_CENTRAL: [12.87, 74.84], MNG_BC_ROAD: [12.88, 75.03], UDUPI: [13.34, 74.75],
  HYD_GACHIBOWLI: [17.44, 78.35], HYD_KONDAPUR: [17.46, 78.36], HYD_SECUNDERABAD: [17.44, 78.5],
};
const sky = (c: number) => (c === 0 ? "clear skies" : c <= 2 ? "a little cloud" : c === 3 ? "cloudy" : c <= 48 ? "misty" : c <= 57 ? "a light drizzle" : c <= 67 || (c >= 80 && c <= 82) ? "rain, so carry an umbrella" : c >= 95 ? "thunderstorms, so best to stay in" : "mixed weather");

const cache = new Map<City, { until: number; text: string | null }>();

/** One spoken sentence, or null when the weather cannot be read. It is never guessed. */
export async function weatherLine(city: City): Promise<string | null> {
  if (process.env.WEATHER === "off") return null;
  const hit = cache.get(city);
  if (hit && hit.until > Date.now()) return hit.text;
  let text: string | null = null;
  try {
    const [lat, lon] = AT[city];
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&daily=temperature_2m_max&timezone=Asia%2FKolkata&forecast_days=1`, { signal: AbortSignal.timeout(1500), cache: "no-store" });
    if (res.ok) {
      const d = (await res.json()) as { current: { temperature_2m: number; weather_code: number }; daily: { temperature_2m_max: number[] } };
      text = `${Math.round(d.current.temperature_2m)} degrees now, with a high of ${Math.round(d.daily.temperature_2m_max[0])} today, and ${sky(d.current.weather_code)}.`;
    }
  } catch { /* the bulletin simply leaves the weather out */ }
  cache.set(city, { until: Date.now() + (text ? 30 : 5) * 60_000, text });
  return text;
}
