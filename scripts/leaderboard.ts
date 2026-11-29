// Score every Google Fonts family that supports Bangla, plus local fonts given as arguments.
//
//   npm run leaderboard -- "Nirmala UI=C:/Windows/Fonts/Nirmala.ttc#0" "Kalpurush=..."
//
// Font files are downloaded from github.com/google/fonts into fonts-cache/ (git-ignored); only
// the scores are written to data/leaderboard.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

import data from "../data/conjuncts.json" with { type: "json" };
import { ConjunctChecker, type FontReport } from "../src/core/check.ts";

const CACHE = new URL("../fonts-cache/", import.meta.url);
const OUT = new URL("../data/leaderboard.json", import.meta.url);
const RAW = "https://raw.githubusercontent.com/google/fonts/main";

type Entry = {
  family: string;
  source: string;
  url?: string;
  category?: string;
  license?: string;
  score: number;
  formed: number;
  halfForms: number;
  total: number;
  missing: string[];
  failed: { text: string; reason: string }[];
};

async function text(url: string): Promise<string | undefined> {
  const response = await fetch(url);
  return response.ok ? response.text() : undefined;
}

/** Find the family's folder in google/fonts and pick its regular (or variable) font file. */
async function regularFile(family: string): Promise<{ url: string; license: string } | undefined> {
  const dir = family.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const license of ["ofl", "apache", "ufl"]) {
    const metadata = await text(`${RAW}/${license}/${dir}/METADATA.pb`);
    if (!metadata) continue;
    const fonts = [...metadata.matchAll(/fonts \{([\s\S]*?)\n\}/g)].map((m) => ({
      filename: /filename: "([^"]+)"/.exec(m[1])?.[1] ?? "",
      style: /style: "([^"]+)"/.exec(m[1])?.[1],
      weight: Number(/weight: (\d+)/.exec(m[1])?.[1]),
    }));
    const pick =
      fonts.find((f) => f.style === "normal" && f.filename.includes("[")) ??
      fonts.find((f) => f.style === "normal" && f.weight === 400) ??
      fonts.find((f) => f.style === "normal");
    if (pick) return { url: `${RAW}/${license}/${dir}/${encodeURIComponent(pick.filename)}`, license };
  }
  return undefined;
}

async function download(url: string): Promise<Uint8Array> {
  mkdirSync(CACHE, { recursive: true });
  const file = new URL(decodeURIComponent(url.split("/").slice(-2).join("_")), CACHE);
  if (!existsSync(file)) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status} for ${url}`);
    writeFileSync(file, new Uint8Array(await response.arrayBuffer()));
  }
  return readFileSync(file);
}

function entry(report: FontReport, family: string, extra: Partial<Entry>): Entry {
  return {
    family,
    source: "Google Fonts",
    ...extra,
    score: Number(report.score.toFixed(6)),
    formed: report.formed,
    halfForms: report.halfForms,
    total: report.total,
    missing: report.missing,
    failed: report.results.filter((r) => !r.ok).map((r) => ({ text: r.text, reason: r.reason! })),
  };
}

async function main() {
  const raw = (await text("https://fonts.google.com/metadata/fonts"))!;
  const metadata = JSON.parse(raw.slice(raw.indexOf("{")));
  const families = metadata.familyMetadataList.filter((f: { subsets: string[] }) =>
    f.subsets.includes("bengali"),
  );

  const entries: Entry[] = [];
  for (const meta of families) {
    const file = await regularFile(meta.family);
    if (!file) {
      console.warn(`skip ${meta.family}: no font file in google/fonts`);
      continue;
    }
    const report = new ConjunctChecker(await download(file.url)).report(data.conjuncts);
    entries.push(
      entry(report, meta.family, {
        url: `https://fonts.google.com/specimen/${meta.family.replaceAll(" ", "+")}`,
        category: meta.category,
        license: file.license.toUpperCase(),
      }),
    );
    console.log(`${meta.family}: ${report.formed}/${report.total}`);
  }

  for (const arg of process.argv.slice(2)) {
    const [family, location] = arg.split("=");
    const [path, index = "0"] = location.split("#");
    const report = new ConjunctChecker(readFileSync(path), Number(index)).report(data.conjuncts);
    entries.push(entry(report, family, { source: "Installed font (scored locally)" }));
    console.log(`${family}: ${report.formed}/${report.total}`);
  }

  entries.sort((a, b) => b.formed - a.formed || b.score - a.score || a.family.localeCompare(b.family));
  const payload = { generated: new Date().toISOString().slice(0, 10), conjuncts: data.conjuncts.length, entries };
  writeFileSync(OUT, JSON.stringify(payload, null, 1) + "\n");
  console.log(`wrote ${entries.length} fonts to data/leaderboard.json`);
}

await main();
