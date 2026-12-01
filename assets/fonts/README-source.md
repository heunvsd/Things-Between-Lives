# Source fonts

Downloaded from Adobe’s official repositories on 2026-12-01:

- `SourceSans3-Regular.woff2`: https://github.com/adobe-fonts/source-sans (WOFF2/OTF)
- `SourceHanSansJP-Regular.woff`, `SourceHanSansCN-Regular.woff`, `SourceHanSansTW-Regular.woff`: https://github.com/adobe-fonts/source-han-sans (SubsetOTF/JP, CN, TW). Official region-specific Regular OTF files wrapped as WOFF with fontTools; glyphs and metrics unchanged.

Source Sans 3 supplies Latin characters inside Japanese/Chinese passages; Source Han Sans supplies CJK characters. Japanese uses JP, simplified Chinese uses CN, traditional Chinese uses TW. All use weight 400 and tracking −0.01em. Chinese faces load only if used.

Both families are licensed under SIL Open Font License 1.1. See `SourceSans3-LICENSE.md` and `SourceHanSans-LICENSE.txt` in this directory.
