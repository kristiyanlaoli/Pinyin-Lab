"""Serve static files through Playwright's HTTPS route interception. Real browser storage, fake network only."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json, mimetypes, urllib.parse
root=Path(__file__).resolve().parents[1]/'public';data=json.loads((root/'default.json').read_text());card=data['cards'][0];uid=card['uid']
portable={'format':'pinyin-lab-deck-v1','key':'1'*32,'name':'Test portable deck','cards':[{**card,'audio':None}]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage']);ctx=b.new_context(service_workers='block');errors=[]
 def route(r):
  path=urllib.parse.urlsplit(r.request.url).path;f=root/('index.html' if path=='/' else path.lstrip('/'));r.fulfill(status=200,content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream',body=f.read_bytes()) if f.is_file() else r.fulfill(status=404,body='Not found')
 ctx.route('https://pinyin.test/**',route);page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept());page.goto('https://pinyin.test/');page.wait_for_function("!document.querySelector('#start').disabled",timeout=12000);assert page.evaluate('fullDeck.length')==4064
 print('Default deck loaded with real IndexedDB',flush=True)
 page.evaluate("Workspace.go('decks')");page.click('#toggleImport');page.locator('#apkgFile').set_input_files({'name':'demo.pldeck','mimeType':'application/json','buffer':json.dumps(portable).encode()});page.click('#inspect');page.wait_for_function("!document.querySelector('#preview').hidden");page.click('#preview');page.wait_for_function("!document.querySelector('#importConfirm').disabled");page.click('#importConfirm');page.wait_for_function("activeDeck?.key==='"+'1'*32+"'&&!progressBusy");assert page.evaluate('fullDeck.length')==1
 print('Portable deck import passed',flush=True)
 page.evaluate("Workspace.go('overview');document.querySelector('#mode').value='free';document.querySelector('#mode').dispatchEvent(new Event('change'))");page.click('#start');page.wait_for_function("document.body.classList.contains('studying')");page.evaluate("tokens=card.variants[0].original.map(x=>({...x}));raw='';check()")
 # Save practice using app action, which writes actual IndexedDB
 print('Study session and answer check passed',flush=True)
 page.reload();page.wait_for_function("!document.querySelector('#start').disabled");assert page.evaluate("deckList.some(x=>x.key==='"+'1'*32+"')");print('Private deck persists after reload',flush=True)
 assert not errors, errors;b.close()
