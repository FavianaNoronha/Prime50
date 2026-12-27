const plain = (s: string) => s.toLowerCase().replace(/hospitals/g, "hospital").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
/** The same name apart from capitals and punctuation. Never a guess: "KIMS" alone does not say which KIMS. */
export const sameName = (a: string, b: string) => !!plain(a) && plain(a) === plain(b);
