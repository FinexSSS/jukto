// Check fonts from the command line: npm run check-font -- MyFont.ttf [collection.ttc#1 ...]
import { readFileSync } from "node:fs";

import conjuncts from "../data/conjuncts.json" with { type: "json" };
import { ConjunctChecker } from "../src/core/check.ts";

for (const arg of process.argv.slice(2)) {
  const [path, index = "0"] = arg.split("#"); // collection.ttc#1 picks the second face
  const report = new ConjunctChecker(readFileSync(path), Number(index)).report(conjuncts.conjuncts);
  const failed = report.results.filter((r) => !r.ok);
  console.log(
    `${report.name}: score ${(report.score * 100).toFixed(2)}%, ${report.formed}/${report.total} conjuncts, ${report.halfForms} half forms, ` +
      `missing ${report.missing.length} basic chars; failed: ${failed.slice(0, 25).map((r) => r.text).join(" ")}`,
  );
}
