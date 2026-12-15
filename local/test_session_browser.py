"""Chromium UI test with storage and deck API bridge (not native IndexedDB)."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).parent;data=json.loads((root/'default.json').read_text());cards=data['cards'];errors=[]
markup=(root/'index.html').read_text().replace('<link rel="stylesheet" href="workspace.css">','<style>'+ (root/'workspace.css').read_text()+'</style>')
for name in ['engine','fsrs','modes','identity','session','deck','analytics','workspace','cloud']:
 markup=markup.replace(f'<script src="{name}.js"></script>','<script>'+ (root/f'{name}.js').read_text()+'</script>')
markup=markup.replace('<script src="progress.js"></script>', '''<script>const saved=new Map(window.__initialStates||[]),logs=window.__initialLogs||[];const Progress={read:async()=>({states:new Map(saved),usage:{new:logs.filter(x=>x.priorState==='new').length,review:logs.filter(x=>x.priorState==='review').length},mistakes:StudyModes.history(logs),logs:[...logs]}),save:async(deck,uid,previous,rating,answer)=>{if(logs.some(l=>l.eventId===answer.eventId))throw Error('Duplicate');const s=FSRS.options(previous)[rating-1];saved.set(uid,s);logs.push({deck,uid,at:Date.now(),rating,priorState:previous?.state||'new',mode:'daily',...answer});return s;},recordPractice:async(deck,uid,mode,answer)=>{if(logs.some(l=>l.eventId===answer.eventId))throw Error('Duplicate');logs.push({deck,uid,mode,at:Date.now(),priorState:'practice',...answer});}};</script>''')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage']);ctx=b.new_context(viewport={'width':1280,'height':800})
 def open_page(store={},states=[],logs=[]):
  page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept());page.expose_function('apiBridge',lambda u:{'decks':[{'key':'default','name':'Modern Chinese','count':len(cards),'noaudio':data['noaudio'],'invalid':len(data['invalid'])}]} if u=='/api/decks' else {'cards':cards});
  init='''<script>window.__store=new Map(Object.entries(STORE));Object.defineProperty(window,'localStorage',{value:{getItem:k=>__store.get(k)??null,setItem:(k,v)=>__store.set(k,String(v)),removeItem:k=>__store.delete(k)}});window.__initialStates=STATES;window.__initialLogs=LOGS;window.fetch=async(u)=>({ok:true,json:async()=>apiBridge(u)});</script>'''.replace('STORE',json.dumps(store)).replace('STATES',json.dumps(states)).replace('LOGS',json.dumps(logs))
  page.set_content(markup.replace('<head>','<head>'+init));page.wait_for_function("!document.querySelector('#start').disabled",timeout=15000);return page
 def focus(page):page.wait_for_function("document.activeElement.classList.contains('entry')",timeout=3000)
 def answer(page,s):
  for ch in s:page.keyboard.press(ch)
  page.keyboard.press('Enter');page.locator('#result').wait_for(state='visible')
 def pause(page):
  page.click('#restart');page.locator('#exitDialog').wait_for(state='visible');page.click('#pauseSession');page.locator('#resumePanel').wait_for(state='visible');page.wait_for_function('!progressBusy')
 def resume(page):page.click('#resumeSession');page.locator('#study').wait_for(state='visible')
 page=open_page();page.click('#start');page.locator('#study').wait_for(state='visible');focus(page);answer(page,'lao3shi1');page.get_by_role('button',name='Good',exact=True).click();page.wait_for_function('index===1');focus(page)
 page.keyboard.type('xue');page.click('#restart');assert page.locator('#exitCompleted').inner_text()=='1 / 20';assert page.locator('#exitCorrect').inner_text()=='1';page.click('#continueSession');focus(page);assert page.locator('.entry').input_value()=='xue';pause(page);assert '1 / 20 completed' in page.locator('#resumeDetails').inner_text()
 # Simulate reopening page with persisted records (bridge, not native storage).
 store,states,logs=page.evaluate("async()=>[Object.fromEntries(__store),[...(await Progress.read('default')).states],(await Progress.read('default')).logs]");page.close();page=open_page(store,states,logs);resume(page);focus(page);assert page.locator('#hanzi').inner_text()=='學生';assert page.locator('.entry').input_value()=='xue';answer(page,'2sheng1');assert page.locator('#verdict').inner_text()=='Correct!';pause(page);assert '1 / 20 completed' in page.locator('#resumeDetails').inner_text();resume(page);page.locator('#result').wait_for(state='visible');assert page.locator('#verdict').inner_text()=='Correct!';page.get_by_role('button',name='Good',exact=True).click();page.wait_for_function('index===2');assert page.evaluate("async()=> (await Progress.read('default')).logs.length")==2
 pause(page);page.click('#discardSession');assert page.locator('#resumePanel').is_hidden();page.select_option('#mode','free');page.click('#start');page.locator('#study').wait_for(state='visible');answer(page,'lao3shi1');page.get_by_role('button',name='Next Card').click();page.wait_for_function('index===1');pause(page);resume(page);assert page.evaluate('sessionMode')=='free';focus(page);page.set_viewport_size({'width':375,'height':812});page.click('#restart');assert page.locator('#exitDialog').is_visible();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.click('#pauseSession');assert page.locator('#resumePanel').is_visible();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');assert not errors,errors
 print('Chromium bridge: exit/cancel, autofocus, pause, page reopen, draft and checked answer restoration, review counts, discard, free mode, mobile width passed.')
 ctx.close();b.close()
