import { CITY_KEYS, REGIONS, citiesIn, type Region } from "./catalog";

export const readRegion = (v?: string): Region | null => (v && v in REGIONS ? (v as Region) : null);
export const regionCities = (r: Region | null) => (r ? citiesIn(r) : [...CITY_KEYS]);
