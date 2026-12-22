'use strict';
window.HanziRain = (() => {
  const el = id => document.getElementById(id);
  const dialog = el('rainGame'), input = el('rainInput'), stage = el('rainDrops');
  const notice = el('rainNotice'), overlay = el('rainOverlay');
  let lesson, round, frame, clock, lastNotice, paused = true;
  const tiles = new Map();

  function setup(cards,scope) {
    const words = RainModel.prepare(cards), speed = el('rainSpeed').value;
    lesson = {words,scope,speed};
    const resume = canResume();
    el('hexaStart').disabled = !words.length;
    el('hexaStart').textContent = resume ? 'Resume game' : 'Start game';
    el('hxReset').hidden = !resume;
    const skipped = cards.length - words.length;
    el('hxSetupNote').textContent = resume ?
      round.game.solved + ' / ' + words.length + ' cleared · ' + round.game.score + ' points' :
      !words.length ? 'Choose a lesson with Hanzi and valid pinyin (up to 10 characters).' :
      words.length + (words.length===1?' word':' words') + ' · 3 lives · Missed words return.' +
      (skipped ? ' Skipped ' + skipped + ' unsupported entries.' : '');
  }
  function canResume() {
    return round && !round.game.done && round.scope===lesson.scope && round.speed===lesson.speed;
  }
  function fit() {
    if (!dialog.open) return;
    const view = window.visualViewport;
    const height = view ? view.height : window.innerHeight;
    dialog.style.setProperty('--visible',height+'px');
    dialog.style.top = (view?.offsetTop || 0)+'px';
    dialog.classList.toggle('shallow',height<510);
    dialog.classList.toggle('tiny',height<340);
  }
  function focus() {
    input.focus({preventScroll:true});
    fit();
  }
  function message(text,state='') {
    clearTimeout(lastNotice);
    notice.dataset.state=state;
    notice.textContent=text;
    if(state) lastNotice=setTimeout(()=>message('Type any word · 5 = neutral · v = ü'),2200);
  }
  function hud() {
    const g=round.game;
    el('rainScore').textContent=g.score;
    el('rainLives').setAttribute('aria-label',g.hearts+' lives left');
    el('rainLives').textContent='♥'.repeat(g.hearts)+'♡'.repeat(3-g.hearts);
    el('rainCount').textContent=g.solved+' / '+g.total;
    el('rainProgress').max=g.total;
    el('rainProgress').value=g.solved;
    el('rainCombo').textContent='Combo ×'+g.combo;
  }
  function draw() {
    for(const d of round.game.active){
      let tile=tiles.get(d.id);
      if(!tile){
        tile=document.createElement('div');
        tile.className='rain-drop';
        const text=document.createElement('span');
        text.textContent=d.word.hanzi;
        const n=Array.from(d.word.hanzi).length;
        text.style.setProperty('--chars', Math.max(2,Math.min(5,n)));
        tile.append(text);
        tile.style.left=(d.lane+.5)*100/3+'%';
        tiles.set(d.id,tile);
        stage.append(tile);
      }
      const y=Math.min(1,d.progress);
      tile.style.top=y*100+'%';
      tile.style.transform='translate(-50%,-'+y*100+'%)';
      tile.classList.toggle('danger',y>.72);
    }
  }
  function remove(drop,hit){
    const tile=tiles.get(drop.id);
    tiles.delete(drop.id);
    if(!tile)return;
    tile.classList.add(hit?'caught':'splash');
    tile.setAttribute('aria-hidden','true');
    setTimeout(()=>tile.remove(),330);
  }
  function loop(now){
    if(paused || !dialog.open)return;
    const delta=Math.min(.15,Math.max(0,(now-clock)/1000));
    clock=now;
    const lost=round.game.tick(delta);
    if(lost.length){
      for(const drop of lost)remove(drop,false);
      message(lost.map(d=>d.word.hanzi+' · '+d.word.reading).join('   ')+'   −'+lost.length+' ♥','bad');
      hud();
    }
    draw();
    if(round.game.done)finish();
    else frame=requestAnimationFrame(loop);
  }
  function resume(){
    cancelAnimationFrame(frame);
    overlay.hidden=true;
    paused=false;
    el('rainForm').inert=false;
    el('rainPause').disabled=false;
    focus();
    clock=performance.now();
    frame=requestAnimationFrame(loop);
  }
  function start(restart=false){
    if(!lesson?.words.length)return;
    if(restart || !canResume()){
      round={...lesson,game:RainModel.create(lesson.words,lesson.speed)};
      tiles.clear();
      stage.replaceChildren();
      input.value='';
      message('Type any word · 5 = neutral · v = ü');
    }
    const [,book,unit]=JSON.parse(round.scope);
    el('rainUnit').textContent='Book '+book+' · Lesson '+unit;
    if(!dialog.open)dialog.showModal();
    hud();
    draw();
    resume();
  }
  function showOverlay(title,stats,button) {
    paused=true;
    cancelAnimationFrame(frame);
    el('rainForm').inert=true;
    el('rainPause').disabled=true;
    input.blur();
    el('rainResult').textContent=title;
    el('rainStats').textContent=stats;
    el('rainReview').replaceChildren();
    el('rainNext').textContent=button;
    overlay.hidden=false;
    el('rainNext').focus({preventScroll:true});
  }
  function pause(){
    if(!dialog.open || paused)return;
    const g=round.game;
    showOverlay('Paused',g.solved+' / '+g.total+' cleared · '+g.score+' points','Resume');
  }
  function finish(){
    const g=round.game;
    const earned=g.won?Dragon.game(...JSON.parse(round.scope),g.total,Date.now(),'rain'):0;
    showOverlay(g.won?'Lesson complete!':'Out of lives',
      g.solved+' / '+g.total+' cleared · '+g.score+' points · Best combo ×'+g.best+
      (earned?' · +'+earned+' XP':''),'Play again');
    if(g.misses.length){
      const heading=document.createElement('b');
      heading.textContent='Missed words';
      el('rainReview').append(heading);
      for(const word of new Set(g.misses)){
        const row=document.createElement('div');
        row.textContent=word.hanzi+'  ·  '+word.reading;
        el('rainReview').append(row);
      }
    }
  }
  function leave(){
    paused=true;
    cancelAnimationFrame(frame);
    dialog.close();
  }
  el('rainForm').onsubmit=e=>{
    e.preventDefault();
    if(paused || !input.value.trim())return;
    const result=round.game.answer(input.value);
    if(result){
      const {drop,points}=result;
      remove(drop,true);
      input.value='';
      message(drop.word.hanzi+' · '+drop.word.reading+'   +'+points,'good');
      draw();
    }else{
      message('No match. Check the spelling and tones.','bad');
      input.select();
    }
    hud();
    if(round.game.done)finish();
    else focus();
  };
  ['1 ˉ','2 ˊ','3 ˇ','4 ˋ','5 ·','ü'].forEach((label,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=label;
    button.setAttribute('aria-label',i<5?'Tone '+(i+1):'ü');
    button.onclick=()=>{
      if(paused)return;
      if(input.value.length<128 || input.selectionEnd>input.selectionStart)
        input.setRangeText(label[0],input.selectionStart,input.selectionEnd,'end');
      focus();
    };
    el('rainTones').append(button);
  });
  el('rainForm').addEventListener('pointerdown',e=>{
    if(e.target.closest('button'))e.preventDefault();
  });
  el('rainScene').onclick=()=>{if(!paused)focus();};
  el('rainNext').onclick=()=>round.game.done?start(true):resume();
  el('rainBack').onclick=el('rainExit').onclick=leave;
  el('rainPause').onclick=pause;
  dialog.oncancel=e=>{
    e.preventDefault();
    if(paused)leave();else pause();
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.addEventListener('blur',pause);
  window.addEventListener('resize',fit);
  window.visualViewport?.addEventListener('resize',fit);
  window.visualViewport?.addEventListener('scroll',fit);
  return {setup,start};
})();
