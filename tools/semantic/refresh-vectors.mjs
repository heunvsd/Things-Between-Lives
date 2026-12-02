// Refresh only requested intention definitions; original quotations stay intact.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pipeline,env} from '@huggingface/transformers';
import {definitions} from './themes.mjs';
import {participantDefinitions} from './themes-participants.mjs';
import {finalDefinitions} from './themes-final.mjs';
const keys=process.argv.slice(2);
assert(keys.length,'Pass the theme keys whose interpretation examples changed.');
const path=new URL('../../semantic-themes.json',import.meta.url);
const themes=JSON.parse(fs.readFileSync(path));
env.cacheDir=process.env.SEMANTIC_MODEL_CACHE||new URL('./model-cache',import.meta.url).pathname;
const embed=await pipeline('feature-extraction','Xenova/paraphrase-multilingual-MiniLM-L12-v2',{dtype:'q8',device:'cpu',session_options:{intraOpNumThreads:1,interOpNumThreads:1}});
for(const key of keys){
 const def=[...definitions,...participantDefinitions,...finalDefinitions].find(d=>d.key===key);
 assert(def,'Unknown theme: '+key);
 let theme=themes.find(t=>t.key===key);
 if(!theme){theme={key:def.key,person:def.person,label:def.label,color:def.color,ranges:[]};themes.push(theme)}
 const vectors=(await embed([...def.positive,...def.negative],{pooling:'mean',normalize:true})).tolist();
 theme.positiveVectors=vectors.slice(0,def.positive.length);
 theme.negativeVectors=vectors.slice(def.positive.length);
}
await embed.dispose();
fs.writeFileSync(path,JSON.stringify(themes));
console.log('Updated interpretation vectors: '+keys.join(', '));
