'use strict';
// Portable deck storage is separated by the same identity namespace as progress.
const WebDecks=(()=>{
 let dbPromise,defaultPromise,pending=new Map();
 const idre=/^[a-f0-9]{32}$/i;
 const AUDIO=/^data:audio\/(?:mpeg|mp3|ogg|wav|x-wav|mp4|aac|flac|webm|x-m4a);base64,[A-Za-z0-9+/=\r\n]+$/i;
 const clean=(x,n)=>String(x??'').slice(0,n);
 function normalize(b){
  if(b?.format!=='pinyin-lab-deck-v1'||!(idre.test(b.key)||(b.key==='default'&&window.PL_SITE?.defaultEnabled===false))||!Array.isArray(b.cards)||!b.cards.length||b.cards.length>50000)throw Error('Invalid .pldeck file. Use the included APKG converter.');
  const seen=new Set();const seq=x=>{if(!Array.isArray(x)||!x.length||x.length>120)throw Error('Invalid Pinyin syllables');return x.map(z=>{if(typeof z?.s!=='string'||! /^[a-züê0-9]{1,24}$/i.test(z.s)||!Number.isInteger(z.t)||z.t<1||z.t>5)throw Error('Invalid tone');return {s:z.s,t:z.t}})};
  const cards=b.cards.map(c=>{const uid=clean(c.uid,128),hanzi=clean(c.hanzi,500);if(!uid||!hanzi||seen.has(uid)||!Array.isArray(c.variants)||!c.variants.length||c.variants.length>64)throw Error('Invalid or duplicate card');seen.add(uid);return {uid,id:clean(c.id,128),hanzi,pinyin:clean(c.pinyin,1000),meaning:clean(c.meaning,12000),examples:clean(c.examples,24000),book:clean(c.book,40)||'Other',lesson:clean(c.lesson,40)||'Other',variants:c.variants.map(v=>({original:seq(v.original),spoken:seq(v.spoken)})),audio:typeof c.audio==='string'&&c.audio.length<45000000&&AUDIO.test(c.audio)?c.audio:null}});
  return {format:b.format,key:b.key.toLowerCase(),name:clean(b.name,100)||'Imported deck',cards,invalid:[],noaudio:cards.filter(c=>!c.audio).length};
 }
 function db(){if(!dbPromise)dbPromise=new Promise((res,rej)=>{const r=indexedDB.open(Identity.key('pinyin-lab-web-decks'),1);r.onupgradeneeded=()=>r.result.createObjectStore('decks',{keyPath:'key'});r.onsuccess=()=>res(r.result);r.onerror=()=>{dbPromise=null;rej(r.error)}});return dbPromise;}
 async function op(method,arg){const d=await db();return new Promise((res,rej)=>{const t=d.transaction('decks',['put','delete'].includes(method)?'readwrite':'readonly');const r=t.objectStore('decks')[method](arg);t.oncomplete=()=>res(r.result);t.onabort=()=>rej(t.error||Error('Deck storage failed'));t.onerror=()=>{};});}
 async function defaultDeck(){if(window.PL_SITE?.defaultEnabled===false)return null;if(!defaultPromise)defaultPromise=fetch('./default.json').then(async r=>{if(!r.ok)throw Error('Default deck unavailable');const d=await r.json();const base=window.PL_SITE?.audioBase||'';return {...d,key:'default',name:'Modern Chinese',cards:d.cards.map(c=>({...c,audio:c.audio&&base?base+encodeURIComponent(c.uid)+'.mp3':null})),noaudio:d.cards.filter(c=>!c.audio||!base).length};}).catch(e=>{defaultPromise=null;throw e});return defaultPromise;}
 const summary=d=>({key:d.key,name:d.name,count:d.cards.length,invalid:d.invalid?.length||0,noaudio:d.noaudio});
 async function get(key){if(key==='default'&&window.PL_SITE?.defaultEnabled!==false)return defaultDeck();return op('get',key);}
 async function route(path,body){const u=new URL(path,'https://pinyin.invalid'),key=u.searchParams.get('deck');switch(u.pathname){
 case '/api/decks':{const d=await defaultDeck();return {decks:[...(d&&d.cards.length?[summary(d)]:[]),...(await op('getAll')).map(summary)]};}
 case '/api/cards':{const d=await get(key);if(!d)throw Error('Deck not available on this device');return d;}
 case '/api/inspect':{if(!(body instanceof Blob)||body.size>600*1024*1024)throw Error('Choose a .pldeck file below 600 MB');let d;try{d=normalize(JSON.parse(await body.text()))}catch(e){throw Error('Cannot read portable deck: '+e.message)}pending.set(d.key,d);return {key:d.key,models:[],name:d.name};}
 case '/api/preview':{const d=pending.get(body.key);if(!d)throw Error('Analyze the file first');return {count:d.cards.length,noaudio:d.noaudio,invalid:[],sample:d.cards.slice(0,3)};}
 case '/api/import':{const d=pending.get(body.key);if(!d)throw Error('Analyze the file first');if(await get(d.key))throw Error('This deck already exists. Delete the local copy before reimporting.');await op('put',{...d,name:clean(body.name,100)||d.name});pending.delete(d.key);return {count:d.cards.length};}
 case '/api/delete':{if(pending.has(body.key)){pending.delete(body.key);return {ok:true}}if(!idre.test(body.key)&&!(body.key==='default'&&window.PL_SITE?.defaultEnabled===false))throw Error('Cannot delete default deck');await op('delete',body.key);return {ok:true};}
 default:throw Error('Unknown deck action');}}
 return {route,get,put:async d=>op('put',normalize(d)),normalize,list:async()=>op('getAll')};
})();
