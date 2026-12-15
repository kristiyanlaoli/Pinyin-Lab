"""Upload Pinyin Lab default audio using Supabase S3 credentials (not API keys).
Place in tools/ beside apkg.py. Requires boto3 and zstandard.
"""
import argparse
import getpass
import json
import re
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit

BUCKET = 'pinyin-lab-audio'
ROOT = Path(__file__).resolve().parent.parent


def validate_endpoint(endpoint):
    p = urlsplit(endpoint.strip().rstrip('/'))
    if (p.scheme != 'https' or not re.fullmatch(r'[a-z0-9]+(?:\.storage)?\.supabase\.co', p.netloc)
            or p.path != '/storage/v1/s3' or p.query or p.fragment):
        raise ValueError('Copy the complete HTTPS S3 endpoint from Supabase Storage settings.')
    return p.geturl()


def make_client(endpoint, region, access, secret):
    import boto3
    from botocore.config import Config
    return boto3.client('s3', endpoint_url=validate_endpoint(endpoint), region_name=region,
                        aws_access_key_id=access, aws_secret_access_key=secret,
                        config=Config(signature_version='s3v4', s3={'addressing_style': 'path'},
                                      retries={'mode': 'standard', 'total_max_attempts': 4},
                                      request_checksum_calculation='when_required',
                                      response_checksum_validation='when_required',
                                      connect_timeout=15, read_timeout=60, max_pool_connections=8))


def put_audio(client, deck, uid, data):
    if not re.fullmatch(r'[A-Za-z0-9_-]+', str(uid)) or not data:
        raise ValueError('Invalid audio ID or empty data')
    key = f'{deck}/{uid}.mp3'
    result = client.put_object(Bucket=BUCKET, Key=key, Body=data,
                               ContentType='audio/mpeg', CacheControl='max-age=86400')
    if result.get('ResponseMetadata', {}).get('HTTPStatusCode') != 200:
        raise RuntimeError('Storage did not confirm upload')
    return key


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('apkg', type=Path)
    p.add_argument('--limit', type=int)
    p.add_argument('--deck', type=int, choices=(1,2), required=True)
    a = p.parse_args()
    if a.limit is not None and a.limit < 1:
        p.error('--limit must be positive')
    if not a.apkg.is_file():
        p.error('APKG not found')
    from apkg import Package
    from prepare_public_decks import fingerprint
    manifest = json.loads((ROOT/'local/default.json').read_text(encoding='utf-8'))
    deck = manifest['decks'][a.deck-1]
    if deck['key'] != 'public-'+fingerprint(a.apkg)[:32]:
        p.error('APKG does not match selected deck. Check --deck and input file.')
    cards = [c for c in deck['cards'] if c['audio']]
    total = len(cards)
    cards = cards[:a.limit] if a.limit is not None else cards
    if not cards:
        p.error('No audio found')
    print('Public audio is downloadable by anyone. Confirm distribution rights and available quota.')
    if input('Type PUBLISH to continue: ').strip() != 'PUBLISH':
        return
    endpoint = validate_endpoint(input('S3 Endpoint: '))
    region = input('S3 Region: ').strip()
    access = getpass.getpass('S3 Access Key ID (hidden): ').strip()
    secret = getpass.getpass('S3 Secret Access Key (hidden): ').strip()
    if not all((region, access, secret)) or access.startswith('sb_') or secret.startswith('sb_'):
        p.error('Use the S3 access key pair and region, not Supabase API keys.')
    client = make_client(endpoint, region, access, secret)
    errors = []
    success = 0
    def safe(e):
        return str(e).replace(secret, '[REDACTED]').replace(access, '[REDACTED]')
    pkg = Package(a.apkg)
    try:
        first = cards[0]
        print('Testing first audio via S3...', flush=True)
        try:
            key = put_audio(client, deck['key'], first['uid'], pkg.audio(first['audio']))
        except Exception as e:
            raise SystemExit('First upload failed: ' + safe(e)) from None
        success = 1
        print(f'{success}/{len(cards)} succeeded; 0 errors ({key})', flush=True)
        with ThreadPoolExecutor(max_workers=6) as pool:
            for start in range(1, len(cards), 24):
                jobs = []
                for c in cards[start:start+24]:
                    try:
                        jobs.append((c['uid'], pool.submit(put_audio, client, deck['key'], c['uid'], pkg.audio(c['audio']))))
                    except Exception as e:
                        errors.append(f"{c['uid']}: {safe(e)}")
                for uid, job in jobs:
                    try:
                        job.result()
                        success += 1
                    except Exception as e:
                        errors.append(f'{uid}: {safe(e)}')
                print(f'{success}/{len(cards)} succeeded; {len(errors)} errors', flush=True)
                if errors:
                    break
    finally:
        pkg.close()
        client.close()
    if errors:
        Path('audio-upload-errors.txt').write_text('\n'.join(errors), encoding='utf-8')
        raise SystemExit('Stopped after a failed batch. See audio-upload-errors.txt; rerun safely.')
    print('Completed.' + (' Verify both public decks before setting PINYIN_AUDIO_READY=yes.' if success == total else ' Test only; do not enable PINYIN_AUDIO_READY yet.'))


if __name__ == '__main__':
    main()
