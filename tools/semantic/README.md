# Reviewed semantic groups

These files maintain the reviewed excerpts in `../../semantic-themes.json`. They are development tools; the deployed site does not need Node or an API key.

```sh
cd tools/semantic
npm install
npm run build
npm test
```

The first run downloads the public multilingual MiniLM q8 model to `model-cache/`. Set `SEMANTIC_MODEL_CACHE` to reuse another model cache. Cache files and `node_modules` must not be committed.

`themes.mjs` contains Hanguk and Haein’s existing groups; `themes-participants.mjs` adds the other ten participants who have source records. The builder preserves the previously reviewed Hanguk/Haein vectors, validates every excerpt against its participant’s unchanged source text, and generates the new groups’ embeddings. Add real source records before adding groups for participants without records. Product descriptions and unavailable video speech are not treated as personal experiences.

The tests cover 54 Korean/English paraphrases, conflicting or unrelated intentions, close competing meanings, missing participant records, quotation provenance and input offsets. An ambiguous input may intentionally remain unmatched. These are representative checks, not a guarantee that a small sentence model understands every intention.
