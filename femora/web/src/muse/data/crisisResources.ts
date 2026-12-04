// Emergency and crisis numbers by place. Only well-established national services are listed; everywhere else,
// Muse points to the local emergency number and findahelpline.com (which lists verified lines for each country).
export interface Resources { place: string; emergency: string; crisis?: string; abuse?: string }

const US: Resources = { place: "the US", emergency: "911", crisis: "call or text **988** (988 Suicide & Crisis Lifeline)", abuse: "the National Domestic Violence Hotline, **1-800-799-7233**" };
const CA: Resources = { place: "Canada", emergency: "911", crisis: "call or text **988** (Suicide Crisis Helpline)" };
const UK: Resources = { place: "the UK", emergency: "999", crisis: "call Samaritans free on **116 123**, any time", abuse: "the National Domestic Abuse Helpline, **0808 2000 247**" };
const IE: Resources = { place: "Ireland", emergency: "112 or 999", crisis: "call Samaritans free on **116 123**, any time" };
const AU: Resources = { place: "Australia", emergency: "000", crisis: "call Lifeline on **13 11 14**" };
const IN: Resources = { place: "India", emergency: "112", crisis: "call Tele-MANAS on **14416**" };
const EU: Resources = { place: "Europe", emergency: "112" };
const NA: Resources = { place: "North America", emergency: "911", crisis: "call or text **988** (US and Canada)" };

const COUNTRIES: [RegExp, Resources][] = [
  [/^(the )?(us|usa|u\.s\.?a?\.?|united states|america|states|tennessee|nashville|texas|california|new york|florida|chicago)\b/, US],
  [/^(canada|canadian|toronto|vancouver|montreal)\b/, CA],
  [/^(the )?(uk|u\.k\.|united kingdom|britain|british|england|scotland|wales|northern ireland|london)\b/, UK],
  [/^(ireland|irish|dublin)\b/, IE],
  [/^(australia|australian|sydney|melbourne)\b/, AU],
  [/^(india|delhi|mumbai|bangalore|bengaluru|chennai)\b/, IN],
  [/^(germany|france|spain|italy|netherlands|poland|portugal|sweden|belgium|austria|denmark|finland|greece|czechia|romania|hungary|europe|eu)\b/, EU],
];

/** Finds a country only where the user says where they are ("I'm in the UK", "I live in Canada"). */
export const countryFrom = (text: string): string | undefined => {
  const t = text.toLowerCase();
  const m = t.match(/\b(?:i'?m in|i am in|i live in|living in|based in|i'?m from|i am from|we're in|here in|in)\s+(.{2,30})/g) ?? [];
  const candidates = [...m.map((x) => x.replace(/^.*?\b(?:in|from)\s+/, "")), t.replace(/[.!?]+$/, "")];
  for (const c of candidates) { const hit = COUNTRIES.find(([re]) => re.test(c.trim())); if (hit) return hit[1].place; }
  return undefined;
};

/** place: a country/place name from countryFrom, or an app region such as "North America" or "Europe". */
export function resourcesFor(place?: string): Resources | null {
  if (!place) return null;
  for (const r of [US, CA, UK, IE, AU, IN, EU]) if (r.place === place) return r;
  if (place === "North America") return NA;
  if (place === "Europe") return EU;
  return null;
}
