import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const root=new URL('../../',import.meta.url).pathname;
const c={window:{}};vm.createContext(c);
for(const file of ['participants.js','all-source-data.js','connections.js','participant-connections.js'])vm.runInContext(fs.readFileSync(root+file,'utf8'),c);
const sheet=JSON.parse(fs.readFileSync(new URL('./original-sheet.json',import.meta.url)));
const matches=JSON.parse(fs.readFileSync(new URL('./original-matches.json',import.meta.url)));
const langs={'한국어':'ko','영어':'en','일본어':'ja','독일어':'de','중국어':'zh-Hans','중국어(간체)':'zh-Hans','중국어(번체)':'zh-Hant'};
const accounts=Object.fromEntries(sheet.values.slice(1).map((row,i)=>{
 const old=c.window.ACCOUNT_ROWS[i];assert.equal(old[1],row[0]);assert.equal(old[7],row[6]);assert(langs[row[9]]);
 return [old[0],{sheetRow:i+2,owner:row[0],object:row[1],title:row[8],author:row[7],language:langs[row[9]],text:row.slice(3,6).map(s=>s||''),url:row[6],status:row[10],note:row[11]||'',verifiedUrl:row[12]||''}];
}));
const themes=JSON.parse(fs.readFileSync(root+'semantic-themes.json'));
const grouped=new Map();
for(const [person,key,base,rawId,section,text] of matches){
 const source=String(rawId),record=accounts[source];assert.equal(record.owner,c.window.WORKSHOP_PARTICIPANTS.find(p=>p.id===person).name);
 const start=record.text[section].indexOf(text);assert(start>=0&&text.length>0,'Not an exact original excerpt: '+source+' '+text);
 const theme=themes.find(t=>t.person===person&&t.key===key);assert(theme,'Unknown semantic group '+key);
 if(!grouped.has(person+':'+key))grouped.set(person+':'+key,[]);
 grouped.get(person+':'+key).push({source,section,start,end:start+text.length,text});
}
for(const theme of themes)theme.ranges=grouped.get(theme.person+':'+theme.key)||[];
// Empty groups keep their vectors for future source updates but cannot produce a match.
const connections=Object.fromEntries(Object.entries(c.window.PARTICIPANT_CONNECTIONS).map(([person,groups])=>[person,groups.map(g=>{
 const selected=matches.filter(m=>m[0]===Number(person)&&m[2]===g.id);
 const byPart=new Map();
 for(const [, , ,id,section,text]of selected){const k=id+':'+section;if(!byPart.has(k))byPart.set(k,{source:String(id),section,phrases:[]});byPart.get(k).phrases.push(text)}
 return {...g,matches:[...byPart.values()]};
}).filter(g=>g.matches.length)]));
fs.writeFileSync(root+'original-accounts.js','// Exact supplied sheet excerpts; blanks are never replaced by summaries.\nwindow.ORIGINAL_ACCOUNTS = '+JSON.stringify(accounts,null,2)+';\n');
fs.writeFileSync(root+'original-connections.js','// Reviewed connections to exact original-language excerpts.\nwindow.ORIGINAL_CONNECTIONS = '+JSON.stringify(connections,null,2)+';\n');
fs.writeFileSync(root+'semantic-themes.json',JSON.stringify(themes));
console.log(JSON.stringify({records:Object.keys(accounts).length,withExcerpts:Object.values(accounts).filter(r=>r.text.some(Boolean)).length,activeThemes:themes.filter(t=>t.ranges.length).length,ranges:matches.length}));
