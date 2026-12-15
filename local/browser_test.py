"""UI test using a storage/API bridge. Not a native IndexedDB test."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).parent; data=json.loads((root/'default.json').read_text());cards=data['cards'];markup=(root/'index.html').read_text()
for name in ['engine','fsrs','modes','deck']:markup=markup.replace(f'<script src="{name}.js"></script>','<script>'+ (root/f'{name}.js').read_text()+'</script>')
markup=markup.replace('<script src="progress.js"></script>', '''<script>const saved=new Map(),logs=[];const Progress={read:async()=>({states:new Map(saved),usage:{new:logs.filter(x=>x.priorState==='new').length,review:logs.filter(x=>x.priorState==='review').length},mistakes:StudyModes.history(logs)}),save:async(deck,uid,previous,rating,answer)=>{const s=FSRS.options(previous)[rating-1];saved.set(uid,s);logs.push({uid,at:Date.now(),priorState:previous?.state||'new',mode:'daily',...answer});return s;},recordPractice:async(deck,uid,mode,answer)=>{logs.push({uid,mode,at:Date.now(),priorState:'practice',...answer});}};</script>''')
markup=markup.replace('<head>','<head><script>window.fetch=async(u)=>({ok:true,json:async()=>apiBridge(u)});</script>')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.expose_function('apiBridge',lambda u:{'decks':[{'key':'default','name':'Modern Chinese','count':len(cards),'noaudio':data['noaudio'],'invalid':len(data['invalid'])}]} if u=='/api/decks' else {'cards':cards});page.set_content(markup);page.wait_for_function("!document.querySelector('#start').disabled",timeout=5000)
 def start():
  page.click('#start');page.locator('#study').wait_for(state='visible',timeout=5000);assert page.evaluate("document.activeElement.classList.contains('entry')")
 def answer(s):
  for ch in s:page.keyboard.press(ch)
  page.keyboard.press('Enter');page.locator('#result').wait_for(state='visible')
 def home():
  page.click('#restart');page.locator('#welcome').wait_for(state='visible');page.wait_for_function('!progressBusy')
 # Empty mistake mode
 page.select_option('#mode','mistake');assert page.locator('#start').is_disabled();assert 'No matching mistakes' in page.locator('#srsInfo').inner_text()
 # Daily: deliberately wrong tone then choose Good; actual scheduling remains manual.
 page.select_option('#mode','daily');start();assert page.locator('#hanzi').inner_text()=='老師';answer('lao2shi1');assert 'tone error' in page.locator('#errors').inner_text();assert page.get_by_role('button',name='Good',exact=True).count()==1;page.get_by_role('button',name='Good',exact=True).click();page.wait_for_function("document.querySelector('#hanzi').textContent==='學生'");assert page.evaluate("document.activeElement.classList.contains('entry')");home();assert page.locator('#newCount').inner_text()=='19';before=page.evaluate('JSON.stringify([...saved])')
 # Free: all cards available, even the one just rated, and daily quota unchanged.
 page.select_option('#mode','free');assert page.locator('#dailySettings').is_hidden();start();assert page.locator('#hanzi').inner_text()=='老師';answer('lao3shi1');assert page.locator('#verdict').inner_text()=='Correct!';assert page.get_by_role('button',name='Good',exact=True).count()==0;page.get_by_role('button',name='Next Card').click();page.wait_for_function("document.querySelector('#hanzi').textContent==='學生'");assert page.evaluate("document.activeElement.classList.contains('entry')");answer('xue2sheng2');page.get_by_role('button',name='Next Card').click();page.wait_for_function('index===2');home();assert page.evaluate('JSON.stringify([...saved])')==before;assert page.locator('#newCount').inner_text()=='19';
 # Mistake: old wrong remains even if subsequent correct; filtering and order.
 page.select_option('#mode','mistake');assert '2 cards' in page.locator('#start').inner_text();page.select_option('#mistakeFilter','spelling');assert page.locator('#start').is_disabled();page.select_option('#mistakeFilter','tone');assert '2 cards' in page.locator('#start').inner_text();start();assert page.locator('#hanzi').inner_text()=='學生';answer('xue2sheng1');page.get_by_role('button',name='Next Card').click();page.wait_for_function("document.querySelector('#hanzi').textContent==='老師'");answer('lao3shi1');page.get_by_role('button',name='Next Card').click();page.locator('#finish').wait_for(state='visible');assert 'FSRS unchanged' in page.locator('#summary').inner_text();home();assert page.evaluate('JSON.stringify([...saved])')==before;assert page.evaluate("logs.filter(x=>x.mode==='daily').length")==1
 page.set_viewport_size({'width':375,'height':812});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');assert not errors,errors;print('Browser bridge: all 3 modes, mistake filters, rating, next card, autofocus, unchanged FSRS/daily count, mobile layout passed.');b.close()
