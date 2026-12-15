"""Convert an APKG to a portable .pldeck (offline, no uploads).
Usage: python tools/export_deck.py PATH.apkg [--existing LOCAL_DECK_FOLDER]
"""
import argparse, base64, hashlib, json, mimetypes, re
from pathlib import Path
from apkg import Package

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('apkg',type=Path);p.add_argument('--existing',type=Path,help='Folder local_decks/<key> to preserve existing identity and field mapping');p.add_argument('--auto',action='store_true');p.add_argument('--private-default',action='store_true',help='Preserve Modern Chinese default deck review identity (personal use only)');p.add_argument('--name');p.add_argument('--output',type=Path);a=p.parse_args()
 pkg=Package(a.apkg)
 try:
  if a.existing:
   key=a.existing.name;data=json.loads((a.existing/'deck.json').read_text(encoding='utf-8'));name=a.name or data['name']
   if not re.fullmatch('[0-9a-f]{32}',key):raise ValueError('Invalid existing deck folder name')
  else:
   with a.apkg.open('rb') as src:key=hashlib.file_digest(src,'sha256').hexdigest()[:32]
   name=a.name or a.apkg.stem;mapping={}
   for m in pkg.inspect():
    print('\nNote type:',m['mid'],'|',m['count'],'notes')
    for i,f in enumerate(m['fields']):print(i,f,':',m['sample'][i][:100])
    if not a.auto and input('Include this note type? [Y/n] ').strip().lower()=='n':continue
    fields=m['mapping'].copy()
    if not a.auto:
     for k,i in fields.items():
      v=input(f'{k} [{i}: {m["fields"][i] if i>=0 else "Ignore"}] (Enter keeps, -1 ignores): ').strip()
      if v:fields[k]=int(v)
    if fields['hanzi']<0 or fields['pinyin']<0:print('Skipped: required fields missing');continue
    mapping[m['mid']]=fields
   data=pkg.convert(mapping)
  if not data['cards']:raise ValueError('No valid cards')
  if a.private_default:
   expected=json.loads((Path(__file__).resolve().parents[1]/'local/default.json').read_text(encoding='utf-8'))
   if {c['uid'] for c in data['cards']}!={c['uid'] for c in expected['cards']}:raise ValueError('This is not the original Modern Chinese default deck')
   key='default';name='Modern Chinese (personal copy)'
  dest=a.output or a.apkg.with_suffix('.pldeck');temp=dest.with_suffix(dest.suffix+'.tmp');count=len(data['cards']);noaudio=0
  with temp.open('w',encoding='utf-8') as f:
   f.write('{"format":"pinyin-lab-deck-v1","key":'+json.dumps(key)+',"name":'+json.dumps(name,ensure_ascii=False)+',"cards":[')
   for i,c in enumerate(data['cards']):
    c=dict(c);audio=c['audio'];c['audio']=None
    if audio:
     mime=mimetypes.guess_type(audio)[0] or ('audio/mpeg' if audio.lower().endswith('.mp3') else '')
     if mime in ('audio/mpeg','audio/mp3','audio/ogg','audio/wav','audio/x-wav','audio/mp4','audio/aac','audio/flac','audio/webm','audio/x-m4a'):
      try:c['audio']='data:'+mime+';base64,'+base64.b64encode(pkg.audio(audio)).decode()
      except Exception as e:print('Audio skipped:',c['uid'],str(e))
    noaudio+=not c['audio'];f.write((',' if i else '')+json.dumps(c,ensure_ascii=False,separators=(',',':')))
    if (i+1)%200==0:print(f'{i+1}/{count}',flush=True)
   f.write(']}')
  temp.replace(dest);print(f'Exported {count} cards; {noaudio} without audio; {len(data.get("invalid",[]))} skipped.\n{dest}')
 finally:pkg.close()
if __name__=='__main__':main()
