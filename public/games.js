'use strict';
(function(root){
const $=id=>document.getElementById(id);
const shuffle=a=>{const x=a.slice();for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]];}return x;};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state=null,tickerVisible=true;
function lessonCards(){
 if(typeof filtered!=='function')return [];
 return filtered().filter(c=>String(c.hanzi||'').trim()&&!/[\s，。；、]/.test(String(c.hanzi).trim()));
}
function makeGame(){
 if(!$('deck').value||$('book').value==='all'||$('lesson').value==='all')throw Error('Select one specific Deck, Book and Lesson on Overview first.');
 const cards=lessonCards();
 const words=shuffle(cards.map((c,i)=>{
  const h=String(c.hanzi).trim();
  return {hanzi:h,chars:Array.from(h),meaning:c.meaning||'',pinyin:c.pinyin||'',id:String(c.uid||c.id||`${h}-${i}`)};
 }));
 if(!words.length)throw Error('This Lesson has no usable Hanzi vocabulary.');
 if(words.some(w=>w.chars.length>10))throw Error('A vocabulary word is longer than 10 Hanzi. The current 10-slot board cannot expose all its characters at once.');
 // Solvability is guaranteed by construction, not by repeatedly shuffling and hoping.
 // A batch contains whole words whose combined tile count is <= 10. Every tile
 // in the active batch is exposed simultaneously, so those words can be solved
 // in any order. A word never spans batches.
 const batches=[];let batch=[],count=0;
 // Long words first reduces visual ambiguity and avoids burying long targets
 // behind their shorter prefixes. Word order within each batch remains shuffled.
 const ordered=words.slice().sort((a,b)=>b.chars.length-a.chars.length);
 for(const word of ordered){
  if(count+word.chars.length>10){batches.push(batch);batch=[];count=0;}
  batch.push(word);count+=word.chars.length;
 }
 if(batch.length)batches.push(batch);
 const slots=Array.from({length:10},(_,i)=>({id:i,stack:[]}));
 const tiles=[];
 // Build from the last batch backwards so batch 0 is the visible top.
 for(let bi=batches.length-1;bi>=0;bi--){
  const batchWords=batches[bi];
  // Invisible blockers preserve a true 10-position layer: deeper tiles never
  // peek through empty positions in the current batch.
  slots.forEach(slot=>slot.stack.push({id:`block-${bi}-${slot.id}`,blocker:true,slot:slot.id}));
  const availableSlots=shuffle(slots.map(s=>s.id));
  let cursor=0;
  for(const word of batchWords){
   const wordSlots=availableSlots.slice(cursor,cursor+word.chars.length);cursor+=word.chars.length;
   const entries=shuffle(word.chars.map((ch,index)=>({ch,index})));
   // Keep tile.index as the true Hanzi order; visual positions are randomized.
   entries.forEach((entry,i)=>{
    const slot=slots[wordSlots[i]];
    const tile={id:`tile-${word.id}-${entry.index}-${Math.random().toString(36).slice(2,7)}`,
     char:entry.ch,wordId:word.id,wordIndex:words.indexOf(word),index:entry.index,slot:slot.id,
     used:false,selected:false,hue:Math.round(Math.random()*359)};
    slot.stack.push(tile);tiles.push(tile);
   });
  }
 }
 const scope=`${$('deck').value}|${$('book').value}|${$('lesson').value}`;
 return {words,slots,tiles,selected:[],attemptCounted:false,
  mistakes:Object.fromEntries(words.map(w=>[w.id,0])),solved:new Set(),scope,
  attempts:0,width:0,height:0,finished:false,batches:batches.map(b=>b.map(w=>w.id))};
}
function tileCovered(tile){return !tile.used&&state.slots[tile.slot].stack.at(-1)!==tile;}
function available(tile){return !tile.used&&state.slots[tile.slot].stack.at(-1)===tile;}
function renderTicker(){
 const box=$('hexaTicker');box.replaceChildren();
 if(!state)return;
 const sequence=state.words.map(w=>({w,done:state.solved.has(w.id)}));
 for(let pass=0;pass<2;pass++)for(const item of sequence){
  const chip=document.createElement('span');chip.className='hexa-word-chip'+(item.done?' done':'');chip.textContent=(item.done?'✓ ':'')+item.w.hanzi;chip.title=item.done?'Completed':'Vocabulary target';box.append(chip);
 }
}
function updateStats(){
 if(!state)return;
 const done=state.solved.size,total=state.words.length,stars=state.words.reduce((n,w)=>n+(state.solved.has(w.id)?Math.max(1,3-Math.min(2,state.mistakes[w.id])):0),0);
 $('hexaSolved').textContent=`${done} / ${total}`;$('hexaStars').textContent=`${stars} / ${total*3}`;
 $('hexaLayer').textContent=`${state.slots.filter(s=>{const t=s.stack.at(-1);return t&&!t.blocker;}).length} / 10 slots`;
 $('hexaMistakes').textContent=String(Object.values(state.mistakes).reduce((a,b)=>a+b,0));
 $('hexaSelected').textContent=state.selected.length?state.selected.map(t=>t.char).join(''):'—';
 $('hexaSelectionHint').textContent=state.selected.length?'Continue in Hanzi order. Click a selected tile again to cancel.':'Choose any exposed vocabulary; only fully uncovered tiles can be selected.';
}
function renderBoard(){
 const board=$('hexaBoard');board.replaceChildren();
 if(!state)return;
 const compact=board.clientWidth<390;
 const tw=compact?60:76,th=compact?54:68,px=tw*.75,py=th*.75;
 const positions=[
  {x:px*.5,y:0},{x:px*1.5,y:0},{x:px*2.5,y:0},
  {x:0,y:py},{x:px,y:py},{x:px*2,y:py},{x:px*3,y:py},
  {x:px*.5,y:py*2},{x:px*1.5,y:py*2},{x:px*2.5,y:py*2}
 ];
 const contentW=tw+px*3,contentH=th+py*2;
 board.style.width='100%';board.style.height=`${Math.max(220,contentH+34)}px`;
 board.style.minWidth='0';board.style.overflow='hidden';
 board.style.setProperty('--hexa-content-width',`${contentW}px`);
 const left=Math.max(0,(board.clientWidth-contentW)/2);
 const top=Math.max(12,(board.clientHeight-contentH)/2);
 // Exactly ten top tiles maximum. Buried tiles are not added to the DOM at all.
 state.slots.forEach((slot,i)=>{
  const tile=slot.stack.at(-1);
  if(!tile||tile.blocker)return;
  const pos=positions[i],b=document.createElement('button');b.type='button';
  const selected=state.selected.some(x=>x.id===tile.id);
  b.className='hexa-tile'+(selected?' selected':'');
  b.textContent=tile.char;b.dataset.tile=tile.id;
  b.style.left=`${left+pos.x}px`;b.style.top=`${top+pos.y}px`;
  b.style.width=`${tw}px`;b.style.height=`${th}px`;
  b.style.zIndex='2';b.style.setProperty('--tile-hue',`${tile.hue}deg`);
  b.setAttribute('aria-label',`Available Hanzi ${tile.char}`);
  b.addEventListener('click',()=>pick(tile.id));board.append(b);
 });
 if(!state.tiles.some(t=>!t.used))finish();
}
function prefixCandidates(value,wordId){return state.words.filter(w=>w.id===wordId&&!state.solved.has(w.id)&&w.hanzi.startsWith(value));}
function pick(id){
 if(!state)return;
 const tile=state.tiles.find(t=>t.id===id);if(!tile||!available(tile))return;
 const at=state.selected.findIndex(t=>t.id===id);
 if(at>=0){state.selected.splice(at,1);state.attemptCounted=false;renderBoard();updateStats();return;}
 state.selected.push(tile);renderBoard();updateStats();
 const wordId=state.selected[0]?.wordId;
 const sameWord=state.selected.every(t=>t.wordId===wordId);
 const value=state.selected.map(t=>t.char).join('');
 const candidates=sameWord?prefixCandidates(value,wordId):[];
 if(!candidates.length){
  const completeLength=state.words.some(w=>w.chars.length===state.selected.length);
  const beyondMaximum=state.selected.length>Math.max(...state.words.map(w=>w.chars.length));
  if((completeLength||beyondMaximum)&&!state.attemptCounted){
   const owner=state.words.find(w=>w.id===state.selected[0]?.wordId);
   if(owner)state.mistakes[owner.id]++;
   state.attempts++;state.attemptCounted=true;
   $('hexaStatus').textContent=`${value} is not in this Lesson. Click selected tiles to cancel.`;
  }else{
   $('hexaStatus').textContent='This sequence is not a vocabulary prefix. Continue or cancel your selected tiles.';
  }
  updateStats();return;
 }
 const exact=candidates.find(w=>w.hanzi===value&&!state.solved.has(w.id));
 const longer=candidates.filter(w=>w.hanzi.length>value.length);
 const canContinue=longer.some(w=>{
  const next=w.chars[value.length];
  return state.tiles.some(t=>!t.used&&t.char===next&&available(t)&&!state.selected.some(x=>x.id===t.id));
 });
 if(exact&&!canContinue){
  state.selected.forEach(t=>{t.used=true;const stack=state.slots[t.slot].stack;if(stack.at(-1)?.id===t.id)stack.pop();});
  state.solved.add(exact.id);state.selected=[];state.attemptCounted=false;
  const currentBatch=state.batches.find(ids=>ids.includes(exact.id));
  if(currentBatch&&currentBatch.every(id=>state.solved.has(id))){
   state.slots.forEach(slot=>{if(slot.stack.at(-1)?.blocker)slot.stack.pop();});
  }
  $('hexaStatus').textContent=`${exact.hanzi} completed.`;
  renderTicker();updateStats();renderBoard();
  if(!state.tiles.some(t=>!t.used))finish();
  return;
 }
 if(exact&&canContinue)$('hexaStatus').textContent=`${value} is also the beginning of a longer Lesson word. Continue if you intend the longer word, or cancel to keep the shorter one.`;
}
function finish(){
 if(!state||state.finished)return;state.finished=true;
 const stars=state.words.reduce((n,w)=>n+Math.max(1,3-Math.min(2,state.mistakes[w.id])),0);
 try{const key=`pinyin-hexa-stats:${state.scope}`;const old=JSON.parse(localStorage.getItem(key)||'{}');const record={played:(old.played||0)+1,bestStars:Math.max(old.bestStars||0,stars),lastStars:stars,lastMistakes:Object.values(state.mistakes).reduce((a,b)=>a+b,0),lastPlayed:Date.now()};localStorage.setItem(key,JSON.stringify(record));}catch(e){}
 $('hexaFinish').hidden=false;
 $('hexaFinish').innerHTML=`<div class="eyebrow">PUZZLE COMPLETE</div><h2>All Hanzi tiles cleared</h2><div class="hexa-final-stars">${'★'.repeat(stars)}<span> · ${stars} / ${state.words.length*3}</span></div><p class="small">${state.words.length} vocabulary words · ${Object.values(state.mistakes).reduce((a,b)=>a+b,0)} incorrect attempts</p><button class="primary" id="hexaPlayAgain" type="button">Play again</button>`;
 $('hexaPlayAgain').onclick=start;
}
function start(){
 $('hexaFinish').hidden=true;
 try{
  state=makeGame();
  const book=$('book').value,lesson=$('lesson').value;
  $('hexaLessonTitle').textContent=`${$('deck').selectedOptions[0]?.textContent||'Deck'} · ${book==='all'?'All books':'Book '+book} · ${lesson==='all'?'All lessons':'Lesson '+lesson}`;
  $('hexaStatus').textContent=`${state.words.length} vocabulary words · ${state.tiles.length} Hanzi tiles · Hard mode`;
  renderTicker();renderBoard();updateStats();
 }catch(e){state=null;$('hexaBoard').innerHTML=`<div class="hexa-empty">${esc(e.message)}</div>`;$('hexaStatus').textContent='Choose a specific Book and Lesson on Overview.';}
}
function enter(){
 if(!$('lesson')||$('book').value==='all'||$('lesson').value==='all'){$('hexaLessonTitle').textContent='Choose a Book and Lesson';$('hexaStatus').textContent='Go to Overview and select one Book and one Lesson first.';return;}
 const scope=`${$('deck').value}|${$('book').value}|${$('lesson').value}`;
 if(!state||state.scope!==scope)start();
}
function toggleTicker(){
 tickerVisible=!tickerVisible;$('hexaTickerWrap').hidden=!tickerVisible;
 $('hexaTickerToggle').textContent=tickerVisible?'Hide vocabulary ticker':'Show vocabulary ticker';
 $('hexaTickerToggle').setAttribute('aria-expanded',String(tickerVisible));
}
function init(){
 $('hexaStart').addEventListener('click',start);
 $('hexaTickerToggle').addEventListener('click',toggleTicker);
 $('hexaTickerToggle').setAttribute('aria-expanded','true');
 window.addEventListener('resize',()=>{if(state)renderBoard();});
}
const api={init,enter,start,_test:{makeGame,tileCovered,available}};root.HanziHexa=api;
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})(window);
