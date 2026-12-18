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
 const tiles=words.flatMap((w,wi)=>w.chars.map((ch,index)=>({
  id:`tile-${wi}-${index}-${Math.random().toString(36).slice(2,7)}`,
  char:ch,wordId:null,wordIndex:null,index:null,slot:null,used:false,selected:false,
  hue:Math.round(Math.random()*359)
 })));
 const scope=`${$('deck').value}|${$('book').value}|${$('lesson').value}`;
 const game={words,slots:Array.from({length:10},(_,i)=>({id:i,stack:[]})),tiles,
  selected:[],attemptCounted:false,mistakes:Object.fromEntries(words.map(w=>[w.id,0])),
  solved:new Set(),scope,attempts:0,width:0,height:0,finished:false,batches:[]};
 state=game;
 rebuildStacks();
 return game;
}
// Build the stacks once. Each batch contains whole words whose combined
// character count is at most ten. Every batch occupies distinct columns;
// later batches are stacked beneath earlier ones. The ten column positions
// never change during play.
function rebuildStacks(){
 state.slots.forEach(s=>s.stack=[]);
 const ordered=state.words.slice().sort((a,b)=>b.chars.length-a.chars.length);
 const batches=[];let batch=[],count=0;
 for(const w of ordered){
  if(count+w.chars.length>10){if(batch.length)batches.push(batch);batch=[];count=0;}
  batch.push(w);count+=w.chars.length;
 }
 if(batch.length)batches.push(batch);
 const pools=new Map();
 for(const t of state.tiles){
  if(!pools.has(t.char))pools.set(t.char,[]);
  pools.get(t.char).push(t);
 }
 for(const pool of pools.values())shuffle(pool);
 let offset=0;
 for(const group of batches){
  const groupTiles=[];
  for(const w of group){
   for(let i=0;i<w.chars.length;i++){
    const pool=pools.get(w.chars[i]);
    if(!pool?.length)throw Error('Tile/word character invariant failed. Please restart this puzzle.');
    const t=pool.pop();
    t.wordId=w.id;t.wordIndex=state.words.indexOf(w);t.index=i;
    groupTiles.push(t);
   }
  }
  // A batch has <=10 tiles, so no two of its tiles share a column.
  groupTiles.forEach((t,i)=>{
   const slot=(offset+i)%10;t.slot=slot;state.slots[slot].stack.push(t);
  });
  offset=(offset+groupTiles.length)%10;
 }
 state.slots.forEach(slot=>slot.stack.reverse());
 if([...pools.values()].some(p=>p.length))throw Error('Unexpected extra Hanzi tiles. Please restart this puzzle.');
 state.batches=batches.map(g=>g.map(w=>w.id));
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
 $('hexaLayer').textContent=`${state.slots.filter(s=>s.stack.length).length} / 10 slots`;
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
  if(!tile)return;
  const pos=positions[i],b=document.createElement('button');b.type='button';
  const selected=state.selected.some(x=>x.id===tile.id);
  const activeIds=new Set(state.batches[0]||[]);
  const locked=!activeIds.has(tile.wordId);
  b.className='hexa-tile'+(selected?' selected':'')+(locked?' locked':'');
  b.disabled=locked;
  b.textContent=tile.char;b.dataset.tile=tile.id;
  b.style.left=`${left+pos.x}px`;b.style.top=`${top+pos.y}px`;
  b.style.width=`${tw}px`;b.style.height=`${th}px`;
  b.style.zIndex='2';b.style.setProperty('--tile-hue',`${tile.hue}deg`);
  b.setAttribute('aria-label',`Available Hanzi ${tile.char}`);
  b.addEventListener('click',()=>pick(tile.id));board.append(b);
 });
 if(!state.tiles.some(t=>!t.used))finish();
}
function activeWords(){
 // A word is eligible when every one of its still-required character obligations
 // is represented by a remaining tile. Obligations are reassigned after each solve.
 return state.words.filter(w=>!state.solved.has(w.id));
}
function activeBatchWords(){
 const ids=new Set(state.batches[0]||[]);
 return state.words.filter(w=>ids.has(w.id)&&!state.solved.has(w.id));
}
function prefixCandidates(value){return activeBatchWords().filter(w=>w.hanzi.startsWith(value));}
function pick(id){
 if(!state||state.finished)return;
 const tile=state.tiles.find(t=>t.id===id);if(!tile||!available(tile))return;
 const activeIds=new Set(state.batches[0]||[]);
 if(!activeIds.has(tile.wordId)){
  $('hexaStatus').textContent='This exposed tile belongs to the next layer. Clear the current layer first.';
  return;
 }
 const at=state.selected.findIndex(t=>t.id===id);
 if(at>=0){state.selected.splice(at,1);state.attemptCounted=false;renderBoard();updateStats();return;}
 state.selected.push(tile);renderBoard();updateStats();
 const value=state.selected.map(t=>t.char).join('');
 const candidates=prefixCandidates(value);
 if(!candidates.length){
  const active=activeBatchWords();
  const completeLength=active.some(w=>w.chars.length===state.selected.length);
  const beyondMaximum=state.selected.length>Math.max(...active.map(w=>w.chars.length));
  if((completeLength||beyondMaximum)&&!state.attemptCounted){
   const owner=active.find(w=>w.hanzi.startsWith(state.selected.map(t=>t.char).join('')));
   if(owner)state.mistakes[owner.id]++;
   state.attempts++;state.attemptCounted=true;
   $('hexaStatus').textContent=`${value} is not in this Lesson. Click selected tiles to cancel.`;
  }else $('hexaStatus').textContent='This sequence is not a vocabulary prefix. Continue or cancel your selected tiles.';
  updateStats();return;
 }
 const exact=candidates.find(w=>w.hanzi===value);
 const longer=candidates.filter(w=>w.hanzi.length>value.length);
 const canContinue=longer.some(w=>{
  const next=w.chars[value.length];
  return state.tiles.some(t=>!t.used&&t.char===next&&available(t)&&!state.selected.some(x=>x.id===t.id));
 });
 if(exact&&!canContinue){
  const chosen=state.selected.slice();

  // Interchangeable Hanzi: the physical tile selected by the player may come
  // from any word. Transfer the selected target-word obligation onto that
  // physical tile, and move its previous obligation onto the displaced tile.
  // This is a bijective swap: no obligation is created or discarded.
  const swapFields=(a,b,fields)=>{
   for(const field of fields){const tmp=a[field];a[field]=b[field];b[field]=tmp;}
  };
  const obligationFields=['wordId','wordIndex','index'];
  const targetTiles=exact.chars.map((_,index)=>{
   const match=state.tiles.find(t=>!t.used&&t.wordId===exact.id&&t.index===index);
   if(!match)throw Error(`Missing character obligation for ${exact.hanzi} at position ${index+1}.`);
   return match;
  });
  chosen.forEach((physicalTile,index)=>{
   const obligationTile=targetTiles[index];
   if(physicalTile!==obligationTile)swapFields(physicalTile,obligationTile,obligationFields);
  });

  // The selected physical tiles now carry exactly the target word's
  // obligations. Remove them from their existing columns; each column
  // immediately reveals its next tile.
  chosen.forEach(t=>{t.used=true;t.selected=false;state.slots[t.slot].stack.pop();});
  // Keep every honeycomb position occupied while at least ten tiles remain.
  // In the endgame, spread the remaining tiles across separate positions so
  // every remaining tile stays visible. Slot coordinates never change.
  let empty=state.slots.find(slot=>slot.stack.length===0);
  while(empty&&state.tiles.some(t=>!t.used)){
   const donor=state.slots.filter(slot=>slot.stack.length>1).sort((a,b)=>b.stack.length-a.stack.length)[0];
   if(!donor)break; // Endgame: every remaining tile is already exposed.
   const replacement=donor.stack.pop();replacement.slot=empty.id;empty.stack.push(replacement);
   empty=state.slots.find(slot=>slot.stack.length===0);
  }
  state.solved.add(exact.id);
  state.selected=[];state.attemptCounted=false;
  // Advance only the active batch; never rebuild or reshuffle the stacks.
  const first=state.batches[0]||[];
  if(first.every(wordId=>state.solved.has(wordId)))state.batches.shift();
  $('hexaStatus').textContent=`${exact.hanzi} completed.`;
  renderTicker();updateStats();renderBoard();
  if(!state.tiles.some(t=>!t.used))finish();
  return;
 }
 if(exact&&canContinue)$('hexaStatus').textContent=`${value} can also begin a longer word. Continue, or deselect to retry the shorter word.`;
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
