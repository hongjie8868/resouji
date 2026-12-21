import datetime as dt
from sources import BOARDS


def merge(archive, latest, incoming, today):
    # Retain one observation per day closest to 12:00 Beijing time.
    def noon_distance(s):
        t = dt.datetime.fromisoformat(s['at'])
        return abs(t.hour * 3600 + t.minute * 60 + t.second - 43200)
    first = (today - dt.timedelta(days=89)).isoformat()
    for board, row in incoming.items():
        if board not in BOARDS or not row or row['at'][:10] > today.isoformat():
            continue
        if row['at'] >= latest.get(board, {}).get('at', ''):
            latest[board] = row
        day = row['at'][:10]
        current = archive.setdefault(day, {}).get(board)
        if not current or noon_distance(row) < noon_distance(current):
            archive[day][board] = row
    for day in list(archive):
        if not first <= day <= today.isoformat():
            del archive[day]
