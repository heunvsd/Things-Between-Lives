import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
const window = {};
const document={documentElement:{dataset:{reading:'ko'}}};
for (const file of ['participants','original-accounts','web-stories','book-index','story-data','reading-ko','map-relations','surface-colors']) {
  runInNewContext(readFileSync(file+'.js','utf8'),{window,document},{filename:file+'.js'});
}
const chapters = window.WORKSHOP_PARTICIPANTS.map(person=>({person,...window.chapterData(person)}));
const {groups,index,matches} = window.mapRelations(chapters);
let total=0, anchors=0;
for(const {person,records,meanings} of chapters) {
  const available=new Set(['owner']);
  for(const id of available) {
    for(const mark of records.get(id).marks||[])
      for(const dest of meanings.get(mark.key)) available.add(dest);
  }
  assert.equal(available.size,records.size,'Missing Book link in '+person.object);
  assert(window.SiteColors.pointColors[person.id]);
  assert(index.get('p'+person.id).links.length, 'Disconnected owner: '+person.id);
  for(const {id,parts,sources} of records.values()) {
    for(const source of sources) {
      assert(source.included && source.owner===person.name);
      assert.equal(parts.filter(Boolean).join(' '),source.text[0]);
      total++;
    }
    const item=index.get(id==='owner'?'p'+person.id:id);
    assert.equal(item.chapter,person.id);
    // Each language must reach the same story via the same meaning.
    // A translated phrase may occupy a different position in the sentence.
    for(const links of [item.record.marks||[],item.links]) {
      const view=window.readingText(item.record,links);
      assert.equal(view.lang,'ko','Missing translation for '+id);
      assert.equal(view.marks.length,links.length);
      const occupied=[0,0,0];
      for(const m of [...view.marks].sort((a,b)=>a.start-b.start)) {
        const text=view.parts[m.section];
        assert(m.start>=occupied[m.section]&&m.end>m.start&&m.end<=text.length,'Invalid translated link for '+id);
        occupied[m.section]=m.end;
        if(m.original) {
          assert.equal(text.slice(m.start,m.end),m.phrase);
          assert.equal(text.lastIndexOf(m.phrase),m.start,'Ambiguous translated link for '+id);
        }
      }
    }
    const ko=window.READING_KO[id];
    if(ko) {
      assert.notEqual(item.record.lang,'ko');
      for(let i=0;i<3;i++) assert.equal(Boolean(parts[i]),Boolean(ko.parts[i]));
      let prev=[0,0];
      for(const pair of ko.experience||[]) {
        assert(pair[0]>prev[0]&&pair[0]<parts[2].length);
        assert(pair[1]>prev[1]&&pair[1]<ko.parts[2].length);
        prev=pair;
      }
    }
    for(const mark of item.links) {
      assert.equal(parts[mark.section].slice(mark.start,mark.end),mark.phrase);
      const best=matches.get(mark)[0].mark;
      assert(groups.get(mark.theme).includes(best));
      assert.notEqual(best.chapter,person.id);
      assert(matches.get(mark).every(candidate=>candidate.mark.chapter!==person.id));
      anchors++;
    }
  }
}
assert.equal(matches.size,anchors);
const tea=index.get('p13').links.find(m=>m.phrase.includes('홍차 향'));
assert.equal(matches.get(tea)[0].mark.id,52);
assert.equal(total,Object.values(window.ORIGINAL_ACCOUNTS).filter(a=>a.included).length);
const reached=new Set([1]);
for(let i=0;i<chapters.length;i++) for(const group of groups.values())
  if(group.some(m=>reached.has(m.chapter)))group.forEach(m=>reached.add(m.chapter));
assert.equal(reached.size,chapters.length);
console.log({chapters:chapters.length,sources:total,stories:index.size,groups:groups.size,anchors,translated:Object.keys(window.READING_KO).length});

// Check the long edition against the same source IDs in both readers.
document.documentElement.dataset.reading='narrative';
const longChapters=window.WORKSHOP_PARTICIPANTS.map(person=>({person,...window.chapterData(person,true)}));
const longMap=window.mapRelations(longChapters);
const published=Object.keys(window.ORIGINAL_ACCOUNTS).filter(id=>window.ORIGINAL_ACCOUNTS[id].included);
assert.deepEqual(Object.keys(window.WEB_STORIES),published);
assert.equal(longMap.index.size,published.length+longChapters.length);
for(const chapter of longChapters){
  const reached=new Set(['owner']);
  for(const id of reached){
    const record=chapter.records.get(id);
    for(const m of record.marks||[])for(const dest of chapter.meanings.get(m.key))reached.add(dest);
    if(id==='owner')continue;
    const item=longMap.index.get(id);
    assert.equal(record.sources.length,1);
    assert(record.narrative.notice);
    for(const links of [record.marks||[],item.links]){
      const {parts,marks}=window.readingText(record,links);
      assert.equal(parts.join('\n\n'),window.WEB_STORIES[id].text);
      const ends=[0,0,0];
      for(const m of marks.sort((a,b)=>a.start-b.start)){
        assert(m.start>=ends[m.section]&&m.end>m.start,'Overlapping narrative anchors in '+id);
        assert.equal(parts[m.section].slice(m.start,m.end),m.phrase);
        ends[m.section]=m.end;
      }
    }
    for(const link of item.links)assert.notEqual(longMap.matches.get(link)[0].mark.chapter,item.chapter);
  }
  assert.equal(reached.size,chapter.records.size,'Unreachable narrative in '+chapter.person.object);
}
console.log({narratives:published.length,mapLinks:longMap.matches.size});
