"""Replace the old public deck with exactly two APKG decks. Preview unless --apply."""
import argparse
import hashlib
import json
from pathlib import Path
from apkg import Package

ROOT = Path(__file__).resolve().parent.parent

def fingerprint(path):
    digest=hashlib.sha256()
    with Path(path).open('rb') as f:
        for block in iter(lambda: f.read(1024*1024), b''):
            digest.update(block)
    return digest.hexdigest()

def prepare(path,name):
    if not path.is_file():
        raise ValueError(f'File not found: {path}')
    if not name.strip() or len(name.strip())>100:
        raise ValueError('Deck names must have 1–100 characters')
    key='public-'+fingerprint(path)[:32]
    pkg=Package(path)
    try:
        mapping={}
        for model in pkg.inspect():
            m=model['mapping']
            print(f"  Note type {model['mid']} ({model['count']} notes)")
            print('  '+', '.join(f'{k}={model["fields"][i] if i>=0 else "not found"}' for k,i in m.items()))
            if m['hanzi']<0 or m['pinyin']<0:
                raise ValueError('Cannot automatically map Hanzi/Pinyin; no files changed.')
            mapping[model['mid']]=m
        d=pkg.convert(mapping)
    finally:
        pkg.close()
    if not d['cards'] or len({c['uid'] for c in d['cards']})!=len(d['cards']):
        raise ValueError('Empty deck or duplicate UIDs; no files changed.')
    d.update(key=key,name=name.strip())
    print(f"{d['name']}: {len(d['cards'])} valid, {d['noaudio']} without audio, {len(d['invalid'])} invalid; key={key}")
    for c in d['cards'][:3]:
        print(' ',c['hanzi'],'|',c['pinyin'])
    return d

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('files',nargs=2,type=Path)
    p.add_argument('--names',nargs=2,required=True)
    p.add_argument('--apply',action='store_true')
    p.add_argument('--allow-skipped',action='store_true',help='Explicitly accept invalid cards being skipped')
    a=p.parse_args()
    try:
        decks=[prepare(f,n) for f,n in zip(a.files,a.names)]
        if decks[0]['key']==decks[1]['key']:
            raise ValueError('Choose two different APKG files.')
        if decks[0]['name'].casefold()==decks[1]['name'].casefold():
            raise ValueError('Use different deck names.')
        if any(d['invalid'] for d in decks) and a.apply and not a.allow_skipped:
            raise ValueError('Some cards are invalid; review preview and use --allow-skipped only if acceptable.')
        if not a.apply:
            print('Preview only. Run with --apply to replace both default manifests.')
            return
        raw=json.dumps({'decks':decks},ensure_ascii=False,separators=(',',':'))+'\n'
        for path in (ROOT/'local/default.json', ROOT/'public/default.json'):
            tmp=path.with_suffix('.json.tmp');tmp.write_text(raw,encoding='utf-8');tmp.replace(path)
        print('Both manifests replaced. Old FSRS history and private decks untouched.')
        print('Upload audio for deck 1 and deck 2 using upload_public_audio.py.')
    except (ValueError,OSError,KeyError) as e:
        p.exit(1,str(e)+'\n')

if __name__=='__main__': main()
