'use strict';
// A single progress namespace for both scripts. Word order is frozen for this syllabus.
const HSK = (() => {
  const key = 'public-hsk-2026';
  const levels = ['1','2','3','4','5','6','7–9'];
  const sizes = [300,200,500,1000,1600,1800,5600];
  const summary = {key, name:'HSK 3.0 (2026)', count:11000, invalid:0, noaudio:4026, public:true};
  const preference = () => Identity.key('pinyin-hsk-script');
  let traditional = false;
  try { traditional = localStorage.getItem(preference()) === 'traditional'; } catch {}
  const script = () => traditional ? 'traditional' : 'simplified';
  const level = s => 'HSK ' + s;
  const unit = (deck,b,l) => (deck===key ? b : 'Book '+b)+' · Lesson '+(Number(l)||l);
  const lessonName = (b,l) => b.startsWith('HSK ') ? 'Lesson '+Number(l) : l==='Other' ? l : 'Lesson '+l;
  const seq = s => [...s.matchAll(/([a-züê]+)([1-5])/gu)].map(([,s,t])=>({s,t:Number(t)}));
  let data;
  function unpack(rows) {
    const counts = new Map(), seen = new Set(), repeated = new Set();
    const cards = rows.map(([simplified,alt,pinyin,meaning,group,recording,readings],i) => {
      const book = level(group.replace('-','–'));
      const pos = counts.get(book)||0;
      counts.set(book,pos+1);
      const lesson = String(1+Math.floor(pos/25)).padStart(3,'0');
      const variants = readings.map(pair=>{
        const [original,spoken] = pair.split('/');
        return {original:seq(original),spoken:seq(spoken)};
      });
      const uid = 'hsk26-'+String(i+1).padStart(5,'0');
      if(seen.has(simplified)) repeated.add(simplified);
      seen.add(simplified);
      const audio = recording ? 'hsk:'+Math.floor(i/250)+':'+recording.join(':') : null;
      const full = alt||simplified;
      return {uid,id:uid,book,lesson,simplified,traditional:full,variants,pinyin,meaning,audio,
        get hanzi(){return traditional ? full : simplified;},
        get examples(){return '简体  '+simplified+'　·　繁體  '+full;}};
    });
    if(cards.length!==summary.count || levels.some((v,i)=>counts.get(level(v))!==sizes[i])) throw Error('Incomplete HSK data');
    for(const c of cards) if(repeated.has(c.simplified)) c.hint = c.meaning;
    return {...summary,cards};
  }
  function load() {
    if(!data) data=fetch('./hsk/words.json').then(r=>{
      if(!r.ok) throw Error('HSK deck unavailable. Reconnect and retry.');
      return r.json();
    }).then(unpack).catch(e=>{data=null;throw e;});
    return data;
  }
  const packs=new Map();
  const isRecording = s => typeof s==='string' && /^hsk:\d+:\d+:\d+$/.test(s);
  async function audioBlob(ref) {
    if(!isRecording(ref)) return null;
    const [,pack,start,size] = ref.split(':').map(Number);
    if(pack>43 || size<1) return null;
    if(!packs.has(pack)){
      if(packs.size>=3) packs.delete(packs.keys().next().value);
      packs.set(pack,fetch('./hsk/audio-'+pack+'.bin').then(r=>{
        if(!r.ok)throw Error('Missing recording');
        return r.blob();
      }).catch(e=>{packs.delete(pack);throw e;}));
    }
    const bytes=await packs.get(pack);
    return start+size<=bytes.size ? bytes.slice(start,start+size,'audio/mpeg') : null;
  }
  function setScript(value) {
    traditional = value==='traditional';
    try {localStorage.setItem(preference(),script());} catch {}
    document.querySelectorAll('[data-hsk-script]').forEach(button=>{
      button.setAttribute('aria-pressed',String(button.dataset.hskScript===script()));
    });
  }
  function home(active) {
    document.querySelector('label[for="book"]').textContent = active?'Level':'Book';
    document.getElementById('hskScript').hidden = !active;
    if(active) setScript(script());
  }
  function library(box,select) {
    const grid=document.createElement('div');
    grid.className='hsk-levels';
    for(const [i,v] of levels.entries()) {
      const b=document.createElement('button');
      b.type='button';
      b.innerHTML='<strong>HSK '+v+'</strong><small>'+sizes[i].toLocaleString('en-US')+' words</small>';
      b.onclick=()=>select(level(v));
      grid.append(b);
    }
    const note=document.createElement('details');
    note.className='hsk-credit';
    note.innerHTML='<summary>25 words per lesson · Sources &amp; audio</summary>'+
      '<p>11,000 entries from the 2026 syllabus. 6,974 cards have recorded audio. Other cards use your device’s Mandarin voice when available.</p>'+
      '<p>Adapted from <a href="https://github.com/hskboost/hsk-3.0-resources" rel="noreferrer">HSKBoost</a> (CC BY 4.0) and <a href="https://www.mdbg.net/chinese/dictionary?page=cc-cedict" rel="noreferrer">CC-CEDICT</a> with OpenCC. <a href="https://github.com/hugolpz/audio-cmn/" rel="noreferrer">Audio-CMN</a> (2015), Chen Wang, Yue Tan, Nicolas Vion and Hugo Pierre Lopez. Deck data and recordings are shared under <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noreferrer">CC BY-SA 4.0</a>. <a href="./hsk/credits.txt">Full credits</a></p>';
    box.append(grid,note);
  }
  return {key,levels,sizes,summary,unit,lessonName,load,unpack,home,library,setScript,isRecording,audioBlob};
})();
if(typeof module!=='undefined') module.exports=HSK;
