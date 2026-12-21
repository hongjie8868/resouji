"""Build a standalone GitHub Pages site. The scheduled runner only needs Python's standard library."""
import argparse
import datetime as dt
import gzip
import json
import os
from pathlib import Path
import shutil

from archive import merge
from sources import BOARDS, collect, now, read

BASE = Path(__file__).resolve().parent
SITE = BASE / '_site'
DATA = BASE / 'snapshots'


def output(file, obj):
    file.write_text(json.dumps(obj, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')


def build(offline=False):
    current = now()
    today = current.date()
    start = (today - dt.timedelta(days=89)).isoformat()
    with gzip.open(BASE / 'seed.json.gz', 'rt', encoding='utf-8') as f:
        seed = json.load(f)
    archive, latest = seed['history'], {}
    merge(archive, latest, seed['latest'], today)
    DATA.mkdir(exist_ok=True)
    for path in sorted(DATA.glob('????-??-??.json')):
        if path.stem < start:
            path.unlink()
        else:
            merge(archive, latest, json.loads(path.read_text(encoding='utf-8')), today)
    if not offline:
        origin = os.getenv('SITE_URL')
        if origin:
            try:
                previous = read(origin.rstrip('/') + '/api/latest.json')
                merge(archive, latest, previous, today)
            except Exception as e:
                print('Previous deployment not available:', type(e).__name__)
        last_daily = (current - dt.timedelta(hours=12)).date().isoformat()
        need = [k for k in BOARDS if latest.get(k, {}).get('at', '')[:10] < last_daily]
        merge(archive, latest, collect(need), today)
        # Keep one file per day. Save an early safety copy and refine it around noon.
        for day in [today - dt.timedelta(days=1), today]:
            key = day.isoformat()
            dest = DATA / (key + '.json')
            if key not in archive:
                continue
            if not dest.exists() or day < today or current.hour >= 12:
                output(dest, archive[key])
    assert set(latest) == set(BOARDS)
    for b, row in latest.items():
        print(b, row['source'], row['at'], len(row['items']))
    shutil.copytree(BASE / 'public', SITE, dirs_exist_ok=True)
    api = SITE / 'api'
    api.mkdir(exist_ok=True)
    output(api / 'latest.json', {b:latest[b] for b in BOARDS})
    output(api / 'history.json', archive)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--offline', action='store_true')
    build(**vars(parser.parse_args()))
