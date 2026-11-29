import { useState } from "react";

export type Cell = { text: string; share: number; ok: boolean; reason?: string };

const percent = (share: number) => (share >= 0.001 ? `${(share * 100).toFixed(1)}%` : "<0.1%");

const explain: Record<string, string> = {
  "missing-glyph": "a character has no glyph",
  "visible-hasanta": "the hasanta stays visible",
  "hasanta-dropped": "drawn like the letters without a hasanta",
  "half-form": "joined with the font's generic half forms; judge by eye",
};

/** Every conjunct drawn in the given CSS font family, failures highlighted. */
export default function ConjunctGrid({ cells, fontFamily }: { cells: Cell[]; fontFamily: string }) {
  const half = cells.filter((c) => c.reason === "half-form").length;
  const failed = cells.filter((c) => !c.ok).length - half;
  const [onlyFailed, setOnlyFailed] = useState(failed + half > 0);
  const shown = onlyFailed ? cells.filter((c) => !c.ok) : cells;

  return (
    <div>
      <div className="grid-toolbar">
        <span>
          {failed} fail · {half} use half forms · {cells.length - failed - half} designed conjuncts
        </span>
        <label>
          <input type="checkbox" checked={onlyFailed} onChange={(e) => setOnlyFailed(e.target.checked)} />{" "}
          Show only the ones that are not designed conjuncts
        </label>
      </div>
      <ul className="grid" lang="bn">
        {shown.map((c) => (
          <li
            key={c.text}
            className={c.ok ? "cell" : c.reason === "half-form" ? "cell warn" : "cell fail"}
            title={`${c.text}: ${c.ok ? "designed conjunct" : explain[c.reason ?? ""]} · ${percent(c.share)} of conjunct use`}
          >
            <span className="glyph" style={{ fontFamily }}>
              {c.text}
            </span>
            <span className="share">{percent(c.share)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
