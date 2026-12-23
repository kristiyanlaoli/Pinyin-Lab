const fs=require('node:fs');
fs.mkdirSync('public/vendor',{recursive:true});
for(const [source,dest] of [
 ['node_modules/jszip/dist/jszip.min.js','jszip.min.js'],
 ['node_modules/sql.js/dist/sql-wasm.js','sql-wasm.js'],
 ['node_modules/sql.js/dist/sql-wasm.wasm','sql-wasm.wasm'],
 ['node_modules/fzstd/umd/index.js','fzstd.js']
])fs.copyFileSync(source,'public/vendor/'+dest);
const url=(process.env.PINYIN_SUPABASE_URL||'').trim().replace(/\/$/,'');
const key=(process.env.PINYIN_SUPABASE_KEY||'').trim();
if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url))throw Error('Set PINYIN_SUPABASE_URL in Vercel.');
let ok=/^sb_publishable_[A-Za-z0-9_-]+$/.test(key);try{ok=ok||JSON.parse(Buffer.from(key.split('.')[1],'base64url')).role==='anon'}catch{};
if(!ok)throw Error('Set PINYIN_SUPABASE_KEY to a publishable or legacy anon key, NOT a secret or service_role key.');
// The independent HSK deck is always available, even when the two course decks are disabled.
const hsk=JSON.parse(fs.readFileSync('public/hsk/words.json','utf8'));
if (hsk.length!==11000) throw Error('Incomplete HSK vocabulary');
for (let i=0;i<44;i++) fs.accessSync('public/hsk/audio-'+i+'.bin');
const enabled=process.env.PINYIN_PUBLISH_DEFAULT==='yes';
if(enabled){const d=JSON.parse(fs.readFileSync('public/default.json','utf8'));if(!Array.isArray(d.decks)||d.decks.length!==2||new Set(d.decks.map(x=>x.key)).size!==2||d.decks.some(x=>!/^public-[a-f0-9]{32}$/.test(x.key)||!x.cards?.length))throw Error('Prepare both public decks with tools/prepare_public_decks.py before publishing.');}
const cfg={url,key,defaultEnabled:enabled,audioBase:enabled&&process.env.PINYIN_AUDIO_READY==='yes'?url+'/storage/v1/object/public/pinyin-lab-audio/':''};
// Optional public donation links override the matching bundled profile.
const {profile}=require('../public/support.js');
const support={};
for(const [provider,name] of [['trakteer','PINYIN_TRAKTEER_URL'],['kofi','PINYIN_KOFI_URL']]){
  const raw=process.env[name]?.trim();
  if(!raw)continue;
  support[provider]=profile(provider,raw);
  if(!support[provider])throw Error('Check the public profile URL in '+name);
}
if(Object.keys(support).length)cfg.support=support;
fs.writeFileSync('public/site-config.js','window.PL_SITE = '+JSON.stringify(cfg)+';\n');
// Do not deploy the supplied course material by default, even as a hidden static asset.
if(!enabled&&fs.existsSync('public/default.json'))fs.writeFileSync('public/default.json',JSON.stringify({decks:[]}));
console.log('Static site built. Default deck '+(enabled?'enabled':'disabled (permission not confirmed)')+'.');
