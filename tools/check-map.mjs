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
    const record=item.record;
    const translation=window.READING_KO[id];
    assert.equal(Boolean(translation),record.lang!=='ko','Check translation for '+id);
    if(translation)assert.doesNotMatch(translation.text,/<\/?k\d|\uFFFD/,'Invalid translation '+id);
    if(id!=='owner') {
      assert.equal(sources.length,1);
      assert(record.narrative.notice);
      assert.equal(record.narrative.text,window.WEB_STORIES[id].text);
    }
    // Switching languages changes the printed words, never the story or its destinations.
    const sections=new Map();
    for(const mode of ['original','ko']) {
      document.documentElement.dataset.reading=mode;
      const edition=mode==='ko'&&translation || record.narrative;
      for(const links of [record.marks||[],item.links]) {
        const view=window.readingText(record,links);
        assert.equal(view.lang,mode==='ko'?'ko':record.lang);
        assert.equal(view.parts.length,3);
        if(edition) {
          assert.equal(view.parts.join('\n\n'),edition.text);
          assert(view.parts.every(t=>t.trim()));
          if(mode==='ko')assert(view.parts.every(t=>/[가-힣]/u.test(t)),'Check Korean text '+id);
        } else assert.deepEqual(view.parts,parts);
        assert.equal(view.marks.length,links.length);
        const occupied=[0,0,0];
        for(const m of [...view.marks].sort((a,b)=>a.start-b.start)) {
          const text=view.parts[m.section];
          assert(m.start>=occupied[m.section]&&m.end>m.start&&m.end<=text.length,'Invalid '+mode+' link for '+id);
          occupied[m.section]=m.end;
          if(m.original) {
            assert(links.includes(m.original));
            if(mode==='original')sections.set(m.original,m.section);
            else assert.equal(m.section,sections.get(m.original),'Wrong section in '+id);
            assert.equal(text.slice(m.start,m.end),m.phrase);
          }
        }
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
const published=Object.keys(window.ORIGINAL_ACCOUNTS).filter(id=>window.ORIGINAL_ACCOUNTS[id].included);
assert.deepEqual(Object.keys(window.WEB_STORIES),published);
assert.deepEqual(Object.keys(window.READING_KO),published.filter(id=>window.ORIGINAL_ACCOUNTS[id].language!=='ko'));
assert.equal(total,published.length);
assert.equal(index.size,published.length+chapters.length);
const reached=new Set([1]);
for(let i=0;i<chapters.length;i++) for(const group of groups.values())
  if(group.some(m=>reached.has(m.chapter)))group.forEach(m=>reached.add(m.chapter));
assert.equal(reached.size,chapters.length);
console.log({chapters:chapters.length,sources:total,stories:index.size,groups:groups.size,anchors,translated:Object.keys(window.READING_KO).length});
