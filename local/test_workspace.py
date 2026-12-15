"""Native Chromium IndexedDB, using intercepted HTTP origin and fixture deck API; no real audio/backend."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).parent;data=json.loads((root/'default.json').read_text());cards=data['cards'];origin='http://pinyin.test';errors=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage']);ctx=b.new_context(viewport={'width':1280,'height':800});page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  u=r.request.url.split('?',1)[0].replace(origin,'');
  if u=='/api/decks':r.fulfill(json={'decks':[{'key':'default','name':'Modern Chinese','count':len(cards),'noaudio':data['noaudio'],'invalid':len(data['invalid'])}]});return
  if u=='/api/cards':r.fulfill(json={'cards':cards});return
  if u=='/api/audio':r.fulfill(status=404,body='');return
  f=root/('index.html' if u=='/' else u.lstrip('/'))
  if f.is_file():r.fulfill(path=f,content_type='text/html' if f.suffix=='.html' else 'text/css' if f.suffix=='.css' else 'text/javascript');return
  r.fulfill(status=404,body='')
 ctx.route(origin+'/**',route);page.goto(origin);page.wait_for_function("!document.querySelector('#start').disabled",timeout=15000)
 assert page.locator('#sidebar').is_visible();page.click('#collapse');assert page.locator('#sidebar').evaluate("el=>el.classList.contains('collapsed')");page.click('#collapse')
 def nav(key):page.locator(f'#sideNav [data-go={key}]').click();page.locator('#'+key+'Page').wait_for(state='visible')
 def start():
  page.click('#start');page.locator('#study').wait_for(state='visible');assert page.evaluate("document.activeElement.classList.contains('entry')");assert page.locator('#sidebar').is_hidden()
 def answer(s):
  for ch in s:page.keyboard.press(ch)
  page.keyboard.press('Enter');page.locator('#result').wait_for(state='visible')
 def home():page.click('#restart');page.locator('#welcome').wait_for(state='visible');page.wait_for_function('!progressBusy')
 page.select_option('#mode','mistake');assert page.locator('#start').is_disabled();page.select_option('#mode','daily');start();assert page.locator('#hanzi').inner_text()=='老師';answer('lao2shi1');assert 'tone error' in page.locator('#errors').inner_text();page.get_by_role('button',name='Good',exact=True).click();page.wait_for_function("document.querySelector('#hanzi').textContent==='學生'");assert page.evaluate("document.activeElement.classList.contains('entry')");home();assert page.locator('#newCount').inner_text()=='19';before=page.evaluate("async()=>JSON.stringify([...(await Progress.read('default')).states])")
 page.select_option('#mode','free');start();answer('lao3shi1');page.get_by_role('button',name='Next Card').click();page.wait_for_function("index===1");home();assert page.evaluate("async()=>JSON.stringify([...(await Progress.read('default')).states])")==before
 page.select_option('#mode','mistake');assert '1 card' in page.locator('#start').inner_text();start();answer('lao3shi1');page.get_by_role('button',name='Next Card').click();page.locator('#finish').wait_for(state='visible');home();assert page.evaluate("async()=>JSON.stringify([...(await Progress.read('default')).states])")==before
 nav('stats');page.wait_for_function("document.querySelector('#statsContent').textContent.includes('Tone accuracy')");assert '3 answers with tone-level data' in page.locator('#statsContent').inner_text();assert '66.7%' in page.locator('#statsContent').inner_text();page.select_option('#statsMode','daily');assert '1 answer with tone-level data' in page.locator('#statsContent').inner_text();page.select_option('#statsMode','all');page.screenshot(path='/tmp/pinyin-v06-stats.png',full_page=True)
 nav('history');page.wait_for_function("document.querySelector('#historyContent').textContent.includes('Showing 3 of 3')");nav('settings');page.select_option('#theme','light');assert page.evaluate("document.documentElement.dataset.theme")=='light';page.select_option('#theme','dark');nav('decks');assert page.locator('#deckLibrary').inner_text().find('Modern Chinese')>=0;nav('overview');page.reload();page.wait_for_function("document.querySelector('#newCount').textContent==='19'");assert page.evaluate("async()=> (await Progress.read('default')).logs.length")==3
 page.screenshot(path='/tmp/pinyin-v06-overview.png',full_page=True);page.set_viewport_size({'width':375,'height':812});assert page.locator('#bottomNav').is_visible();assert page.locator('#sidebar').is_hidden();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.locator('#bottomNav [data-go=stats]').click();page.wait_for_function("document.querySelector('#statsContent').textContent.includes('Tone accuracy')");assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.locator('#bottomNav [data-go=overview]').click();page.select_option('#mode','free');start();assert page.locator('#bottomNav').is_hidden();answer('lao3shi1');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.screenshot(path='/tmp/pinyin-v06-study-mobile.png',full_page=True);assert not errors,errors;print('Chromium: native IndexedDB persistence across reload, modes, autofocusing, navigation, real-data analytics, filtering, themes, mobile width passed. API/audio simulated.');ctx.close();b.close()
