"""Extract or upload the default deck audio, only if you have distribution permission.
Usage: python tools/upload_default_audio.py PATH.apkg --extract DIRECTORY
       python tools/upload_default_audio.py PATH.apkg --upload
Never put the server key in frontend files, Git, Vercel public environment variables or chat.
"""
import argparse, getpass, json, os, re, time, urllib.request, urllib.error
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from apkg import Package
ROOT=Path(__file__).resolve().parent.parent

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('apkg',type=Path);g=p.add_mutually_exclusive_group(required=True);g.add_argument('--extract',type=Path);g.add_argument('--upload',action='store_true');p.add_argument('--limit',type=int);a=p.parse_args()
 d=json.loads((ROOT/'local/default.json').read_text(encoding='utf-8'));cards=[c for c in d['cards'] if c['audio']];cards=cards[:a.limit] if a.limit else cards
 if a.upload:
  print('Public audio will be downloadable by anyone. Confirm distribution rights and available quota.')
  if input('Type PUBLISH to continue: ')!='PUBLISH':return
  url=(os.getenv('PINYIN_SUPABASE_URL') or input('Supabase project URL: ')).strip().rstrip('/')
  if not re.fullmatch(r'https://[a-z0-9-]+\.supabase\.co',url):raise ValueError('Invalid project URL')
  secret=os.getenv('PINYIN_STORAGE_SECRET') or getpass.getpass('Supabase server secret or legacy service_role key (hidden): ')
  if not secret or secret.startswith('sb_publishable_'):raise ValueError('Server-side storage key required')
  # Modern Supabase secret keys use apikey; legacy JWT keys also use Bearer.
  headers={'apikey':secret,'Content-Type':'audio/mpeg','x-upsert':'true','cache-control':'86400'}
  if not secret.startswith('sb_secret_'):headers['Authorization']='Bearer '+secret
 else:a.extract.mkdir(parents=True,exist_ok=True)
 pkg=Package(a.apkg);errors=[];success=0
 def put(item):
  uid,data=item;name=uid+'.mp3'
  if a.extract:(a.extract/name).write_bytes(data);return uid
  for attempt in range(4):
   try:
    req=urllib.request.Request(url+'/storage/v1/object/pinyin-lab-audio/default/'+name,data=data,headers=headers,method='POST')
    with urllib.request.urlopen(req,timeout=60) as r:r.read()
    return uid
   except (urllib.error.URLError,TimeoutError) as e:
    if attempt==3:raise RuntimeError(f'{uid}: HTTP {getattr(e,"code","network error")}') from None
    time.sleep(2**attempt)
 try:
  with ThreadPoolExecutor(max_workers=6) as ex:
   # Bounded batches avoid retaining the entire APKG in memory.
   for start in range(0,len(cards),24):
    jobs=[]
    for c in cards[start:start+24]:
     try:jobs.append(ex.submit(put,(c['uid'],pkg.audio(c['audio']))))
     except Exception as e:errors.append(c['uid']+': '+str(e))
    for j in jobs:
     try:j.result();success+=1
     except Exception as e:errors.append(str(e))
    print(f'{success}/{len(cards)} succeeded; {len(errors)} errors',flush=True)
 finally:pkg.close()
 if errors:
  Path('audio-upload-errors.txt').write_text('\n'.join(errors),encoding='utf-8');raise SystemExit('Some audio failed. See audio-upload-errors.txt. Rerun safely before enabling PINYIN_AUDIO_READY.')
 print('Completed. '+('Set PINYIN_AUDIO_READY=yes only after a complete upload.' if a.upload and not a.limit else ''))
if __name__=='__main__':main()
