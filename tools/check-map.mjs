import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
const window = {};
for (const file of ['participants','original-accounts','book-index','story-data','map-relations','surface-colors']) {
  runInNewContext(readFileSync(file+'.js','utf8'),{window},{filename:file+'.js'});
}
const chapters = window.WORKSHOP_PARTICIPANTS.map(person=>({person,...window.chapterData(person)}));
const {groups,index} = window.mapRelations(chapters);
let total=0, anchors=0;
for(const {person,records} of chapters) {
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
    for(const mark of item.links) {
      assert.equal(parts[mark.section].slice(mark.start,mark.end),mark.phrase);
      assert(groups.get(mark.theme).some(m=>m.chapter!==person.id));
      anchors++;
    }
  }
}
assert.equal(total,Object.values(window.ORIGINAL_ACCOUNTS).filter(a=>a.included).length);
const reached=new Set([1]);
for(let i=0;i<chapters.length;i++) for(const group of groups.values())
  if(group.some(m=>reached.has(m.chapter)))group.forEach(m=>reached.add(m.chapter));
assert.equal(reached.size,chapters.length);
console.log({chapters:chapters.length,sources:total,stories:index.size,groups:groups.size,anchors});
