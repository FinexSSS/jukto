import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import data from "../data/conjuncts.json" with { type: "json" };
import { BASIC_CHARACTERS, ConjunctChecker, consonants } from "../src/core/check.ts";

const font = (name: string) => new ConjunctChecker(readFileSync(new URL(`fonts/${name}`, import.meta.url)));

describe("conjunct data", () => {
  it("is sorted by share and covers almost all occurrences", () => {
    const shares = data.conjuncts.map((c) => c.share);
    expect(shares).toEqual([...shares].sort((a, b) => b - a));
    expect(data.coverage).toBeGreaterThan(0.999);
    expect(data.conjuncts[0].text).toBe("প্র");
  });

  it("only contains consonant clusters", () => {
    for (const { text } of data.conjuncts) expect(consonants(text).length).toBeGreaterThanOrEqual(2);
  });
});

describe("helpers", () => {
  it("splits a cluster into consonants", () => {
    expect(consonants("ন্ত্র")).toEqual(["ন", "ত", "র"]);
  });

  it("lists assigned Bangla characters only", () => {
    expect(BASIC_CHARACTERS).toContain("ক");
    expect(BASIC_CHARACTERS).toContain("৳");
    expect(BASIC_CHARACTERS).toContain("।");
    expect(BASIC_CHARACTERS).not.toContain("঩"); // unassigned code point
    expect(BASIC_CHARACTERS).toHaveLength(77);
  });
});

describe("ConjunctChecker", () => {
  it("passes a complete Bangla font", () => {
    const report = font("NotoSansBengali.ttf").report(data.conjuncts);
    expect(report.name).toBe("Noto Sans Bengali Regular");
    expect(report.missing).toEqual([]);
    expect(report.score).toBeGreaterThan(0.999);
    for (const text of ["প্র", "ক্ষ", "ন্ত্র", "র্ক", "ব্য"]) {
      expect(report.results.find((r) => r.text === text)?.ok).toBe(true);
    }
  });

  it("reports a conjunct a font leaves with a visible hasanta", () => {
    // Noto Sans Bengali deliberately keeps ত্স unjoined (it is usually written ৎস).
    const result = font("NotoSansBengali.ttf").checkConjunct({ text: "ত্স", share: 0 });
    expect(result).toMatchObject({ ok: false, reason: "visible-hasanta" });
  });

  it("fails every conjunct in a font without Bangla glyphs", () => {
    const report = font("Inconsolata.ttf").report(data.conjuncts);
    expect(report.score).toBe(0);
    expect(report.missing).toHaveLength(77);
    expect(report.results.every((r) => r.reason === "missing-glyph")).toBe(true);
  });

  it("scores a display font", () => {
    const report = font("Galada-Regular.ttf").report(data.conjuncts);
    expect(report.formed).toBeGreaterThan(300);
  });
});
