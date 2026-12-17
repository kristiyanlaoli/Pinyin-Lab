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
function axialPositions(count,cols){
 const out=[];
 for(let i=0;i<count;i++){
  const row=Math.floor(i/cols),col=i%cols;
  out.push({x:col*62+(row%2)*31,y:row*54});
 }
 return out;
}
function makeGame(){
 if(!$('deck').value||$('book').value==='all'||$('lesson').value==='all')throw Error('Select one specific Deck, Book and Lesson on Overview first.');
 const cards=lessonCards();
 const words=shuffle(cards.map((c,i)=>{
  const h=String(c.hanzi).trim();
  return {hanzi:h,chars:Array.from(h),meaning:c.meaning||'',pinyin:c.pinyin||'',id:String(c.uid||c.id||`${h}-${i}`)};
 }));
 if(!words.length)throw Error('This Lesson has no usable Hanzi vocabulary.');

 // A word is a solvable unit, but its individual character tiles are scattered
 // randomly across the shared board. Words are distributed among vertical layers.
 const depthCount=Math.min(4,Math.max(1,Math.ceil(words.length/4)));
 const layers=Array.from({length:depthCount},()=>[]);
 shuffle(words).forEach((word,i)=>layers[i%depthCount].push(word));
 layers.forEach(layer=>shuffle(layer));

 const totalTiles=words.reduce((n,w)=>n+w.chars.length,0);
 const cols=Math.max(7,Math.min(13,Math.ceil(Math.sqrt(totalTiles)*1.35)));
 const maxLayerTiles=Math.max(...layers.map(layer=>layer.reduce((n,w)=>n+w.chars.length,0)));
 const rows=Math.ceil(maxLayerTiles/cols);
 const slots=axialPositions(Math.max(maxLayerTiles,1),cols);
 const tiles=[],layerTiles=[];
 let colorIndex=0;
 layers.forEach((layer,depth)=>{
  const entries=shuffle(layer.flatMap(word=>word.chars.map((ch,index)=>({ch,word,index}))));
  const positions=shuffle(slots).slice(0,entries.length);
  const current=[];
  entries.forEach((entry,i)=>{
   const pos=positions[i];
   const tile={
    id:`tile-${depth}-${i}-${Math.random().toString(36).slice(2,7)}`,
    char:entry.ch,wordId:entry.word.id,wordIndex:words.findIndex(w=>w.id===entry.word.id),
    depth,index:entry.index,used:false,selected:false,
    x:pos.x,y:pos.y,hue:Math.round((colorIndex++*137.508+Math.random()*12)%360)
   };
   tiles.push(tile);current.push(tile);
  });
  layerTiles.push(current);
 });

 // A lower tile is covered by every higher tile whose hex footprint overlaps it.
 // It becomes visible only when all those covering tiles have been cleared.
 for(let depth=1;depth<layerTiles.length;depth++){
  const above=layerTiles.slice(0,depth).flat();
  for(const tile of layerTiles[depth]){
   const overlaps=above.filter(cover=>Math.hypot(cover.x-tile.x,cover.y-tile.y)<67);
   const covers=overlaps.length?overlaps:[above.reduce((best,t)=>Math.hypot(t.x-tile.x,t.y-tile.y)<Math.hypot(best.x-tile.x,best.y-tile.y)?t:best,above[0])];
   tile.coveredBy=covers.map(t=>t.id);
  }
 }
 const maxX=Math.max(...tiles.map(t=>t.x))+82,maxY=Math.max(...tiles.map(t=>t.y))+76;
 const source=words.flatMap(w=>w.chars).sort().join('');
 if(source!==tiles.map(t=>t.char).sort().join(''))throw Error('Tile integrity check failed.');
 const pileData=layers.map((stack,id)=>({id,stack,tiles:[layerTiles[id]]}));
 return {words,layers,pileData,tiles,width:maxX,height:maxY,selected:[],attemptCounted:false,mistakes:Object.fromEntries(words.map(w=>[w.id,0])),solved:new Set(),scope:`${$('deck').value}|${$('book').value}|${$('lesson').value}`,attempts:0};
}
function tileCovered(tile){
 if(tile.used)return false;
 return (tile.coveredBy||[]).some(id=>{const t=state.tiles.find(x=>x.id===id);return t&&!t.used;});
}
function available(tile){return !tile.used&&!tileCovered(tile);}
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
 $('hexaLayer').textContent=`${state.layers.length} layers`;
 $('hexaMistakes').textContent=String(Object.values(state.mistakes).reduce((a,b)=>a+b,0));
 $('hexaSelected').textContent=state.selected.length?state.selected.map(t=>t.char).join(''):'—';
 $('hexaSelectionHint').textContent=state.selected.length?'Continue in Hanzi order. Click a selected tile again to cancel.':'Choose any exposed vocabulary; only fully uncovered tiles can be selected.';
}
function renderBoard(){
 const board=$('hexaBoard');board.replaceChildren();
 if(!state)return;
 board.style.width='100%';board.style.height=`${Math.max(310,state.height+28)}px`;
 board.style.minWidth='0';board.style.setProperty('--hexa-content-width',`${state.width+24}px`);
 // Covered tiles are not rendered at all: no shadow, silhouette, or placeholder.
 // Higher layers naturally sit above lower layers.
 const ordered=state.tiles.filter(t=>!t.used&&available(t)).sort((a,b)=>b.depth-a.depth);
 for(const tile of ordered){
  const b=document.createElement('button');b.type='button';
  const selected=state.selected.some(x=>x.id===tile.id);
  b.className='hexa-tile'+(selected?' selected':'');
  b.textContent=tile.char;b.dataset.tile=tile.id;
  b.style.left=`${tile.x}px`;b.style.top=`${tile.y}px`;
  b.style.zIndex=String(30-tile.depth);
  b.style.setProperty('--tile-hue',`${tile.hue}deg`);
  b.setAttribute('aria-label',`Available Hanzi ${tile.char}`);
  b.addEventListener('click',()=>pick(tile.id));
  board.append(b);
 }
 if(!state.tiles.some(t=>!t.used))finish();
}
function prefixCandidates(value){return state.words.filter(w=>!state.solved.has(w.id)&&w.hanzi.startsWith(value));}
function pick(id){
 if(!state)return;
 const tile=state.tiles.find(t=>t.id===id);if(!tile||!available(tile))return;
 const at=state.selected.findIndex(t=>t.id===id);
 if(at>=0){state.selected.splice(at,1);state.attemptCounted=false;renderBoard();updateStats();return;}
 state.selected.push(tile);renderBoard();updateStats();
 const value=state.selected.map(t=>t.char).join('');
 const candidates=prefixCandidates(value);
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
  state.selected.forEach(t=>t.used=true);
  state.solved.add(exact.id);state.selected=[];state.attemptCounted=false;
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
