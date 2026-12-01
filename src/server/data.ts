// Javni viri podatkov brez ključev: World Bank (WDI) in IMF DataMapper (WEO).
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { paths } from "./config";

const DAY = 86_400_000;

async function cachedJson<T>(key: string, url: string, maxAgeMs = 7 * DAY): Promise<T> {
  const file = path.join(paths.cache, key.replace(/[^a-z0-9_.-]/gi, "_") + ".json");
  if (existsSync(file) && Date.now() - statSync(file).mtimeMs < maxAgeMs) return JSON.parse(readFileSync(file, "utf8"));
  const res = await fetch(url, { headers: { "user-agent": "infobot/1.0" }, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  const json = (await res.json()) as T;
  writeFileSync(file, JSON.stringify(json));
  return json;
}

type Country = { iso3: string; iso2: string; name: string; region: string; income: string };

/** Samo prave države (brez agregatov kot »Euro area«). */
export async function countries(): Promise<Map<string, Country>> {
  type Raw = [unknown, { id: string; iso2Code: string; name: string; region: { id: string; value: string }; incomeLevel: { value: string } }[]];
  const raw = await cachedJson<Raw>("wb-countries", "https://api.worldbank.org/v2/country?format=json&per_page=400", 30 * DAY);
  const map = new Map<string, Country>();
  for (const c of raw[1]) {
    if (c.region.id === "NA") continue;
    const country = { iso3: c.id, iso2: c.iso2Code.toLowerCase(), name: c.name, region: c.region.value.trim(), income: c.incomeLevel.value };
    map.set(c.id, country);
    map.set(c.iso2Code.toUpperCase(), country);
  }
  return map;
}

function matchScore(text: string, query: string) {
  const t = text.toLowerCase();
  const words = query.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  let score = 0;
  for (const w of words) if (t.includes(w)) score += 1;
  return words.length ? score / words.length : 0;
}

export async function wbSearch(query: string) {
  type Raw = [unknown, { id: string; name: string; sourceNote: string }[]];
  const raw = await cachedJson<Raw>("wb-indicators", "https://api.worldbank.org/v2/source/2/indicator?format=json&per_page=3000", 30 * DAY);
  return raw[1]
    .map((i) => ({ id: i.id, name: i.name, s: matchScore(i.name, query) * 2 + matchScore(i.sourceNote ?? "", query) * 0.5 }))
    .filter((i) => i.s > 0.4)
    .sort((a, b) => b.s - a.s)
    .slice(0, 25)
    .map(({ id, name }) => ({ id, name }));
}

type Point = { year: number; value: number };

async function resolveCountries(codes: string[] | undefined) {
  const all = await countries();
  if (!codes?.length) return { all, wanted: null as Set<string> | null };
  const wanted = new Set<string>();
  for (const c of codes) {
    const hit = all.get(c.toUpperCase());
    if (hit) wanted.add(hit.iso3);
  }
  return { all, wanted };
}

/**
 * Vrne zadnjo vrednost na državo (lestvica) in po želji časovne vrste.
 * Agregati so izločeni, zato je lestvica med pravimi državami.
 */
export async function wbData(args: { indicator: string; countries?: string[]; from?: number; to?: number; top?: number }) {
  const to = args.to ?? new Date().getFullYear();
  const from = args.from ?? to - 15;
  type Raw = [{ total: number; lastupdated?: string }, { indicator: { value: string }; countryiso3code: string; date: string; value: number | null }[] | null];
  const raw = await cachedJson<Raw>(
    `wb-${args.indicator}-${from}-${to}`,
    `https://api.worldbank.org/v2/country/all/indicator/${encodeURIComponent(args.indicator)}?format=json&per_page=20000&date=${from}:${to}`,
    3 * DAY,
  );
  if (!raw[1]?.length) throw new Error(`Ni podatkov za ${args.indicator} v letih ${from}–${to}.`);
  const { all, wanted } = await resolveCountries(args.countries);
  const series = new Map<string, Point[]>();
  for (const r of raw[1]) {
    if (r.value == null || !all.has(r.countryiso3code)) continue;
    if (wanted && !wanted.has(r.countryiso3code)) continue;
    const arr = series.get(r.countryiso3code) ?? [];
    arr.push({ year: Number(r.date), value: r.value });
    series.set(r.countryiso3code, arr);
  }
  return shape({
    indicator: args.indicator,
    name: raw[1][0].indicator.value,
    source: { name: "World Bank, World Development Indicators", url: `https://data.worldbank.org/indicator/${args.indicator}` },
    lastUpdated: raw[0].lastupdated,
    series,
    all,
    top: args.top ?? 15,
    withSeries: !!wanted,
  });
}

export async function imfSearch(query: string) {
  type Raw = { indicators: Record<string, { label: string; description: string; unit: string; source: string }> };
  const raw = await cachedJson<Raw>("imf-indicators", "https://www.imf.org/external/datamapper/api/v1/indicators", 30 * DAY);
  return Object.entries(raw.indicators)
    .map(([id, i]) => ({ id, name: i?.label ?? "", unit: i?.unit, source: i?.source, s: matchScore(i?.label ?? "", query) * 2 + matchScore(i?.description ?? "", query) * 0.5 }))
    .filter((i) => i.s > 0.4)
    .sort((a, b) => b.s - a.s)
    .slice(0, 25)
    .map(({ id, name, unit, source }) => ({ id, name, unit, source }));
}

/** IMF WEO: vključuje tudi napovedi za prihodnja leta (označeno kot forecast). */
export async function imfData(args: { indicator: string; countries?: string[]; from?: number; to?: number; top?: number }) {
  type Raw = { values?: Record<string, Record<string, Record<string, number>>> };
  const raw = await cachedJson<Raw>(`imf-${args.indicator}`, `https://www.imf.org/external/datamapper/api/v1/${encodeURIComponent(args.indicator)}`, 3 * DAY);
  const data = raw.values?.[args.indicator];
  if (!data) throw new Error(`IMF nima indikatorja ${args.indicator}.`);
  const meta = (await cachedJson<{ indicators: Record<string, { label: string; unit: string; source: string }> }>(
    "imf-indicators",
    "https://www.imf.org/external/datamapper/api/v1/indicators",
    30 * DAY,
  )).indicators[args.indicator];
  const thisYear = new Date().getFullYear();
  const to = args.to ?? thisYear;
  const from = args.from ?? to - 15;
  const { all, wanted } = await resolveCountries(args.countries);
  const series = new Map<string, Point[]>();
  for (const [iso3, years] of Object.entries(data)) {
    if (!all.has(iso3) || (wanted && !wanted.has(iso3))) continue;
    const pts = Object.entries(years)
      .map(([y, v]) => ({ year: Number(y), value: v }))
      .filter((p) => p.year >= from && p.year <= to && typeof p.value === "number");
    if (pts.length) series.set(iso3, pts);
  }
  const out = shape({
    indicator: args.indicator,
    name: `${meta?.label ?? args.indicator}${meta?.unit ? ` (${meta.unit})` : ""}`,
    source: { name: `IMF, ${meta?.source ?? "World Economic Outlook"}`, url: `https://www.imf.org/external/datamapper/${args.indicator}` },
    series,
    all,
    top: args.top ?? 15,
    withSeries: !!wanted,
  });
  return { ...out, note: `Values for years after ${thisYear - 1} are IMF forecasts — say "projected" in narration.` };
}

function shape(o: {
  indicator: string;
  name: string;
  source: { name: string; url: string };
  lastUpdated?: string;
  series: Map<string, Point[]>;
  all: Map<string, Country>;
  top: number;
  withSeries: boolean;
}) {
  const latest = [...o.series.entries()]
    .map(([iso3, pts]) => {
      const p = pts.reduce((a, b) => (b.year > a.year ? b : a));
      const c = o.all.get(iso3)!;
      return { country: c.name, flag: c.iso2, region: c.region, year: p.year, value: round(p.value) };
    })
    .sort((a, b) => b.value - a.value);
  const result: Record<string, unknown> = {
    indicator: o.indicator,
    name: o.name,
    source: o.source,
    lastUpdated: o.lastUpdated,
    countriesWithData: latest.length,
  };
  if (o.withSeries) {
    result.latest = latest;
    result.series = Object.fromEntries(
      [...o.series.entries()].map(([iso3, pts]) => [o.all.get(iso3)!.name, pts.sort((a, b) => a.year - b.year).map((p) => ({ year: p.year, value: round(p.value) }))]),
    );
  } else {
    result.highest = latest.slice(0, o.top);
    result.lowest = latest.slice(-Math.min(o.top, 10)).reverse();
    result.hint = "Pass `countries` (ISO2/ISO3 codes) to get full yearly series for specific countries.";
  }
  return result;
}

const round = (v: number) => (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 100) / 100);
