# jukto

Checks which Bangla conjuncts (যুক্তাক্ষর) a font renders, using HarfBuzz, the shaping engine in
Chrome, Firefox and Android, and compares the Bangla fonts people actually use. Runs in the
browser (fonts are never uploaded) or from the command line.

**Live:** https://finexsss.github.io/jukto/

![jukto checking Hind Siliguri, with the font leaderboard below](docs/screenshot.jpg)

## Why

A Bangla font can have every letter and still break conjuncts. Either the hasanta stays visible
(ল্স instead of a joined form), or, worse, the letters sit side by side with no hasanta at all,
so ন্হ reads like নহ. Checking a font by eye means typing hundreds of conjuncts; jukto checks the
335 that occur in real text, weighted by how often each one appears.

## Results

Generated 2026-11-29 from the regular style of each font, against 335 conjuncts.

| Font | Source | Designed conjuncts | Half forms | Visible ্ |
|---|---|---|---|---|
| Kalpurush | installed copy | 317 / 335 | 18 | 0 |
| Siyam Rupali | installed copy | 317 / 335 | 17 | 1 |
| Noto Sans Bengali | [Google Fonts](https://fonts.google.com/specimen/Noto+Sans+Bengali) | 314 / 335 | 0 | 21 |
| Noto Serif Bengali | [Google Fonts](https://fonts.google.com/specimen/Noto+Serif+Bengali) | 314 / 335 | 0 | 21 |
| Anek Bangla | [Google Fonts](https://fonts.google.com/specimen/Anek+Bangla) | 312 / 335 | 23 | 0 |
| Baloo Da 2 | [Google Fonts](https://fonts.google.com/specimen/Baloo+Da+2) | 312 / 335 | 23 | 0 |
| Mina | [Google Fonts](https://fonts.google.com/specimen/Mina) | 312 / 335 | 13 | 10 |
| Google Sans | [Google Fonts](https://fonts.google.com/specimen/Google+Sans) | 311 / 335 | 0 | 24 |
| Atma | [Google Fonts](https://fonts.google.com/specimen/Atma) | 310 / 335 | 25 | 0 |
| Galada | [Google Fonts](https://fonts.google.com/specimen/Galada) | 310 / 335 | 25 | 0 |
| Hind Siliguri | [Google Fonts](https://fonts.google.com/specimen/Hind+Siliguri) | 309 / 335 | 0 | 26 |
| Tiro Bangla | [Google Fonts](https://fonts.google.com/specimen/Tiro+Bangla) | 308 / 335 | 0 | 27 |
| Nirmala UI | installed copy | 303 / 335 | 0 | 32 |
| Alkatra | [Google Fonts](https://fonts.google.com/specimen/Alkatra) | 289 / 335 | 44 | 2 |

What the numbers show:

- **No font forms every conjunct.** The ones missing are rare (each at most 0.01% of conjunct
  use), so every font here renders the common ones.
- **Fonts fall back in two ways.** Noto, Hind Siliguri, Tiro Bangla, Google Sans and Windows'
  Nirmala UI leave a visible hasanta, which keeps the spelling clear. Baloo Da 2, Anek Bangla,
  Atma, Galada and Kalpurush use generic half forms instead; in some fonts these read well, in
  others they look almost like the plain letters.
- **Windows' default Bangla UI font has the most visible hasantas** of the fonts tested (32).

## How the check works

1. **Which conjuncts.** Every cluster of consonants joined by hasanta in the 300,000 most frequent
   Bangla words from [wordfreq](https://github.com/rspeer/wordfreq), kept if it appears in at least
   3 different words: 335 clusters covering 99.992% of conjunct occurrences
   ([`scripts/conjuncts.py`](scripts/conjuncts.py)).
2. **Failures.** Each cluster is shaped with [harfbuzzjs](https://github.com/harfbuzz/harfbuzzjs). It
   fails if a character has no glyph; if the font's hasanta glyph survives shaping; if a glyph's
   outline still contains the hasanta's outline (dead-consonant glyphs); or if the cluster is
   drawn exactly like the letters without a hasanta.
3. **Half forms.** Clusters made only of the font's generic fallback forms plus the unchanged last
   letter are reported separately and not counted as designed conjuncts. Reph (র্) is always
   correct, and ত drawn as ৎ (ত্স as ৎস) is the standard spelling, so neither counts as a fallback.

The checker in [`src/core/check.ts`](src/core/check.ts) runs unchanged in Node and the browser.

### How it was verified

Each rule came from looking at real output. Failed cells were compared by eye with the font
rendered in the browser. Hind Siliguri passed conjuncts that visibly showed a hasanta; its glyph
names showed why (`bnL` is `bnLA` plus a copy of the hasanta contour), which led to the outline
check. Baloo Da 2 then passed clusters drawn as two letters side by side (`NaHalf` + `Ha`),
which led to the half-form report. Kalpurush showed that its "fallback" for ত is its own ৎ
glyph, which is correct, hence the khanda ta rule. Each case has a regression test.

## Use it

```bash
npm install
npm run dev                                   # the web app
npm run check-font -- MyFont.ttf Other.ttc#1  # command line; #1 picks a face in a collection
npm test
npm run leaderboard -- "Nirmala UI=C:/Windows/Fonts/Nirmala.ttc#0"   # rebuild data/leaderboard.json
```

`npm run leaderboard` downloads every Google Fonts family with Bangla support from
[google/fonts](https://github.com/google/fonts) into `fonts-cache/` (git-ignored); extra
`Name=path` arguments add locally installed fonts.

## Limitations

- Only consonant clusters are checked, not vowel-sign placement or reph combined with vowel signs.
- It tells you whether a conjunct joins, not whether it looks good.
- Variable fonts are checked at their default instance.

## Data and licenses

Code: MIT. [`data/conjuncts.json`](data/conjuncts.json) is derived from wordfreq and is
CC BY-SA 4.0. Test fonts in `tests/fonts/` are under the SIL Open Font License. Kalpurush,
Siyam Rupali and Nirmala UI were scored from copies installed on the author's computer; those
fonts are not included here.

By [Shahariar Akram](https://github.com/FinexSSS).
