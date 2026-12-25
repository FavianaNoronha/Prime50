// How reviews are scored. Pure, so it can be unit tested and shared with the browser.
export const AXES = [
  ["punctuality", "Punctuality"], ["empathy", "Empathy and patience"], ["navigation", "Hospital and errand navigation"],
  ["reportClarity", "Report clarity"], ["communication", "Communication"],
] as const;
export type Axis = (typeof AXES)[number][0];

export const STAMPS = [
  { id: "WARM", label: "Warm & Wonderful", stars: 5 },
  { id: "GOOD", label: "Good & Helpful", stars: 4 },
  { id: "NOT_COMFORTABLE", label: "Not Comfortable", stars: 2 },
] as const;
export type Sentiment = (typeof STAMPS)[number]["id"];
export const stampLabel = (id: string | null) => STAMPS.find((s) => s.id === id)?.label ?? null;

const round1 = (n: number) => Math.round(n * 10) / 10;
export const overallFromAxes = (a: Record<Axis, number>) => round1(AXES.reduce((n, [k]) => n + a[k], 0) / AXES.length);
export const needsFollowUp = (overall: number, sentiment?: string | null) => overall <= 3 || sentiment === "NOT_COMFORTABLE";
/** A companion's public rating. Empty until someone has reviewed them. */
export const meanRating = (scores: number[]) => (scores.length ? round1(scores.reduce((a, b) => a + b, 0) / scores.length) : 0);
export const ratingText = (c: { rating: number; reviewCount: number }) =>
  c.reviewCount ? `${c.rating.toFixed(1)} / 5 from ${c.reviewCount} ${c.reviewCount === 1 ? "review" : "reviews"}` : "No reviews yet";
