const fs=require('node:fs');
const url=(process.env.PINYIN_SUPABASE_URL||'').trim().replace(/\/$/,'');
const key=(process.env.PINYIN_SUPABASE_KEY||'').trim();
if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url))throw Error('Set PINYIN_SUPABASE_URL in Vercel.');
let ok=/^sb_publishable_[A-Za-z0-9_-]+$/.test(key);try{ok=ok||JSON.parse(Buffer.from(key.split('.')[1],'base64url')).role==='anon'}catch{};
if(!ok)throw Error('Set PINYIN_SUPABASE_KEY to a publishable or legacy anon key, NOT a secret or service_role key.');
const enabled=process.env.PINYIN_PUBLISH_DEFAULT==='yes';
const cfg={url,key,defaultEnabled:enabled,audioBase:enabled&&process.env.PINYIN_AUDIO_READY==='yes'?url+'/storage/v1/object/public/pinyin-lab-audio/default/':''};
fs.writeFileSync('public/site-config.js','window.PL_SITE = '+JSON.stringify(cfg)+';\n');
// Do not deploy the supplied course material by default, even as a hidden static asset.
if(!enabled&&fs.existsSync('public/default.json'))fs.writeFileSync('public/default.json',JSON.stringify({cards:[],invalid:[],noaudio:0}));
console.log('Static site built. Default deck '+(enabled?'enabled':'disabled (permission not confirmed)')+'.');
