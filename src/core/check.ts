/**
 * Does a font render Bangla conjuncts? Runs in Node and in the browser.
 *
 * Each conjunct is shaped with HarfBuzz, the same engine browsers and operating systems use. A
 * font forms a conjunct by replacing "consonant + hasanta" with a ligature, a half form, a reph
 * or a phala. So for every consonant C we first record the "explicit hasanta" glyphs: what
 * shaping "C্" produces that plain "C" does not. A conjunct fails if any of those glyphs is
 * still in its shaped output (the reader would see a visible ্), or if any glyph is missing
 * (.notdef, glyph 0).
 */
import * as hb from "harfbuzzjs";

export const HASANTA = "্";

export type Conjunct = { text: string; share: number };

export type ConjunctResult = Conjunct & {
  ok: boolean;
  /** Why it failed: a character has no glyph, or a hasanta stays visible. */
  reason?: "missing-glyph" | "visible-hasanta";
};

export type FontReport = {
  name: string;
  /** Share of conjunct occurrences in real Bangla text that render correctly (0-1). */
  score: number;
  formed: number;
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

function shapeGlyphs(font: hb.Font, text: string): number[] {
  const buffer = new hb.Buffer();
  buffer.addText(text);
  buffer.setDirection(hb.Direction.LTR);
  buffer.setScript("Beng");
  buffer.setLanguage("bn");
  buffer.setFlags(hb.BufferFlag.DO_NOT_INSERT_DOTTED_CIRCLE);
  hb.shape(font, buffer);
  return buffer.getGlyphInfos().map((g) => g.codepoint);
}

/** Consonants of a cluster, keeping a following nukta with its base (য + ় = য়). */
export function consonants(cluster: string): string[] {
  return cluster.split(HASANTA).filter(Boolean);
}

export class ConjunctChecker {
  private readonly font: hb.Font;
  private readonly face: hb.Face;
  private readonly hasantaGlyphs = new Map<string, Set<number>>();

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

  checkConjunct(conjunct: Conjunct): ConjunctResult {
    const output = shapeGlyphs(this.font, conjunct.text);
    if (output.includes(0)) return { ...conjunct, ok: false, reason: "missing-glyph" };
    const parts = consonants(conjunct.text);
    const visible = parts.slice(0, -1).some((c) => {
      const hasanta = this.explicitHasanta(c);
      return output.some((g) => hasanta.has(g));
    });
    return visible ? { ...conjunct, ok: false, reason: "visible-hasanta" } : { ...conjunct, ok: true };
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
      total: results.length,
      missing: this.missingCharacters(),
      results,
    };
  }
}
