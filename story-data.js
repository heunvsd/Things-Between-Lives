// Decode Book and Object Map from the same included sources and ranges.
(() => {
  'use strict';
  const owner='owner';
  function chapterData(person) {
    const chapter=window.BOOK_INDEX[person.id];
    const result = new Map([[owner, {id:owner, name:person.name, lang:'ko', parts:person.original, number:1, sources:[]}]]);
    const unique = new Map();
    for (const [key,lengths] of Object.entries(chapter.records)) {
      const source = window.ORIGINAL_ACCOUNTS[key], text=source.text[0];
      if (!source.included || source.owner!==person.name) continue;
      // Identical transcriptions share a single story, but retain both sources.
      if (unique.has(text)) {
        unique.get(text).sources.push(source);
        continue;
      }
      let pos=0;
      const parts=lengths.map(n=>{
        if (!n) return '';
        const part=text.slice(pos,pos+n);
        pos+=n+1;
        return part;
      });
      const entry = {id:+key, name:source.author, lang:source.language, number:result.size+1, parts, sources:[source]};
      unique.set(text,entry);
      result.set(+key,entry);
    }
    const meanings = new Map();
    for(const [key,group] of Object.entries(chapter.links)) {
      const ids=[...new Set(group.map(r=>r[0]))].filter(id=>result.has(id));
      if(ids.length<2) continue;
      meanings.set(key,ids);
      for(const [id,section,start,end] of group) {
        const record = result.get(id);
        if(!record) continue;
        (record.marks??=[]).push({section,start,end,key});
      }
    }
    return {records:result,meanings};
  }

  // Only the printed words change. Keep original records and link objects
  // intact for ranking in the map and for the reader's path through the book.
  window.readingText=function(record,links=record.marks||[]) {
    const ko = document.documentElement.dataset.reading==='ko' && window.READING_KO[record.id];
    if(!ko) return {parts:record.parts, lang:record.lang, marks:links};
    const marks=links.map(link=>{
      const {section,start,end}=link;
      const phrase=ko.phrases[record.parts[section].slice(start,end)];
      const at=ko.parts[section].indexOf(phrase);
      return {...link, original:link, phrase, start:at, end:at+phrase.length};
    });
    return {parts:ko.parts,lang:'ko',marks,title:ko.title};
  };

  window.chapterData=chapterData;
})();
