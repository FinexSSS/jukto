import { Fragment, useState } from "react";

import data from "../../data/conjuncts.json";
import board from "../../data/leaderboard.json";
import ConjunctGrid from "./ConjunctGrid.tsx";

type Entry = (typeof board.entries)[number];

/** Load a Google Fonts family for previews, once. */
function loadGoogleFont(entry: Entry) {
  if (entry.source !== "Google Fonts") return;
  const id = `gf-${entry.family.replaceAll(" ", "-")}`;
  if (document.getElementById(id)) return;
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${entry.family.replaceAll(" ", "+")}&display=swap`;
  document.head.append(link);
}

function cells(entry: Entry) {
  const failed = new Map(entry.failed.map((f) => [f.text, f.reason]));
  return data.conjuncts.map((c) => ({ ...c, ok: !failed.has(c.text), reason: failed.get(c.text) }));
}

export default function Leaderboard() {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <section aria-labelledby="board-title">
      <h2 id="board-title">Bangla fonts compared</h2>
      <p className="note">
        Every Google Fonts family with Bangla support, plus three widely used fonts that are not on
        Google Fonts, checked against the same {board.conjuncts} conjuncts. Updated {board.generated}.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Font</th>
              <th scope="col">Source</th>
              <th scope="col" className="num">
                Designed conjuncts
              </th>
              <th scope="col" className="num">
                Half forms
              </th>
              <th scope="col" className="num">
                Visible ্
              </th>
              <th scope="col" className="num">
                Real-text share
              </th>
            </tr>
          </thead>
          <tbody>
            {board.entries.map((e) => {
              const isOpen = open === e.family;
              return (
                <Fragment key={e.family}>
                  <tr>
                    <th scope="row">
                      <button
                        type="button"
                        className="row-toggle"
                        aria-expanded={isOpen}
                        onClick={() => {
                          loadGoogleFont(e);
                          setOpen(isOpen ? null : e.family);
                        }}
                      >
                        {isOpen ? "▾" : "▸"} {e.family}
                      </button>
                    </th>
                    <td>
                      {e.url ? <a href={e.url}>{e.source}</a> : e.source}
                    </td>
                    <td className="num">
                      <meter min={0} max={e.total} value={e.formed} /> {e.formed}/{e.total}
                    </td>
                    <td className="num">{e.halfForms}</td>
                    <td className="num">{e.failed.filter((f) => f.reason === "visible-hasanta").length}</td>
                    <td className="num">{(e.score * 100).toFixed(2)}%</td>
                  </tr>
                  {isOpen && (
                    <tr className="details">
                      <td colSpan={6}>
                        {e.source !== "Google Fonts" && (
                          <p className="note">
                            Previews use your installed copy of {e.family}; if you don&apos;t have it,
                            your browser substitutes another font.
                          </p>
                        )}
                        <ConjunctGrid cells={cells(e)} fontFamily={`"${e.family}", sans-serif`} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
