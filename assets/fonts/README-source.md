# Source fonts

Downloaded from Adobe’s official repositories on 2026-12-01:

- `SourceSans3-Regular.woff2`: https://github.com/adobe-fonts/source-sans (WOFF2/OTF)
- `SourceHanSansJP-Regular.woff`, `SourceHanSansCN-Regular.woff`, `SourceHanSansTW-Regular.woff`: https://github.com/adobe-fonts/source-han-sans (SubsetOTF/JP, CN, TW). Official region-specific Regular OTF files wrapped as WOFF with fontTools; glyphs and metrics unchanged.

Source Sans 3 supplies Latin characters inside Japanese/Chinese passages; Source Han Sans supplies CJK characters. Japanese uses JP, simplified Chinese uses CN, traditional Chinese uses TW. All use weight 400 and tracking −0.01em. Chinese faces load only if used.

Both families are licensed under SIL Open Font License 1.1. See `SourceSans3-LICENSE.md` and `SourceHanSans-LICENSE.txt` in this directory.

## Archived sans-serif landing typography (2026-12-10)

- `HelveticaNeueLTPro-Roman.woff`: user-supplied Downloads/Helvetica Neue LT Pro 55 Roman/Helvetica Neue LT Pro 55 Roman.otf. Family Helvetica Neue LT Pro, style 55 Roman; PostScript HelveticaNeueLTPro-Roman.
- `SandollGothicNeo1Unicode-Regular.woff`: the user's local SandollCloud face Sandoll GothicNeo1Unicode, style 04Rg; PostScript SDGothicNeoaUni-dRg.

Both are WOFF wrappers generated with fontTools, retaining original glyphs and metrics. That version uses weight 400 and tracking −0.01em throughout, including navigation and the input placeholder. Responsive inline variants retain their existing relative tracking adjustments. These supplied fonts retain their original licenses; the OFL notice above applies only to the Source families. Older font assets remain for archived versions.

## Restored serif landing typography (2026-12-10)

- Korean: `NotoSerifKR-Medium.woff`, Noto Serif KR Medium, weight 500 (existing project asset).
- English: Joly Text Regular, weight 400, delivered by the user-provided Adobe Fonts web project https://use.typekit.net/kku2qxq.css. The same project supplies genuine Regular Italic (400), Bold (700), and Bold Italic (700). The landing remains upright; no simulated italic or bold is required.
- Japanese and Chinese retain Source Sans 3 / Source Han Sans at weight 400.
- Tracking remains −0.01em. Font sizes, leading, paragraph surfaces, and responsive rules are unchanged.
