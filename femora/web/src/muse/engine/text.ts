/** Lowercase, straighten quotes and collapse whitespace so rules see one canonical form. */
export const norm = (s: string) => s.toLowerCase().replace(/[’‘`]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
export const words = (s: string) => norm(s).split(/[^a-z0-9']+/).filter(Boolean);
export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Whole-phrase match (word boundaries at both ends). */
export const hasPhrase = (text: string, phrase: string) => new RegExp(`(^|[^a-z0-9])${escapeRe(phrase)}($|[^a-z0-9])`).test(text);
export const hash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
