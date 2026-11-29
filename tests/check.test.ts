import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import data from "../data/conjuncts.json" with { type: "json" };
import { BASIC_CHARACTERS, ConjunctChecker, consonants, contours, sameShape } from "../src/core/check.ts";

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

describe("outline matching", () => {
  const hasanta = contours("M-169,-50L-93,-50L28,-181L28,-185L-46,-185L-169,-54L-169,-50Z")[0];

  it("parses contours and drops the closing point", () => {
    expect(hasanta).toHaveLength(6);
    expect(contours("M0,0L1,1ZM5,5L6,6Z")).toHaveLength(2);
  });

  it("matches a moved copy with another starting point and rounding", () => {
    // Hind Siliguri's dead consonant bnL draws the hasanta 728 units to the right.
    const moved = contours("M755,-185L682,-185L559,-54L559,-50L635,-50L755,-181L755,-185Z")[0];
    expect(sameShape(hasanta, moved, 4)).toBe(true);
    expect(sameShape(hasanta, [...moved].reverse(), 4)).toBe(true);
  });

  it("rejects a different shape", () => {
    const other = contours("M0,0L100,0L100,100L0,100Z")[0];
    expect(sameShape(hasanta, other, 4)).toBe(false);
  });
});

describe("ConjunctChecker", () => {
  it("catches a dead-consonant glyph that draws the hasanta", () => {
    const hind = font("HindSiliguri-Regular.ttf");
    expect(hind.checkConjunct({ text: "ল্স", share: 0 })).toMatchObject({ ok: false, reason: "visible-hasanta" });
    expect(hind.checkConjunct({ text: "স্ত", share: 0 }).ok).toBe(true);
    expect(hind.checkConjunct({ text: "ক্ষ", share: 0 }).ok).toBe(true);
  });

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

  it("reports half forms separately from failures", () => {
    const report = font("Galada-Regular.ttf").report(data.conjuncts);
    expect(report.formed).toBeGreaterThan(300);
    expect(report.halfForms).toBeGreaterThan(0);
    expect(report.results.filter((r) => !r.ok).every((r) => r.reason === "half-form")).toBe(true);
  });
});
