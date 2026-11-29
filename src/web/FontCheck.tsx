import { useState } from "react";

import data from "../../data/conjuncts.json";
import type { FontReport } from "../core/check.ts";
import ConjunctGrid from "./ConjunctGrid.tsx";

type State =
  | { kind: "idle" }
  | { kind: "working"; file: string }
  | { kind: "done"; report: FontReport; family: string }
  | { kind: "error"; message: string };

let loaded = 0;

/** Drop a font file; it is checked and drawn locally and never uploaded. */
export default function FontCheck() {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [dragging, setDragging] = useState(false);

  async function check(file: File) {
    setState({ kind: "working", file: file.name });
    try {
      const bytes = await file.arrayBuffer();
      const { ConjunctChecker } = await import("../core/check.ts"); // loads HarfBuzz on first use
      const report = new ConjunctChecker(bytes).report(data.conjuncts);
      const family = `jukto-user-${++loaded}`;
      const face = new FontFace(family, bytes);
      document.fonts.add(await face.load());
      setState({ kind: "done", report, family });
    } catch (err) {
      setState({
        kind: "error",
        message: `Could not read ${file.name} as a font. Use a .ttf, .otf or .ttc file (${(err as Error).message}).`,
      });
    }
  }

  return (
    <section aria-labelledby="check-title">
      <h2 id="check-title">Check a font</h2>
      <label
        className={dragging ? "drop dragging" : "drop"}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files[0];
          if (file) check(file);
        }}
      >
        <input
          type="file"
          accept=".ttf,.otf,.ttc,font/ttf,font/otf,font/collection"
          onChange={(e) => e.target.files?.[0] && check(e.target.files[0])}
        />
        <strong>Drop a font file here, or click to choose one</strong>
        <span>TTF, OTF or TTC. It stays on your computer: the check runs in this page.</span>
      </label>

      {state.kind === "working" && <p className="status">Checking {state.file}…</p>}
      {state.kind === "error" && <p className="status error">{state.message}</p>}
      {state.kind === "done" && (
        <div className="report">
          <h3>{state.report.name}</h3>
          <dl className="stats">
            <div>
              <dt>Designed conjuncts</dt>
              <dd>
                {state.report.formed} <small>of {state.report.total}</small>
              </dd>
            </div>
            <div>
              <dt>Half forms</dt>
              <dd>{state.report.halfForms}</dd>
            </div>
            <div>
              <dt>Share of real-text conjuncts</dt>
              <dd>{(state.report.score * 100).toFixed(2)}%</dd>
            </div>
            <div>
              <dt>Basic characters missing</dt>
              <dd>{state.report.missing.length}</dd>
            </div>
          </dl>
          {state.report.missing.length > 0 && (
            <p className="missing" lang="bn">
              Missing: {state.report.missing.join(" ")}
            </p>
          )}
          <ConjunctGrid cells={state.report.results} fontFamily={`${state.family}, sans-serif`} />
        </div>
      )}
    </section>
  );
}
