'use strict';
(function(root){
const $=id=>document.getElementById(id);
const shuffle=a=>{const x=a.slice();for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]];}return x;};
let state=null, tickerVisible=true, activeScope='';
function lessonCards(){
 if(typeof filtered!=='function')return [];
 return filtered().filter(c=>String(c.hanzi||'').trim()&&!/[\s，。；、]/.test(String(c.hanzi).trim()));
}
function buildLayers(words){
 // Greedy graph coloring: words sharing any character cannot occupy the same layer.
 // Longer prefix words are placed above their shorter prefix words.
 const ordered=words.slice().sort((a,b)=>b.chars.length-a.chars.length||a.hanzi.localeCompare(b.hanzi));
 const assigned=[];
 for(const w of ordered){
  let layer=0;
  const conflicts=assigned.filter(x=>[...w.chars].some(ch=>x.chars.includes(ch)));
  for(const x of conflicts)layer=Math.max(layer,x.layer+1);
  const longer=assigned.filter(x=>x.hanzi.startsWith(w.hanzi)&&x.hanzi!==w.hanzi);
  for(const x of longer)layer=Math.max(layer,x.layer+1);
  w.layer=layer;assigned.push(w);
 }
 return assigned;
}
function makeGame(){
 if($('book').value==='all'||$('lesson').value==='all')throw Error('Select one specific Book and Lesson on Overview first.');
 const cards=lessonCards();
 const unique=new Map();
 for(const c of cards){const h=String(c.hanzi).trim();if(!unique.has(h))unique.set(h,{hanzi:h,chars:Array.from(h),meaning:c.meaning||'',pinyin:c.pinyin||'',id:h});}
 const words=shuffle([...unique.values()]);
 if(!words.length)throw Error('This Lesson has no usable Hanzi vocabulary.');
 buildLayers(words);
 const maxLayer=Math.max(...words.map(w=>w.layer));
 const layers=Array.from({length:maxLayer+1},(_,i)=>words.filter(w=>w.layer===i));
 // A final invariant check: every Hanzi occurrence is represented exactly once.
 const source=words.flatMap(w=>w.chars).sort().join('');
 const tiles=words.flatMap((w,wi)=>w.chars.map((ch,ci)=>({id:`${wi}-${ci}`,char:ch,wordId:w.id,sourceIndex:wi,layer:w.layer,used:false})));
 const maxInLayer=Math.max(...layers.map(x=>x.reduce((n,w)=>n+w.chars.length,0)));
 const cols=Math.max(3,Math.min(8,Math.ceil(Math.sqrt(maxInLayer*1.5))));
 layers.forEach((layer,li)=>{const layerTiles=shuffle(tiles.filter(t=>t.layer===li));layerTiles.forEach((t,i)=>{t.col=i%cols;t.row=Math.floor(i/cols);});});
 const maxRows=Math.max(...layers.map((layer,li)=>Math.ceil(layer.reduce((n,w)=>n+w.chars.length,0)/cols)));

 if(source!==tiles.map(t=>t.char).sort().join(''))throw Error('Tile integrity check failed.');
 return {words,layers,tiles,cols,maxRows,layerIndex:0,selected:[],mistakes:Object.fromEntries(words.map(w=>[w.id,0])),solved:new Set(),attempts:0,scope:`${$('deck').value}|${$('book').value}|${$('lesson').value}`};
}
function currentWords(){return state?(state.layers[state.layerIndex]||[]):[];}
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
 $('hexaLayer').textContent=done===total?'✓':`${state.layerIndex+1} / ${state.layers.length}`;
 $('hexaMistakes').textContent=String(Object.values(state.mistakes).reduce((a,b)=>a+b,0));
 $('hexaSelected').textContent=state.selected.length?state.selected.map(t=>t.char).join(''):'—';
 $('hexaSelectionHint').textContent=state.selected.length?'Continue in the correct character order, or click a selected tile to cancel.':'Select exposed tiles in the correct Hanzi order.';
}
function tileBlocked(tile){
 // The current active layer is the exposed layer. Deeper layers remain covered.
 return tile.layer!==state.layerIndex||tile.used;
}
function renderBoard(){
 const board=$('hexaBoard');board.replaceChildren();
 if(!state)return;
 const depthCount=state.layers.length-state.layerIndex;
 board.style.setProperty('--hexa-cols',state.cols);
 board.style.height=`${Math.max(290,state.maxRows*72+depthCount*8+34)}px`;
 // Draw the remaining layers together. Lower layers sit behind and are never selectable.
 for(let li=state.layers.length-1;li>=state.layerIndex;li--){
  const depth=li-state.layerIndex;
  const layerTiles=state.tiles.filter(t=>t.layer===li&&!t.used);
  for(const tile of layerTiles){
   const b=document.createElement('button');b.type='button';b.className='hexa-tile'+(li===state.layerIndex?'':' covered');
   b.textContent=tile.char;b.dataset.tile=tile.id;b.style.left=`calc(${(tile.col+.5)*100/state.cols}% - 38px + ${depth*8}px)`;b.style.top=`${tile.row*72+depth*8+10}px`;b.style.zIndex=String(100-depth);
   b.setAttribute('aria-label',li===state.layerIndex?`Hanzi ${tile.char}`:'Covered Hanzi tile');
   if(state.selected.some(x=>x.id===tile.id))b.classList.add('selected');
   if(li===state.layerIndex)b.addEventListener('click',()=>pick(tile.id));else b.disabled=true;
   board.append(b);
  }
 }
 if(!board.children.length){finish();}
}
function selectedPrefix(){
 const value=state.selected.map(t=>t.char).join('');
 return currentWords().filter(w=>w.hanzi.startsWith(value));
}
function pick(id){
 if(!state)return;
 const tile=state.tiles.find(t=>t.id===id);if(!tile||tileBlocked(tile))return;
 const at=state.selected.findIndex(t=>t.id===id);
 if(at>=0){state.selected.splice(at,1);renderBoard();updateStats();return;}
 state.selected.push(tile);renderBoard();updateStats();
 const value=state.selected.map(t=>t.char).join('');
 const candidates=selectedPrefix();
 const exact=currentWords().find(w=>w.hanzi===value);
 if(exact){
  // Prefix conflicts are prevented by layer construction, so exact words can resolve immediately.
  exact.chars.forEach((ch,i)=>{const used=state.selected[i];if(used)used.used=true;});
  state.solved.add(exact.id);state.selected=[];
  renderTicker();updateStats();
  const remaining=state.tiles.some(t=>t.layer===state.layerIndex&&!t.used);
  if(!remaining){state.layerIndex++;if(state.layerIndex>=state.layers.length){finish();return;}}
  renderBoard();updateStats();return;
 }
 if(!candidates.length){
  // An invalid complete-length attempt counts against the word represented by the first tile.
  const owner=state.words.find(w=>w.id===state.selected[0]?.wordId);
  if(owner&&value.length>=owner.chars.length)state.mistakes[owner.id]++;
  // Keep the selection lit; the player manually toggles tiles off.
  updateStats();
 }
}
function finish(){
 const stars=state.words.reduce((n,w)=>n+Math.max(1,3-Math.min(2,state.mistakes[w.id])),0);
 try{const key=`pinyin-hexa-stats:${state.scope}`;const old=JSON.parse(localStorage.getItem(key)||'{}');const record={played:(old.played||0)+1,bestStars:Math.max(old.bestStars||0,stars),lastStars:stars,lastMistakes:Object.values(state.mistakes).reduce((a,b)=>a+b,0),lastPlayed:Date.now()};localStorage.setItem(key,JSON.stringify(record));}catch(e){}
 $('hexaBoard').innerHTML='<div class="hexa-empty">All Hanzi tiles have been cleared.</div>';
 $('hexaFinish').hidden=false;
 const total=state.words.length;
 $('hexaFinish').innerHTML=`<div class="eyebrow">PUZZLE COMPLETE</div><h2>All vocabulary cleared</h2><div class="hexa-final-stars">${'★'.repeat(stars)}<span> · ${stars} / ${total*3}</span></div><p class="small">${total} vocabulary words · ${Object.values(state.mistakes).reduce((a,b)=>a+b,0)} incorrect attempts</p><button class="primary" id="hexaPlayAgain" type="button">Play again</button>`;
 $('hexaPlayAgain').onclick=start;
 updateStats();
}
function start(){
 $('hexaFinish').hidden=true;
 try{
  state=makeGame();
  const book=$('book').value,lesson=$('lesson').value;
  $('hexaLessonTitle').textContent=`${$('deck').selectedOptions[0]?.textContent||'Deck'} · ${book==='all'?'All books':'Book '+book} · ${lesson==='all'?'All lessons':'Lesson '+lesson}`;
  $('hexaStatus').textContent=`${state.words.length} vocabulary words · ${state.tiles.length} Hanzi tiles · Hard mode`;
  renderTicker();renderBoard();updateStats();
 }catch(e){state=null;$('hexaBoard').innerHTML=`<div class="hexa-empty">${e.message}</div>`;$('hexaStatus').textContent='Choose a specific Book and Lesson on Overview.';}
}
function enter(){
 const title=$('hexaLessonTitle');if(!$('lesson')||$('book').value==='all'||$('lesson').value==='all'){title.textContent='Choose a specific Book and Lesson';$('hexaStatus').textContent='Go to Overview and select one Book and one Lesson first.';return;}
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
}
const api={init,enter,start,_test:{buildLayers,makeGame}};root.HanziHexa=api;
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})(window);
