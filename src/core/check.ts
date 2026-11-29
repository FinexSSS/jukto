/**
 * Does a font render Bangla conjuncts? Runs in Node and in the browser.
 *
 * Each conjunct is shaped with HarfBuzz, the same engine browsers and operating systems use. A
 * conjunct fails when the reader would see a loose hasanta (্) or a missing glyph:
 *
 * 1. any glyph is .notdef (glyph 0);
 * 2. the output still contains an "explicit hasanta" glyph: what shaping "C্" produces that
 *    plain "C" does not, for a consonant C of the cluster;
 * 3. some output glyph's outline contains the hasanta's outline. This catches fonts that swap
 *    "C্" for a dead-consonant glyph inside a cluster (for example Hind Siliguri's bnL), which
 *    has a different glyph id but still draws the hasanta;
 * 4. the cluster is drawn exactly like the same letters without the hasanta (the hasanta
 *    vanished, so the word reads wrong).
 *
 * A fifth outcome is reported but not judged: "half-form" means the font joins the letters with
 * its generic half forms instead of a designed conjunct. Some fonts' half forms read well
 * (Kalpurush), others look almost like the plain letters (ন্হ like নহ in Baloo Da 2), so it is
 * left to the eye and does not count as a designed conjunct.
 *
 * A consonant's generic fallback forms are found by shaping it before every other consonant:
 * a glyph that appears as "C's form, then the next letter unchanged" in many of those clusters
 * is what the font uses when it has no conjunct. Two forms are always correct and never count
 * as fallbacks: র before a consonant becomes reph, and ত before a consonant may be drawn as
 * khanda ta (ত্স as ৎস), the standard spelling.
 */
import * as hb from "harfbuzzjs";

export const HASANTA = "্";

export type Conjunct = { text: string; share: number };

export type ConjunctResult = Conjunct & {
  ok: boolean;
  /** Why it is not a designed conjunct. "half-form" is a warning rather than a failure. */
  reason?: "missing-glyph" | "visible-hasanta" | "hasanta-dropped" | "half-form";
};

export type FontReport = {
  name: string;
  /** Share of conjunct occurrences in real Bangla text that render correctly (0-1). */
  score: number;
  formed: number;
  /** Conjuncts joined with generic half forms (not counted in `formed`). */
  halfForms: number;
  total: number;
  /** Basic Bangla characters the font has no glyph for. */
  missing: string[];
  results: ConjunctResult[];
};

/** Bangla letters, signs, digits and ৳ that any Bangla font needs, plus the danda (।). */
export const BASIC_CHARACTERS: string[] = (() => {
  const ranges: [number, number][] = [
    [0x0981, 0x0983], // ঁ ং ঃ
    [0x0985, 0x098c], // অ - ঌ
    [0x098f, 0x0990], // এ ঐ
    [0x0993, 0x09a8], // ও - ন
    [0x09aa, 0x09b0], // প - র
    [0x09b2, 0x09b2], // ল
    [0x09b6, 0x09b9], // শ - হ
    [0x09bc, 0x09bc], // nukta
    [0x09be, 0x09c4], // া - ৄ
    [0x09c7, 0x09c8], // ে ৈ
    [0x09cb, 0x09ce], // ো ৌ ্ ৎ
    [0x09d7, 0x09d7], // ৗ
    [0x09dc, 0x09dd], // ড় ঢ়
    [0x09df, 0x09df], // য়
    [0x09e6, 0x09ef], // ০ - ৯
    [0x09f3, 0x09f3], // ৳
    [0x0964, 0x0964], // ।
  ];
  return ranges.flatMap(([a, b]) =>
    Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i)),
  );
})();

function shapeBuffer(font: hb.Font, text: string): hb.Buffer {
  const buffer = new hb.Buffer();
  buffer.addText(text);
  buffer.setDirection(hb.Direction.LTR);
  buffer.setScript("Beng");
  buffer.setLanguage("bn");
  buffer.setFlags(hb.BufferFlag.DO_NOT_INSERT_DOTTED_CIRCLE);
  hb.shape(font, buffer);
  return buffer;
}

function shapeGlyphs(font: hb.Font, text: string): number[] {
  return shapeBuffer(font, text)
    .getGlyphInfos()
    .map((g) => g.codepoint);
}

type Point = [number, number];

/** Outline contours of a glyph as point lists (on- and off-curve points alike). */
export function contours(svgPath: string): Point[][] {
  return svgPath
    .split("M")
    .filter(Boolean)
    .map((segment) => {
      const numbers = (segment.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
      const points: Point[] = [];
      for (let i = 0; i + 1 < numbers.length; i += 2) points.push([numbers[i], numbers[i + 1]]);
      const [first, last] = [points[0], points.at(-1)];
      if (points.length > 1 && first[0] === last![0] && first[1] === last![1]) points.pop();
      return points;
    });
}

/** Same shape up to translation, starting point and direction, within `tolerance` units. */
export function sameShape(a: Point[], b: Point[], tolerance: number): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  const n = a.length;
  for (const order of [b, [...b].reverse()]) {
    for (let shift = 0; shift < n; shift++) {
      const dx = order[shift][0] - a[0][0];
      const dy = order[shift][1] - a[0][1];
      const match = a.every(([x, y], i) => {
        const [bx, by] = order[(i + shift) % n];
        return Math.abs(bx - x - dx) <= tolerance && Math.abs(by - y - dy) <= tolerance;
      });
      if (match) return true;
    }
  }
  return false;
}

/** Every Bangla consonant, with ড় ঢ় য় written as base + nukta like the conjunct data. */
export const CONSONANTS: string[] = [
  ...Array.from({ length: 0x09b9 - 0x0995 + 1 }, (_, i) => String.fromCodePoint(0x0995 + i)).filter(
    (c) => !["঩", "঱", "঳", "঴", "঵"].includes(c),
  ),
  "ড়",
  "ঢ়",
  "য়",
];

/** Consonants of a cluster, keeping a following nukta with its base (য + ় = য়). */
export function consonants(cluster: string): string[] {
  return cluster.split(HASANTA).filter(Boolean);
}

export class ConjunctChecker {
  private readonly font: hb.Font;
  private readonly face: hb.Face;
  private readonly hasantaGlyphs = new Map<string, Set<number>>();
  private readonly drawsHasanta = new Map<number, boolean>();
  private readonly fallbackGlyphs = new Map<string, Set<number>>();
  private hasantaOutline?: Point[][];

  /** @param faceIndex Which font to use from a collection (.ttc); 0 for ordinary files. */
  constructor(fontData: ArrayBuffer | Uint8Array, faceIndex = 0) {
    const bytes = fontData instanceof Uint8Array ? fontData : new Uint8Array(fontData);
    this.face = new hb.Face(new hb.Blob(bytes), faceIndex);
    this.font = new hb.Font(this.face);
  }

  get name(): string {
    return this.face.getName(4, "en") || this.face.getName(1, "en") || "Unknown font";
  }

  /** Glyphs that appear when C is followed by a hasanta, but not for C alone. */
  private explicitHasanta(consonant: string): Set<number> {
    let glyphs = this.hasantaGlyphs.get(consonant);
    if (!glyphs) {
      const plain = new Set(shapeGlyphs(this.font, consonant));
      glyphs = new Set(shapeGlyphs(this.font, consonant + HASANTA).filter((g) => !plain.has(g)));
      this.hasantaGlyphs.set(consonant, glyphs);
    }
    return glyphs;
  }

  /** Contours of the font's hasanta glyph (empty if it has none). */
  private hasantaContours(): Point[][] {
    if (!this.hasantaOutline) {
      const glyph = shapeGlyphs(this.font, HASANTA).find((g) => g !== 0);
      this.hasantaOutline = glyph === undefined ? [] : contours(this.font.glyphToPath(glyph));
    }
    return this.hasantaOutline;
  }

  /** Whether a glyph's outline includes every contour of the hasanta. */
  private glyphDrawsHasanta(glyph: number): boolean {
    let draws = this.drawsHasanta.get(glyph);
    if (draws === undefined) {
      const hasanta = this.hasantaContours();
      const tolerance = Math.max(2, this.face.upem / 250);
      const own = contours(this.font.glyphToPath(glyph));
      draws =
        hasanta.length > 0 &&
        hasanta.every((h) => own.some((c) => sameShape(h, c, tolerance)));
      this.drawsHasanta.set(glyph, draws);
    }
    return draws;
  }

  /** The shaped text as outlines at their final positions, for comparing two drawings. */
  private drawing(text: string): string {
    const buffer = shapeBuffer(this.font, text);
    const positions = buffer.getGlyphPositions();
    let pen = 0;
    const parts: string[] = [];
    buffer.getGlyphInfos().forEach((glyph, i) => {
      const { xAdvance, xOffset, yOffset } = positions[i];
      for (const contour of contours(this.font.glyphToPath(glyph.codepoint))) {
        const points = contour.map(([x, y]) => `${Math.round(x + pen + xOffset)},${Math.round(y + yOffset)}`);
        const start = points.indexOf([...points].sort()[0]); // same contour, same text
        parts.push([...points.slice(start), ...points.slice(0, start)].join(" "));
      }
      pen += xAdvance;
    });
    return parts.sort().join("|");
  }

  /** Glyphs the font uses for C before a consonant it has no conjunct with. */
  private fallbackForms(consonant: string): Set<number> {
    let forms = this.fallbackGlyphs.get(consonant);
    if (!forms) {
      const counts = new Map<number, number>();
      for (const next of CONSONANTS) {
        const output = shapeGlyphs(this.font, consonant + HASANTA + next);
        const plain = shapeGlyphs(this.font, next);
        const untouched =
          output.length === plain.length + 1 && plain.every((g, i) => output[i + 1] === g);
        if (untouched) counts.set(output[0], (counts.get(output[0]) ?? 0) + 1);
      }
      const threshold = Math.max(3, CONSONANTS.length * 0.3);
      forms = new Set([...counts].filter(([, n]) => n >= threshold).map(([g]) => g));
      this.fallbackGlyphs.set(consonant, forms);
    }
    return forms;
  }

  /** ত drawn with the font's own ৎ glyph, followed by the rest unchanged (ত্স as ৎস). */
  private khandaTa(parts: string[], output: number[]): boolean {
    if (parts[0] !== "ত") return false;
    const khanda = shapeGlyphs(this.font, "ৎ");
    const rest = shapeGlyphs(this.font, parts.slice(1).join(HASANTA));
    return (
      khanda.length === 1 &&
      khanda[0] !== 0 &&
      output.length === rest.length + 1 &&
      output[0] === khanda[0] &&
      rest.every((g, i) => output[i + 1] === g)
    );
  }

  /** The cluster is only fallback forms followed by the unchanged last letter. */
  private sideBySide(parts: string[], output: number[]): boolean {
    const leading = parts.slice(0, -1);
    if (leading.includes("র")) return false; // reph
    const last = shapeGlyphs(this.font, parts.at(-1)!);
    if (output.length !== leading.length + last.length) return false;
    return (
      leading.every((c, i) => this.fallbackForms(c).has(output[i])) &&
      last.every((g, i) => output[leading.length + i] === g)
    );
  }

  checkConjunct(conjunct: Conjunct): ConjunctResult {
    const output = shapeGlyphs(this.font, conjunct.text);
    if (output.includes(0)) return { ...conjunct, ok: false, reason: "missing-glyph" };
    const parts = consonants(conjunct.text);
    if (this.khandaTa(parts, output)) return { ...conjunct, ok: true };
    const explicit = parts.slice(0, -1).some((c) => {
      const hasanta = this.explicitHasanta(c);
      return output.some((g) => hasanta.has(g));
    });
    if (explicit || output.some((g) => this.glyphDrawsHasanta(g))) {
      return { ...conjunct, ok: false, reason: "visible-hasanta" };
    }
    if (this.drawing(conjunct.text) === this.drawing(parts.join(""))) {
      return { ...conjunct, ok: false, reason: "hasanta-dropped" };
    }
    if (this.sideBySide(parts, output)) return { ...conjunct, ok: false, reason: "half-form" };
    return { ...conjunct, ok: true };
  }

  missingCharacters(): string[] {
    const have = new Set(this.face.collectUnicodes());
    return BASIC_CHARACTERS.filter((ch) => !have.has(ch.codePointAt(0)!));
  }

  report(conjuncts: Conjunct[]): FontReport {
    const results = conjuncts.map((c) => this.checkConjunct(c));
    const totalShare = conjuncts.reduce((sum, c) => sum + c.share, 0);
    const formedShare = results.filter((r) => r.ok).reduce((sum, r) => sum + r.share, 0);
    return {
      name: this.name,
      score: totalShare ? formedShare / totalShare : 0,
      formed: results.filter((r) => r.ok).length,
      halfForms: results.filter((r) => r.reason === "half-form").length,
      total: results.length,
      missing: this.missingCharacters(),
      results,
    };
  }
}
