// Decode Book and Object Map from the same included sources and ranges.
(() => {
  'use strict';
  const owner='owner';
  function chapterData(person) {
    const chapter=window.BOOK_INDEX[person.id];
    const result = new Map([[owner, {id:owner, name:person.name, lang:'ko', parts:person.original, number:1, sources:[]}]]);
    const unique = new Map(),aliases=new Map(),variants=new Map();
    for (const [key,lengths] of Object.entries(chapter.records)) {
      const source = window.ORIGINAL_ACCOUNTS[key], text=source.text[0];
      if (!source.included || source.owner!==person.name) continue;
      const narrative=window.WEB_STORIES[key];
      const first=unique.get(text);
      // Two full stories can share a source excerpt. Keep both IDs in either language.
      if (first && first.narrative.text===narrative.text) {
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
    if(!record.narrative) return {parts:record.parts,lang:record.lang,marks:links};
    const ko=document.documentElement.dataset.reading==='ko' && window.READING_KO[record.id];
    const source=record.narrative.text.split('\n\n');
    const parts=ko ? ko.text.split('\n\n') : source;
    const marks=links.map(link=>{
      const original=record.parts[link.section].slice(link.start,link.end);
      // A phrase can move between sections in the full text. Locate it
      // there first so a repeated Korean expression links the same sentence.
      const full=record.narrative.phrases?.[original]||original;
      const section=source[link.section].includes(full) ? link.section : source.findIndex(t=>t.includes(full));
      const phrase=ko ? ko.phrases[original] : full;
      const start=parts[section]?.indexOf(phrase)??-1;
      if(!phrase||start<0)throw Error('Missing narrative anchor '+record.id+' / '+original);
      return {...link,original:link,phrase,section,start,end:start+phrase.length};
    });
    return {parts,lang:ko?'ko':record.lang,marks,title:ko?.title};
  };

  window.chapterData=chapterData;
})();
