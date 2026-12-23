'use strict';
const Workspace=(()=>{
const nav=[['overview','Home','M3 10 12 3l9 7v10H3z M9 20v-7h6v7'],['decks','My decks','M3 6h18v15H3z M3 10h18 M7 3h10'],['games','Games','M12 2 21 7v10l-9 5-9-5V7z M12 22V12 M3.3 7 12 12l8.7-5'],['stats','Statistics','M4 20V4 M4 20h17 M8 16l4-5 4 2 5-7'],['history','History','M3 12a9 9 0 1 0 3-7 M3 4v6h6 M12 7v5l4 3'],['settings','Settings','M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2 M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10']];
const icon=path=>`<span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${path}"/></svg></span>`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const num=n=>Number(n).toLocaleString();const pct=n=>n==null?'—':(n*100).toFixed(1)+'%';const metric=(name,value)=>`<div class="metric"><strong>${esc(value)}</strong><small>${esc(name)}</small></div>`;const empty=t=>`<p class="empty-state">${esc(t)}</p>`;let view='overview',epoch=0,snapshot=null;
function store(k,v){try{localStorage.setItem(k,v)}catch(e){}}function stored(k,d){try{return localStorage.getItem(k)||d}catch(e){return d}}
function theme(){const v=$('theme').value;document.documentElement.dataset.theme=v==='system'?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):v;store('pinyin-theme',v);const dark=document.documentElement.dataset.theme==='dark';document.querySelector('meta[name=theme-color]').content=dark?'#141816':'#F6F1E7';$('quickTheme').textContent=dark?'☾ Dark':'☀ Light';$('quickTheme').title='Current preference: '+v+' · click to switch';}
$('theme').value=stored('pinyin-theme','system');theme();$('theme').onchange=theme;$('quickTheme').onclick=()=>{$('theme').value=document.documentElement.dataset.theme==='dark'?'light':'dark';theme();};matchMedia('(prefers-color-scheme: light)').addEventListener('change',()=>{if($('theme').value==='system')theme()});
function collapse(value){$('sidebar').classList.toggle('collapsed',value);$('collapse').textContent=value?'›':'‹';$('collapse').setAttribute('aria-expanded',String(!value));store('pinyin-sidebar',value?'closed':'open');}collapse(stored('pinyin-sidebar','open')==='closed');$('collapse').onclick=()=>collapse(!$('sidebar').classList.contains('collapsed'));
for(const id of ['sideNav','bottomNav']){const box=$(id);for(const [key,label,path] of nav){const b=document.createElement('button');b.dataset.go=key;b.title=label;b.setAttribute('aria-label',label);b.innerHTML=icon(path)+`<span class="nav-label">${id==='bottomNav'?({overview:'Home',decks:'Decks',games:'Games',stats:'Stats',history:'History',settings:'Settings'}[key]):label}</span>`;box.append(b);}}
function go(key){if(!nav.some(n=>n[0]===key)||document.body.classList.contains('studying'))return;view=key;epoch++;for(const [n] of nav)$(n+'Page').hidden=n!==key;for(const b of document.querySelectorAll('nav [data-go]')){b.classList.toggle('active',b.dataset.go===key);if(b.dataset.go===key)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}window.scrollTo(0,0);if(key==='overview'){if(!starting)$('mode').value='daily';overview();}if(key==='decks')decks();if(key==='games'&&window.HanziHexa)HanziHexa.enter();if(key==='stats')statsLoad();if(key==='history')historyLoad();}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)go(b.dataset.go);});
for(const [m,label,path] of [
 ['free','Free Practice','M3 6h4l10 12h4 M3 18h4l4-5 M14 9l3-3h4 M18 3l3 3-3 3 M18 15l3 3-3 3'],
 ['mistake','Mistake Review','M4 11a8 8 0 1 1 2.2 6M4 5v6h6 M12 8v4l3 2']
]){
 const button=document.createElement('button');
 button.dataset.mode=m;
 button.innerHTML=icon(path)+label+(m==='mistake'?'<span id="missBadge" hidden></span>':'');
 button.onclick=async()=>{
  if(starting||progressBusy)return;
  $('mode').value=m;
  try { await beginSession(); }
  catch(e){$('srsInfo').textContent=e.message;}
  finally{ if(!$('practiceSettingsDialog').open) resetMode(); }
 };
 $('modeTiles').append(button);
}
function resetMode(){
 $('mode').value='daily';
 if(!document.body.classList.contains('studying'))refreshCount();
}
$('practiceSettingsDialog').addEventListener('close',resetMode);
$('start').onclick=()=>{ $('mode').value='daily'; beginSession().catch(e=>alert(e.message)); };

function overview(){
 refreshResume();
 Companion.refresh();
 $('todayLabel').textContent=new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
 const ready=progressData && activeDeck;
 const list = ready?filtered():[];
 $('dailySettings').hidden=false;
 $('start').textContent='Start Daily Review';
 $('deckStatus').hidden=!!activeDeck&&!!fullDeck.length;
 $('srsInfo').hidden=!progressError;
 for(const btn of $('modeTiles').children)btn.disabled=!ready||!list.length||progressBusy;
 const mistakes=ready?StudyModes.mistakes(list,progressData.mistakes).length:0;
 $('missBadge').hidden=!mistakes;
 $('missBadge').textContent=mistakes;
 if (ready) {
   const a=Analytics.calculate(fullDeck,progressData.states,progressData.logs||[],{period:30});
   $('overviewMetrics').innerHTML=metric('Reviewed',num(a.attempts))+metric('Accuracy',pct(a.accuracy))+metric('Unique cards',num(a.unique));
   const days=Analytics.daysAround(Date.now(),7,-6);
   const max=Math.max(1,...days.map(d=>a.activity.get(d)?.total||0));
   $('overviewChart').innerHTML=days.map(day=>{
     const n=a.activity.get(day)?.total||0;
     const label=new Date(day+'T12:00:00').toLocaleDateString('en-US',{weekday:'short'});
     return '<div title="'+day+' · '+n+' answers"><i style="height:'+Math.max(5,n/max*78)+'%"></i>'+label+'</div>';
   }).join('');
 } else {
   $('overviewMetrics').innerHTML=metric('Reviewed','—')+metric('Accuracy','—')+metric('Unique cards','—');
   $('overviewChart').replaceChildren();
 }
 renderDecks($('overviewDecks'),true);
}
function renderDecks(box,compact){box.replaceChildren();if(!deckList.length){box.innerHTML=empty('No deck available. Import an .apkg or .pldeck file.');return;}for(const d of (compact?deckList.slice(0,3):deckList)){const row=document.createElement('div');row.className='deck-item';const current=d.key===activeDeck?.key&&progressData;const studied=current?fullDeck.filter(c=>progressData.states.has(c.uid)).length:null;const due=current?[...progressData.states.values()].filter(x=>Number(x.due)<=Date.now()).length:null;row.innerHTML='<span class="deck-seal" aria-hidden="true">'+(d.public?'冊':'詞')+'</span>'+`<div class="deck-name"><strong>${esc(d.name)}</strong><small>${num(d.count)} cards${d.public?' · Public deck':''}${due!==null?' · '+num(due)+' due':''}</small>${studied!==null?`<div class="track"><div style="width:${d.count?100*studied/d.count:0}%"></div></div><small>${num(studied)} / ${num(d.count)} scheduled at least once</small>`:''}</div>`;const b=document.createElement('button');b.textContent=compact?(current?'Active':'Select'):'Study';if(compact&&current){b.disabled=true;row.classList.add('is-active');}b.onclick=async()=>{$('deck').value=d.key;await loadDeck();go('overview');};row.append(b);if(!compact&&!d.public){const del=document.createElement('button');del.textContent='Delete';del.onclick=async()=>{if(!confirm('Delete this device’s copy of this deck? Progress is kept.'))return;try{await request('/api/delete',{key:d.key});await refreshDecks();decks();}catch(e){alert(e.message);}};row.append(del);}box.append(row);
 if(!compact&&d.key===HSK.key)HSK.library(box,async level=>{
    $('deck').value=d.key;
    await loadDeck();
    if(activeDeck?.key!==d.key||!fullDeck.length)return;
    $('book').value=level;
    $('lesson').value='all';
    refreshLessons();
    go('overview');
 });
 }}
function decks(){renderDecks($('deckLibrary'),false);}
const oldRefresh=refreshCount;refreshCount=function(){oldRefresh();if(view==='overview'&&!document.body.classList.contains('studying'))overview();else if(view==='decks')decks();};
function bars(pairs,label,axes=true){const w=560,h=150,p=axes?29:4,top=12,bottom=axes?23:4,iw=w-p-6,ih=h-top-bottom,max=Math.max(1,...pairs.map(x=>x[1])),step=iw/Math.max(1,pairs.length),bw=Math.max(1,Math.min(30,step*.7));const rects=pairs.map(([d,v],i)=>`<rect class="bar" x="${p+step*i+(step-bw)/2}" y="${top+ih-ih*v/max}" width="${bw}" height="${ih*v/max}" rx="2" fill="var(--accent)"><title>${esc(d)}: ${v}</title></rect>`).join('');const ticks=axes?(max===1?[0,1]:[0,.5,1]).map(f=>`<line class="axis" x1="${p}" x2="${w-5}" y1="${top+ih*(1-f)}" y2="${top+ih*(1-f)}"/><text x="0" y="${top+ih*(1-f)+3}">${Math.round(max*f)}</text>`).join(''):'';const labels=axes&&pairs.length?`<text x="${p}" y="${h-4}">${esc(pairs[0][0].slice(5))}</text><text x="${w-5}" y="${h-4}" text-anchor="end">${esc(pairs.at(-1)[0].slice(5))}</text>`:'';return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${ticks}${rects}${labels}</svg>`;}
function line(pairs){if(!pairs.some(x=>x[1]!=null))return empty('No answers in this period.');const w=560,h=170,p=35,top=12,ih=130,iw=w-p-12;let previous=null;let lines='';const markers=[];pairs.forEach(([d,v],i)=>{if(v==null){previous=null;return;}const x=p+(pairs.length===1?iw/2:i*iw/(pairs.length-1)),y=top+ih*(1-v);if(previous)lines+=`<line class="series" x1="${previous[0]}" y1="${previous[1]}" x2="${x}" y2="${y}"/>`;markers.push(`<circle cx="${x}" cy="${y}" r="3" fill="var(--accent)"><title>${esc(d)}: ${pct(v)}</title></circle>`);previous=[x,y];});return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Daily answer accuracy">${[0,.25,.5,.75,1].map(f=>`<line class="axis" x1="${p}" x2="${w-5}" y1="${top+ih*(1-f)}" y2="${top+ih*(1-f)}"/><text x="0" y="${top+ih*(1-f)+3}">${f*100}%</text>`).join('')}${lines}${markers.join('')}<text x="${p}" y="${h-7}">${esc(pairs[0][0].slice(5))}</text><text x="${w-5}" y="${h-7}" text-anchor="end">${esc(pairs.at(-1)[0].slice(5))}</text></svg>`;}
function barStat(label,detail,fraction){return `<div class="bar-stat"><div class="row-stat"><span>${esc(label)}</span><span class="small">${esc(detail)}</span></div><div class="track"><div style="width:${Math.max(0,Math.min(100,100*fraction))}%"></div></div></div>`;}
async function collect(keys){const results=await Promise.all(keys.map(async key=>{const d=deckList.find(x=>x.key===key);if(!d)return null;const [cards,pr]=await Promise.all([key===activeDeck?.key&&fullDeck.length?Promise.resolve(fullDeck):request('/api/cards?deck='+encodeURIComponent(key)).then(x=>x.cards),Progress.read(key)]);return {key,name:d.name,cards,pr};}));const cards=[],states=new Map(),logs=[];for(const d of results.filter(Boolean)){for(const c of d.cards){const uid=d.key+':'+c.uid;cards.push({...c,uid,deckName:d.name});const s=d.pr.states.get(c.uid);if(s)states.set(uid,s);}for(const l of d.pr.logs||[])logs.push({...l,uid:d.key+':'+l.uid});}return {cards,states,logs};}
async function statsLoad(reset=true){const id=++epoch;snapshot=null;const selected=$('statsDeck').value||activeDeck?.key||'all';opt($('statsDeck'),[['all','All decks'],...deckList.map(d=>[d.key,d.name])],selected);$('statsStatus').textContent='Loading saved progress…';$('statsContent').replaceChildren();try{const key=$('statsDeck').value;snapshot=await collect(key==='all'?deckList.map(d=>d.key):[key]);if(id!==epoch||view!=='stats')return;const b=[...new Set(snapshot.cards.map(c=>c.book))].sort();const hsk=key===HSK.key;document.querySelector('label[for="statsBook"]').textContent=hsk?'Level':'Book';
 opt($('statsBook'),[['all',hsk?'All levels':'All books'],...b.map(x=>[x,x==='Other'||x.startsWith('HSK ')?x:'Book '+x])],reset?'all':$('statsBook').value);lessons();}catch(e){if(id===epoch)$('statsStatus').textContent='Unable to read progress: '+e.message;}}
function lessons(){if(!snapshot)return;const book=$('statsBook').value;const l=[...new Set(snapshot.cards.filter(c=>book==='all'||c.book===book).map(c=>c.lesson))].sort();const group=book==='all'&&$('statsDeck').value===HSK.key;
 $('statsLesson').disabled=group;
 opt($('statsLesson'),[['all','All lessons'],...(group?[]:l.map(x=>[x,HSK.lessonName(book,x)]))],$('statsLesson').value);statsRender();}
function statsRender(){if(!snapshot||view!=='stats')return;const now=Date.now(),period=$('statsPeriod').value,mode=$('statsMode').value,book=$('statsBook').value,lesson=$('statsLesson').value,cards=snapshot.cards.filter(c=>(book==='all'||c.book===book)&&(lesson==='all'||c.lesson===lesson));const a=Analytics.calculate(cards,snapshot.states,snapshot.logs,{period,mode,now});$('statsStatus').textContent=`${num(cards.length)} vocabulary cards · ${num(a.attempts)} saved answers in selection`;const dateSeries=Analytics.daysAround(now,period==='all'?90:Number(period),1-(period==='all'?90:Number(period)));const trend=dateSeries.map(d=>[d,a.activity.has(d)?a.activity.get(d).correct/a.activity.get(d).total:null]);const cols=['var(--muted)','var(--warn)','var(--accent)','var(--good)'];const mastery=Object.entries(a.mastery);const heatDays=Analytics.daysAround(now,182,-181),max=Math.max(1,...heatDays.map(d=>a.allActivity.get(d)||0));const errorTotal=Object.values(a.errors).reduce((x,y)=>x+y,0);const legend=mastery.map(([k,v],i)=>`<span><i class="dot" style="background:${cols[i]}"></i>${esc(k[0].toUpperCase()+k.slice(1))} ${num(v)}</span>`).join('');const group=(title,body,wide=false)=>`<section class="panel ${wide?'span2':''}"><h2>${title}</h2>${body}</section>`;$('statsContent').innerHTML=`<div class="metrics stats-metrics">${metric('Total answers',num(a.attempts))}${metric('Accuracy',pct(a.accuracy))}${metric('Daily streak', Dragon.streak() + (Dragon.streak()===1?' day':' days'))}${metric('Unique cards practiced',num(a.unique))}</div><div class="stats-grid">${group('Accuracy trend',`<div class="chart">${line(trend)}</div><p class="small">Daily accuracy · ${period==='all'?'latest 90 days of all-time selection':period+' days'} · gaps mean no answers.</p>`)}${group('Daily activity',`<div class="chart">${bars(dateSeries.map(d=>[d,a.activity.get(d)?.total||0]),'Daily saved answers')}</div><p class="small">Answers saved in the selected mode and period.</p>`)}${group('Vocabulary progress',`<div class="stack">${mastery.map(([k,v],i)=>`<span style="width:${cards.length?v/cards.length*100:0}%;background:${cols[i]}" title="${esc(k)}: ${v}"></span>`).join('')}</div><div class="legend">${legend}</div><p class="small">Current FSRS state · mature = review interval ≥ 21 days. Not affected by period or mode.</p>`)}${group('Upcoming reviews',`<p class="small">${num(a.overdue)} already due (before now)</p><div class="chart">${bars([...a.forecast],'Scheduled cards over 14 calendar days')}</div><p class="small">Today and next 13 days · current due dates, no daily-limit projection. Today may include overdue cards.</p>`)}${group('Tone accuracy',`${a.tones.map((t,i)=>barStat(['First tone · ˉ','Second tone · ˊ','Third tone · ˇ','Fourth tone · ˋ','Neutral tone · ·'][i],t.total?`${pct(t.correct/t.total)} · ${t.correct}/${t.total}`:'— · no data',t.total?t.correct/t.total:0)).join('')}<p class="small">${num(a.toneEvents)} ${a.toneEvents===1?'answer':'answers'} with tone-level data. Since v0.6 only; missing or misspelled target syllables count as not correct. Accepted original tones count as correct for the spoken-tone bucket.</p>`)}${group('Error breakdown',`${Object.entries(a.errors).map(([k,v])=>barStat({tone:'Wrong tone',spelling:'Wrong spelling',missing:'Missing syllable',extra:'Extra syllable'}[k],num(v),errorTotal?v/errorTotal:0)).join('')}<p class="small">Counts of alignment errors, not cards.</p>`)}${group('Learning activity heatmap',`<div class="heatmap" aria-label="Saved answers over the last 182 days">${heatDays.map(d=>{const n=a.allActivity.get(d)||0;return `<span data-level="${n?Math.max(1,Math.ceil(n/max*4)):0}" title="${d}: ${n} answers"></span>`;}).join('')}</div><div class="row-stat"><span class="small">${heatDays[0]}</span><span class="small">${heatDays.at(-1)}</span></div><p class="small">Last 26 weeks · selected deck, book, lesson and mode (independent of period).</p>`,true)}${group('Progress by book',`${[...a.byBook].map(([k,v])=>barStat(k==='Other'||k.startsWith('HSK ')?k:'Book '+k,`${num(v.studied)} / ${num(v.total)} studied`,v.studied/v.total)).join('')||empty('No matching cards.')}<p class="small">Select a lesson above to inspect its progress.</p>`)}${group('Most difficult vocabulary',a.hardest.length?a.hardest.map(x=>`<div class="row-stat"><div><strong lang="zh-Hant">${esc(x.card.hanzi)}</strong><br><span class="small">${esc(x.card.pinyin)}</span></div><span class="bad">${num(x.count)} missed</span></div>`).join(''):empty('No mistakes in the selected period.'))}</div>`;}
$('statsDeck').onchange=()=>statsLoad();$('statsBook').onchange=lessons;for(const id of ['statsLesson','statsPeriod','statsMode'])$(id).onchange=statsRender;
async function historyLoad(){const id=++epoch;$('historyContent').innerHTML=empty('Loading saved answers…');try{const data=await collect(deckList.map(d=>d.key));if(id!==epoch||view!=='history')return;const map=new Map(data.cards.map(c=>[c.uid,c]));const logs=data.logs.filter(l=>map.has(l.uid)).sort((a,b)=>b.at-a.at);$('historyContent').innerHTML=logs.length?`<p class="small">Showing ${Math.min(logs.length,100)} of ${num(logs.length)} saved answers.</p><div class="table-wrap"><table class="history-list"><thead><tr><th>Vocabulary</th><th>Result</th><th>Mode</th><th>Rating</th><th>When</th></tr></thead><tbody>${logs.slice(0,100).map(l=>{const c=map.get(l.uid);return `<tr><td><strong lang="zh-Hant">${esc(c.hanzi)}</strong><br><span class="small">${esc(c.deckName)}</span></td><td class="${l.exact?'good':'bad'}">${l.exact?'Correct':'Incorrect'}</td><td>${esc(StudyModes.labels[l.mode||'daily']||l.mode)}</td><td>${esc(['','Again','Hard','Good','Easy'][l.rating]||'—')}</td><td>${esc(new Date(l.at).toLocaleString())}</td></tr>`;}).join('')}</tbody></table></div>`:empty('No saved answers yet. Start a study session to build your history.');}catch(e){if(id===epoch)$('historyContent').innerHTML=empty('Unable to load history: '+e.message);}}
go(['#hanzi-rain','#tone-hunter'].includes(location.hash)?'games':'overview');return {go};})();
