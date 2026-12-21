"""Public trend feeds. Each adapter returns a small, portable point-in-time snapshot.
The Bilibili, Zhihu and Kuaishou field mappings adapt NewsNow (MIT, public/credits.txt).
"""
import datetime as dt
import html
import json
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

TZ = dt.timezone(dt.timedelta(hours=8))
BOARDS = ('douyin', 'weibo', 'bilibili', 'zhihu', 'kuaishou', 'x')


def now():
    return dt.datetime.now(TZ)


def read(url, referer=None, raw=False):
    headers = {'Accept': '*/*'}
    if 'kuaishou.com/' not in url:
        headers['User-Agent'] = 'Mozilla/5.0 (compatible; Rebangji/1.0; public trend reader)'
    if referer:
        headers['Referer'] = referer
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=24 if 'kuaishou.com/' in url else 13) as response:
        text = response.read(4_000_000).decode('utf-8')
    return text if raw else json.loads(text)


def number(text):
    if text is None:
        return None
    match = re.search(r'([\d.]+)\s*([万亿]?)', str(text).replace(',', ''))
    if match:
        return round(float(match[1]) * {'': 1, '万': 10000, '亿': 100000000}[match[2]])
    return None


def item(rank, text, heat=None, label=None, question=None):
    return [int(rank) if rank is not None else None, text.strip()[:500], number(heat),
            label if label in ('新', '爆', '热', '沸', '升', '置顶') else '',
            question if question and re.fullmatch(r'\d{5,24}', str(question)) else '']


def snapshot(board, rows, source='direct', at=None):
    rows = [r for r in rows if r[1]]
    if len(rows) < 3:
        raise ValueError('incomplete list')
    seen = set()
    unique = []
    for row in rows:
        if row[1] not in seen:
            seen.add(row[1])
            unique.append(row)
    rows = unique
    return dict(id=board, at=(at or now()).astimezone(TZ).isoformat(timespec='seconds'),
                source=source, items=rows)


def douyin():
    data = read('https://www.iesdouyin.com/web/api/v2/hotsearch/billboard/word/')
    at = dt.datetime.strptime(data['active_time'], '%Y-%m-%d %H:%M:%S').replace(tzinfo=TZ)
    return snapshot('douyin', [item(i, row['word'], row.get('hot_value'))
                               for i, row in enumerate(data['word_list'], 1)], at=at)


def weibo():
    data = read('https://weibo.com/ajax/side/hotSearch', 'https://weibo.com/')['data']
    return snapshot('weibo', [item(row['realpos'], row['word'], row.get('num'), row.get('icon_desc'))
                              for row in data['realtime'] if row.get('realpos')])


def bilibili():
    try:
        rows = read('https://s.search.bilibili.com/main/hotword?limit=30')['list']
        if not rows:
            raise ValueError()
    except Exception:
        rows = read('https://api.bilibili.com/x/web-interface/search/square?limit=20')['data']['trending']['list']
    return snapshot('bilibili', [item(i, row.get('show_name') or row['keyword'], row.get('heat_score'))
                                 for i, row in enumerate(rows, 1)])


def zhihu():
    data = read('https://www.zhihu.com/api/v3/feed/topstory/hot-list-web?limit=30&desktop=true')
    return snapshot('zhihu', [item(i, t['title_area']['text'], t.get('metrics_area', {}).get('text'),
                                   question=t.get('link', {}).get('url', '').split('/')[-1])
                              for i, t in enumerate((r['target'] for r in data['data']), 1)])


def kuaishou():
    text = read('https://www.kuaishou.com/?isHome=1', raw=True)
    start = re.search(r'window\.__APOLLO_STATE__\s*=\s*', text)
    client = json.JSONDecoder().raw_decode(text, start.end())[0]['defaultClient']
    hot = client['ROOT_QUERY']['visionHotRank({"page":"home"})']['id']
    rows = [client[ref['id']] for ref in client[hot]['items']]
    return snapshot('kuaishou', [item(r['rank'], r['name'], r.get('hotValue'), r.get('tagType'))
                                 for r in rows if r.get('rank') and r.get('tagType') != '置顶'])


def twitter():
    text = read('https://trends24.in/', raw=True)
    at = re.search(r'data-timestamp=["\x27]?([0-9.]+)[^>]*>[^<]*</h3>\s*<ol', text)
    stamp = dt.datetime.fromtimestamp(float(at[1]), TZ)
    first = text[at.end():].split('</ol>')[0]
    rows = []
    for li in first.split('</li>'):
        match = re.search(r'class=["\x27]?trend-link[^>]*>([^<]+)</a>', li)
        count = re.search(r'data-count=["\x27]?(\d+)', li)
        if match:
            rows.append(item(len(rows)+1, html.unescape(match[1]), count[1] if count else None))
    return snapshot('x', rows, 'trends24', stamp)


def backup(board, data):
    row = next(x for x in data['boards'] if x['platform'] == board and x['ok'])
    at = dt.datetime.fromisoformat(row['fetched_at'][:19]).replace(tzinfo=TZ)
    return snapshot(board, [item(r['rank'], r['title'], r.get('hot'), r.get('tag'))
                            for r in row['items']], 'solar', at)


def daily(board, data):
    stamp = dt.datetime.fromisoformat(data['fetched_at'].replace('Z', '+00:00'))
    rows = []
    for r in data['items']:
        if r['rank'] < 1 or r.get('label') == '置顶':
            continue
        qid = (r.get('url') or '').split('/')[-1] if board == 'zhihu' else None
        rows.append(item(r['rank'], r['keyword'], r.get('heat'), r.get('label'), qid))
    return snapshot(board, rows, 'daily', stamp)


def daily_due(latest, current):
    day = (current - dt.timedelta(hours=12)).date()
    boundary = day.isoformat() + 'T12:00:00'
    return [b for b in BOARDS if latest.get(b, {}).get('at', '') < boundary]


def collect(allow_daily=None):
    latest = {}
    with ThreadPoolExecutor(max_workers=4) as pool:
        jobs = {pool.submit(f): b for b, f in zip(BOARDS, (douyin, weibo, bilibili, zhihu, kuaishou, twitter))}
        for job in as_completed(jobs):
            b = jobs[job]
            try:
                latest[b] = job.result()
            except Exception as e:
                print('primary', b, type(e).__name__, getattr(e, 'code', ''), type(getattr(e, 'reason', e)).__name__, flush=True)
    if 'douyin' not in latest or 'weibo' not in latest:
        try:
            solar = read('https://solarhell.github.io/hot-search-crawler/latest.json')
            for b in ('weibo', 'douyin'):
                if b not in latest:
                    latest[b] = backup(b, solar)
        except Exception as e:
            print('solar', type(e).__name__, flush=True)
    for b in BOARDS:
        if b not in latest and (allow_daily is None or b in allow_daily):
            try:
                latest[b] = daily(b, read('https://api.feedmcp.com/v1/trends/' + b))
            except Exception as e:
                print('daily', b, type(e).__name__, getattr(e, 'code', ''), flush=True)
    return latest
