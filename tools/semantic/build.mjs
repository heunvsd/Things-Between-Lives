import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {pipeline,env} from '@huggingface/transformers';
import {definitions} from './themes.mjs';
import {participantDefinitions} from './themes-participants.mjs';
const root=new URL('../../',import.meta.url).pathname,c={window:{}};vm.createContext(c);
for(const f of ['participants.js','all-source-data.js','all-translations.js','account-languages.js','connections.js','participant-connections.js'])vm.runInContext(fs.readFileSync(root+f,'utf8'),c);
const w=c.window,previous=JSON.parse(fs.readFileSync(root+'semantic-themes.json'));
env.cacheDir=process.env.SEMANTIC_MODEL_CACHE||new URL('./model-cache',import.meta.url).pathname;
const embed=await pipeline('feature-extraction','Xenova/paraphrase-multilingual-MiniLM-L12-v2',{dtype:'q8',device:'cpu',session_options:{intraOpNumThreads:1,interOpNumThreads:1}});
const output=[];
for(const def of [...definitions,...participantDefinitions]){
 const person=w.WORKSHOP_PARTICIPANTS.find(p=>p.id===def.person);
 const base=(w.PARTICIPANT_CONNECTIONS[def.person]||[]).find(x=>x.id===def.base);
 const matches=def.matches?def.matches.map(([source,section,ko,en])=>({source,section,ko:[ko],en:[en]})):base.matches.filter(x=>!def.sources||def.sources.includes(x.source));
 const ranges=matches.flatMap(m=>{
  const row=w.ACCOUNT_ROWS.find(r=>r[0]===m.source),lang=w.ACCOUNT_LANGUAGES[m.source];
  assert.equal(row[1],person.name,'Never match another participant’s object');
  const text=lang==='ko'?row[4+m.section]:w.TRANSLATIONS.sources[m.source].text[m.section];
  return m[lang].map(phrase=>{const start=text.indexOf(phrase);assert(phrase&&start>=0,'Missing exact phrase: '+phrase);return {source:m.source,section:m.section,start,end:start+phrase.length,text:phrase};});
 });
 assert(ranges.length);
 // Keep the established Hanguk/Haein vectors exactly as reviewed.
 const existing=def.person===13||def.person===14?previous.find(t=>t.person===def.person&&t.key===def.key):null;
 const vectors=existing?null:(await embed([...def.positive,...def.negative],{pooling:'mean',normalize:true})).tolist();
 output.push({key:def.key,person:def.person,label:def.label,color:def.color,ranges,positiveVectors:existing?.positiveVectors||vectors.slice(0,def.positive.length),negativeVectors:existing?.negativeVectors||vectors.slice(def.positive.length)});
}
await embed.dispose();
fs.writeFileSync(root+'semantic-themes.json',JSON.stringify(output));
console.log(JSON.stringify({themes:output.length,people:new Set(output.map(t=>t.person)).size,ranges:output.reduce((n,t)=>n+t.ranges.length,0)}));
