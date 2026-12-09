# Three-category typesetting

The active entry now uses `typeset-data.js` and `typeset-themes.json`. Build and verify it with:

```sh
node tools/semantic/build-typeset.mjs
node tools/semantic/verify-typeset.mjs
```

`three-category-sheet.json` is the supplied **웹 조판용 3분류 A1:P285** snapshot. The build preserves all 284 records and all three categories, splitting source excerpts, editorial context summaries and fictional supplements into separate labelled blocks. Fiction and unconfirmed bodies are never matching evidence. The old semantic vectors stay unchanged; exact quotation coordinates are migrated to section/block/start/end. `typeset-unmapped.json` must be empty before publishing. Run this build again after rebuilding the underlying originals.

The following documents the preserved original-text pipeline and block version.

# Original excerpts and reviewed connections

These are development tools. The deployed static site needs no Node installation or API key.

```sh
cd tools/semantic
npm install
npm run build
npm test
```

`final-sheet.json` is the read-only snapshot of **최종 원문 A1:L285**, retrieved on 2026-12-02. It has 284 records. The 15 rows whose inclusion scope is `본문 미확인` are excluded, even if their body cell contains an editorial explanation. Confirmed text with unverified ownership or photographs remains included. All 269 included bodies are preserved in their original language. The display uses 93 reviewed Korean translations: alternate English records (62) and every third Japanese record (31) within each participant. Fractional counts round up.

`source-text.mjs` joins the three original-text columns (D–F) in order, omitting whole cells labeled `확인한 원문에 직접 표현 없음`, `원문에 언급 없음` or `본문 미확인`. It removes only bracketed editorial omission markers (`[…]`, `[...]`) and joins whitespace. Author-written ellipses remain. Stable IDs come from the sheet’s `기존 기록 N` field, not row order. Old snapshots, translations and reviewed matches remain archived.

`final-matches.json` holds 105 reviewed exact phrases, located in the normalized body. `final-workshop-connections.json` adds source-story connections for the newly supplied wallet and pouch records. `build-originals.mjs` regenerates the current accounts, display translations, workshop connections and semantic ranges. It refuses to create a connection to an excluded body or a phrase absent from the original.

There are 38 preserved intention definitions, of which 36 have source evidence. Unsupported definitions remain similarity competitors but cannot produce results, preventing an unsupported intention from being forced into a neighboring group. The tests cover normalization, filtering, all sheet rows, exact quotation provenance, query offsets and multilingual meaning comparisons.

The first test run downloads the public multilingual MiniLM q8 model to `model-cache/`. Set `SEMANTIC_MODEL_CACHE` to reuse a cache. Do not commit caches or `node_modules`.

Interpretation examples live in `themes.mjs`, `themes-participants.mjs` and `themes-final.mjs`. If those examples change, regenerate only the relevant vectors with `node refresh-vectors.mjs THEME_KEY`, then run the test suite. This preserves original quotation ranges. The old `build.mjs` is retained as the previous summary-based implementation; it is not the current build command.

Source: https://docs.google.com/spreadsheets/d/1Ss2yzFqGGAvWyg8HjbOVgXXltR3t1jMTXaKGvnX765A/edit

`korean-half.json` stores 62 complete English-to-Korean translations and 22 translated connection phrases. `korean-third-ja.json` adds 31 Japanese-to-Korean translations and 15 translated connection phrases. Each stores the exact source body it was reviewed against. `translation-data.mjs` checks the per-language selection against the current display order, including the existing Hanguk leading-record order. A changed source body fails the build until its translation is reviewed again. Generated `korean-account-translations.js` overrides only display text and language; `original-accounts.js` and the sheet snapshot keep the originals. Translated semantic ranges retain `originalText` for provenance. Tests validate all 93 translations, 105 display ranges, original quotes and 63 meaning comparisons.

### Step 1 세부 강조

`keyword-focus.json`은 기존 워크숍 연결 가운데 의미가 넓은 묶음을 더 좁힙니다. 각 항목의 `workshop`과 `matches`는 화면에 쓰이는 정확한 구절입니다. `build-originals.mjs`가 기존 연결에 속하는지, 중복·누락이 없는지 확인한 뒤 `original-connections.js`의 `focus`로 출력합니다. 별도 정의가 없는 연결은 기존의 작은 묶음을 유지합니다. Step 2 의미 벡터나 인용 범위는 변경하지 않습니다.
