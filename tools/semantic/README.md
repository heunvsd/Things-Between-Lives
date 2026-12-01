# Original excerpts and reviewed connections

These are development tools. The deployed static site needs no Node installation or API key.

```sh
cd tools/semantic
npm install
npm run build
npm test
```

`original-sheet.json` is the read-only snapshot of the supplied sheet’s **원문 발췌 A1:M133**, retrieved on 2026-12-01. It contains 132 records: 116 with original excerpts, 16 without accessible or confirmed text. Never substitute summaries for blank excerpts. `original-matches.json` holds 63 manually reviewed exact phrases and their semantic groups. `build-originals.mjs` validates ownership, source URLs and exact text before generating `original-accounts.js`, `original-connections.js` and the quotation ranges in `semantic-themes.json`. Existing translations and summaries remain separate.

There are 33 preserved intention definitions, of which 27 have supporting original excerpts. The six unsupported definitions remain in the similarity competition to prevent an unsupported intention from being forced into a neighboring group. They cannot produce results. Every displayed match must point to an exact phrase in this snapshot.

The test suite covers 56 Korean, English and Japanese inputs, conflicting or unrelated intentions, missing original evidence, quotation provenance, all 132 sheet rows and input offsets. These are representative checks, not a guarantee that the sentence model understands every intention.

The first test run downloads the public multilingual MiniLM q8 model to `model-cache/`. Set `SEMANTIC_MODEL_CACHE` to reuse a cache. Do not commit caches or `node_modules`.

Interpretation examples live in `themes.mjs` and `themes-participants.mjs`. If those examples change, regenerate only the relevant vectors with `node refresh-vectors.mjs THEME_KEY`, then run the test suite. This preserves original quotation ranges. The old `build.mjs` is retained as the previous summary-based implementation; it is not the current build command.

Source: https://docs.google.com/spreadsheets/d/1Ss2yzFqGGAvWyg8HjbOVgXXltR3t1jMTXaKGvnX765A/edit
