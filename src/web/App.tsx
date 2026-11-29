import data from "../../data/conjuncts.json";
import FontCheck from "./FontCheck.tsx";
import Leaderboard from "./Leaderboard.tsx";

export default function App() {
  return (
    <div className="page">
      <header>
        <p className="brand">
          jukto <span lang="bn">যুক্তাক্ষর</span>
        </p>
        <a href="https://github.com/FinexSSS/jukto">Source on GitHub</a>
      </header>

      <main>
        <h1>Does your font render Bangla conjuncts?</h1>
        <p className="lede">
          A Bangla font can have every letter and still break words like <span lang="bn">স্ত্রী</span> or{" "}
          <span lang="bn">উজ্জ্বল</span>, showing a loose hasanta (<span lang="bn">্</span>) instead of a
          joined conjunct. jukto checks {data.conjuncts.length} conjuncts that occur in real Bangla text
          with HarfBuzz, the shaping engine used by Chrome, Firefox and Android.
        </p>

        <FontCheck />
        <Leaderboard />

        <section aria-labelledby="method-title">
          <h2 id="method-title">How it works</h2>
          <ol className="method">
            <li>
              <strong>Which conjuncts.</strong> Every cluster of consonants joined by hasanta in the 300,000
              most frequent Bangla words from wordfreq, kept if it appears in at least 3 different words.
              Each is weighted by how often it occurs, so the share column tells you how much real text
              is affected. These {data.conjuncts.length} clusters cover {(data.coverage * 100).toFixed(3)}%
              of conjunct occurrences.
            </li>
            <li>
              <strong>The test.</strong> Each conjunct is shaped and compared with how the font draws its
              letters alone. It fails if a character has no glyph, if the font&apos;s hasanta (as a glyph, or
              drawn inside a dead-consonant glyph) is still there, or if it looks exactly like the letters
              without a hasanta. ত drawn as ৎ (ত্স as ৎস) counts as correct.
            </li>
            <li>
              <strong>Half forms.</strong> Some conjuncts are joined with the font&apos;s generic half forms
              rather than a designed conjunct. In some fonts these read well; in others the half form looks
              almost like the full letter, so ন্হ reads like নহ. jukto marks them in amber and leaves the
              verdict to your eye; they are not counted as designed conjuncts.
            </li>
          </ol>
        </section>
      </main>

      <footer>
        Code MIT. Conjunct frequencies derived from wordfreq (CC BY-SA 4.0). Fonts are checked in your
        browser and never uploaded. By{" "}
        <a href="https://github.com/FinexSSS">Shahariar Akram</a>.
      </footer>
    </div>
  );
}
