import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {finalAccounts} from './source-text.mjs';
import {koreanOverrides} from './translation-data.mjs';
const root=new URL('../../',import.meta.url).pathname;
const c={window:{}};vm.createContext(c);
for(const file of ['participants.js','all-source-data.js','connections.js','participant-connections.js'])vm.runInContext(fs.readFileSync(root+file,'utf8'),c);
const sheet=JSON.parse(fs.readFileSync(new URL('./final-sheet.json',import.meta.url)));
const matches=JSON.parse(fs.readFileSync(new URL('./final-matches.json',import.meta.url)));
const accounts=finalAccounts(sheet,c.window.WORKSHOP_PARTICIPANTS);
const translations={...JSON.parse(fs.readFileSync(new URL('./korean-half.json',import.meta.url))),...JSON.parse(fs.readFileSync(new URL('./korean-third-ja.json',import.meta.url)))};
const korean=koreanOverrides(accounts,translations,c.window.WORKSHOP_PARTICIPANTS);
const supplemental=JSON.parse(fs.readFileSync(new URL('./final-workshop-connections.json',import.meta.url)));
const themes=JSON.parse(fs.readFileSync(root+'semantic-themes.json'));
const grouped=new Map();
const displayMatches=[];
for(const [person,key,base,rawId,section,text] of matches){
 const source=String(rawId),record=accounts[source];assert.equal(record.owner,c.window.WORKSHOP_PARTICIPANTS.find(p=>p.id===person).name);
 assert(record.included,'Cannot connect an unconfirmed body: '+source);
 assert(record.text[section].includes(text)&&text.length>0,'Not an exact original excerpt: '+source+' '+text);
 const shown=(korean[source]||record).text[section];
 const displayText=korean[source]?translations[source].phrases[text]:text;
 assert(displayText&&shown.includes(displayText),'Missing translated connection: '+source+' '+text);
 const start=shown.indexOf(displayText);
 displayMatches.push([person,key,base,rawId,section,displayText]);
 const theme=themes.find(t=>t.person===person&&t.key===key);assert(theme,'Unknown semantic group '+key);
 if(!grouped.has(person+':'+key))grouped.set(person+':'+key,[]);
 grouped.get(person+':'+key).push({source,section,start,end:start+displayText.length,text:displayText,...(korean[source]?{originalText:text}:{})});
}
for(const theme of themes)theme.ranges=grouped.get(theme.person+':'+theme.key)||[];
// Empty groups keep their vectors for future source updates but cannot produce a match.
const workshopGroups={...c.window.PARTICIPANT_CONNECTIONS,...supplemental};
const connections=Object.fromEntries(Object.entries(workshopGroups).map(([person,groups])=>[person,groups.map(g=>{
 for(const phrase of g.source.ko)assert(c.window.WORKSHOP_PARTICIPANTS.find(p=>p.id===Number(person)).original.join(' ').includes(phrase));
 const selected=displayMatches.filter(m=>m[0]===Number(person)&&m[2]===g.id);
 const byPart=new Map();
 for(const [, , ,id,section,text]of selected){const k=id+':'+section;if(!byPart.has(k))byPart.set(k,{source:String(id),section,phrases:[]});byPart.get(k).phrases.push(text)}
 return {...g,matches:[...byPart.values()]};
}).filter(g=>g.matches.length)]));
fs.writeFileSync(root+'original-accounts.js','// Supplied final originals, joined without editorial omission markers. Unconfirmed bodies remain archived but hidden.\nwindow.ORIGINAL_ACCOUNTS = '+JSON.stringify(accounts,null,2)+';\n');
fs.writeFileSync(root+'korean-account-translations.js','// Korean display translations; English and Japanese originals stay in ORIGINAL_ACCOUNTS.\nwindow.ACCOUNT_KOREAN = '+JSON.stringify(korean,null,2)+';\n');
fs.writeFileSync(root+'original-connections.js','// Reviewed connections to original text or its Korean display translation.\nwindow.ORIGINAL_CONNECTIONS = '+JSON.stringify(connections,null,2)+';\n');
fs.writeFileSync(root+'semantic-themes.json',JSON.stringify(themes));
console.log(JSON.stringify({records:Object.keys(accounts).length,included:Object.values(accounts).filter(r=>r.included).length,translated:Object.keys(korean).length,activeThemes:themes.filter(t=>t.ranges.length).length,ranges:matches.length}));
