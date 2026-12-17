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
  out.push({x:col*54+(row%2)*27,y:row*62});
 }
 return out;
}
function wordStacks(words){
 // Several independent piles are available from the beginning; prefix-related
 // words never share a pile, avoiding an immediate exact-word/prefix conflict.
 const stacks=[],maxDepth=4;
 for(const word of shuffle(words)){
  const candidates=stacks.filter(stack=>stack.length<maxDepth&&!stack.some(w=>w.hanzi.startsWith(word.hanzi)||word.hanzi.startsWith(w.hanzi))).sort((a,b)=>a.length-b.length);
  if(candidates.length)candidates[0].push(word);else stacks.push([word]);
 }
 return stacks;
}
function makeGame(){
 if(!$('deck').value||$('book').value==='all'||$('lesson').value==='all')throw Error('Select one specific Deck, Book and Lesson on Overview first.');
 const cards=lessonCards();
 const words=shuffle(cards.map((c,i)=>{
  const h=String(c.hanzi).trim();
  return {hanzi:h,chars:Array.from(h),meaning:c.meaning||'',pinyin:c.pinyin||'',id:String(c.uid||c.id||`${h}-${i}`)};
 }));
 if(!words.length)throw Error('This Lesson has no usable Hanzi vocabulary.');
 const stacks=wordStacks(words);
 const stackCols=Math.max(1,Math.ceil(Math.sqrt(stacks.length)));
 const stackMetrics=stacks.map(stack=>{
  const maxLen=Math.max(...stack.map(w=>w.chars.length));
  const wordCols=Math.max(2,Math.min(4,Math.ceil(Math.sqrt(maxLen*1.4))));
  return {maxLen,wordCols,rows:Math.ceil(maxLen/wordCols)};
 });
 const cellCols=Math.max(...stackMetrics.map(x=>x.wordCols));
 const cellRows=Math.max(...stackMetrics.map(x=>x.rows));
 const groupW=(cellCols-1)*54+82,groupH=(cellRows-1)*62+88;
 const tiles=[],pileData=[];
 stacks.forEach((stack,si)=>{
  const {maxLen,wordCols}=stackMetrics[si];
  const localPos=axialPositions(maxLen,wordCols);
  const groupCol=si%stackCols,groupRow=Math.floor(si/stackCols);
  const originX=groupCol*(groupW+30),originY=groupRow*(groupH+36);
  const stackTiles=[];
  stack.forEach((word,depth)=>{
   const level=[];
   word.chars.forEach((ch,index)=>{
    const pos=localPos[index];
    const tile={id:`t${si}-${depth}-${index}`,char:ch,wordId:word.id,wordIndex:words.findIndex(w=>w.id===word.id),depth,stack:si,index,used:false,selected:false,x:originX+pos.x+depth*5,y:originY+pos.y+depth*5};
    tiles.push(tile);level.push(tile);
   });
   stackTiles.push(level);
  });
  // Each lower tile is covered by the nearest tile in the immediately higher layer.
  // This is an individual overlap relationship, not a whole-layer lock.
  for(let depth=1;depth<stackTiles.length;depth++){
   const above=stackTiles[depth-1],below=stackTiles[depth];
   for(const tile of below){
    const overlaps=above.filter(cover=>Math.hypot(cover.x-tile.x,cover.y-tile.y)<64);
    // At least the tile directly above overlaps; neighboring hexagons may
    // also cover it, so it opens only after every overlapping cover is gone.
    tile.coveredBy=(overlaps.length?overlaps:[above.reduce((best,t)=>Math.hypot(t.x-tile.x,t.y-tile.y)<Math.hypot(best.x-tile.x,best.y-tile.y)?t:best,above[0])]).map(t=>t.id);
   }
  }
  pileData.push({id:si,stack,tiles:stackTiles});
 });
 const maxX=Math.max(...tiles.map(t=>t.x))+76,maxY=Math.max(...tiles.map(t=>t.y))+82;
 const source=words.flatMap(w=>w.chars).sort().join('');
 if(source!==tiles.map(t=>t.char).sort().join(''))throw Error('Tile integrity check failed.');
 return {words,stacks,pileData,tiles,width:maxX,height:maxY,selected:[],attemptCounted:false,mistakes:Object.fromEntries(words.map(w=>[w.id,0])),solved:new Set(),scope:`${$('deck').value}|${$('book').value}|${$('lesson').value}`,attempts:0};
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
 const depths=state.pileData.map(p=>p.stack.length);$('hexaLayer').textContent=`${Math.max(0,...depths)} piles`;
 $('hexaMistakes').textContent=String(Object.values(state.mistakes).reduce((a,b)=>a+b,0));
 $('hexaSelected').textContent=state.selected.length?state.selected.map(t=>t.char).join(''):'—';
 $('hexaSelectionHint').textContent=state.selected.length?'Continue in Hanzi order. Click a selected tile again to cancel.':'Choose any exposed vocabulary; only fully uncovered tiles can be selected.';
}
function renderBoard(){
 const board=$('hexaBoard');board.replaceChildren();
 if(!state)return;
 board.style.width='100%';board.style.height=`${Math.max(310,state.height+30)}px`;
 board.style.minWidth='0';board.style.setProperty('--hexa-content-width',`${state.width+28}px`);
 // Lower tiles are rendered first; higher tiles overlap them physically.
 const ordered=state.tiles.filter(t=>!t.used).sort((a,b)=>b.depth-a.depth);
 for(const tile of ordered){
  const b=document.createElement('button');b.type='button';
  const blocked=!available(tile);
  b.className='hexa-tile'+(blocked?' covered':'')+(state.selected.some(x=>x.id===tile.id)?' selected':'');
  b.textContent=tile.char;b.dataset.tile=tile.id;
  b.style.left=`${tile.x}px`;b.style.top=`${tile.y}px`;b.style.zIndex=String(20-tile.depth);
  b.setAttribute('aria-label',blocked?`Covered Hanzi tile ${tile.char}`:`Available Hanzi ${tile.char}`);
  b.disabled=blocked;
  if(!blocked)b.addEventListener('click',()=>pick(tile.id));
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
