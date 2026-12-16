// Decode Book and Object Map from the same included sources and ranges.
(() => {
  'use strict';
  const owner='owner';
  function chapterData(person,expanded=false) {
    const chapter=window.BOOK_INDEX[person.id];
    const result = new Map([[owner, {id:owner, name:person.name, lang:'ko', parts:person.original, number:1, sources:[]}]]);
    const unique = new Map(),aliases=new Map(),variants=new Map();
    for (const [key,lengths] of Object.entries(chapter.records)) {
      const source = window.ORIGINAL_ACCOUNTS[key], text=source.text[0];
      if (!source.included || source.owner!==person.name) continue;
      const narrative=expanded ? window.WEB_STORIES[key] : null;
      const first=unique.get(text);
      // One transcript can have two distinct edits. Fold it only in the
      // excerpt edition, retaining both citations and a stable route.
      if (first && first.narrative?.text===narrative?.text) {
        first.sources.push(source);
        aliases.set(+key,first.id);
        continue;
      }
      let pos=0;
      const parts=lengths.map(n=>{
        if (!n) return '';
        const part=text.slice(pos,pos+n);
        pos+=n+1;
        return part;
      });
      const entry = {id:+key, name:source.author, lang:source.language, number:result.size+1, parts, sources:[source],narrative};
      if(first) {
        entry.variantOf=first.id;
        if(!variants.has(first.id))variants.set(first.id,[]);
        variants.get(first.id).push(entry.id);
      } else unique.set(text,entry);
      result.set(+key,entry);
    }
    const meanings = new Map();
    for(const [key,group] of Object.entries(chapter.links)) {
      const ranges=group.flatMap(([id,...rest])=>[id,...(variants.get(id)||[])].map(i=>[i,...rest]));
      const ids=[...new Set(ranges.map(r=>r[0]))].filter(id=>result.has(id));
      if(ids.length<2) continue;
      meanings.set(key,ids);
      for(const [id,section,start,end] of ranges) {
        const record = result.get(id);
        if(!record) continue;
        (record.marks??=[]).push({section,start,end,key});
      }
    }
    return {records:result,meanings,aliases};
  }

  // Only the printed words change. Keep original records and link objects
  // intact for ranking in the map and for the reader's path through the book.
  window.readingText=function(record,links=record.marks||[]) {
    if(record.narrative) {
      const {text,phrases}=record.narrative;
      const parts=text.split('\n\n');
      const marks=links.map(link=>{
        const original=record.parts[link.section].slice(link.start,link.end);
        const phrase=phrases?.[original]||original;
        const section=parts[link.section].includes(phrase) ? link.section : parts.findIndex(t=>t.includes(phrase));
        if(section<0)throw Error('Missing narrative anchor '+record.id+' / '+phrase);
        const start=parts[section].indexOf(phrase);
        return {...link,original:link,phrase,section,start,end:start+phrase.length};
      });
      return {parts,lang:record.lang,marks};
    }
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
