#!/usr/bin/env python3
"""Minimal fake `uci` for testing the first-boot scripts without a router.
State lives in $FAKE_UCI_DB (JSON). Supports: set get show delete add_list add commit, -q flag,
@type[N] / @type[-1] addressing."""
import json, os, sys

DB = os.environ['FAKE_UCI_DB']
db = json.load(open(DB))      # {config: {section: {".type": t, opt: val|[vals]}}, "_order": {config: [names]}}
args = [a for a in sys.argv[1:] if a != '-q']
cmd, rest = args[0], args[1:]

def order(cfg):
    return db.setdefault('_order', {}).setdefault(cfg, [])

def resolve(cfg, sec):
    if sec.startswith('@'):
        t, idx = sec[1:].rstrip(']').split('[')
        idx = int(idx)
        names = [n for n in order(cfg) if db[cfg][n]['.type'] == t]
        if not names: return None
        try: return names[idx]
        except IndexError: return None
    return sec if sec in db.get(cfg, {}) else None

def split(path):
    p = path.split('.')
    return (p + [None, None])[:3]

def save():
    json.dump(db, open(DB, 'w'))

if cmd == 'set':
    path, val = rest[0].split('=', 1)
    cfg, sec, opt = split(path)
    db.setdefault(cfg, {})
    name = resolve(cfg, sec)
    if opt is None:                      # create named section
        db[cfg][sec] = {'.type': val}; order(cfg).append(sec)
    else:
        if name is None: sys.exit(1)
        db[cfg][name][opt] = val
elif cmd == 'get':
    cfg, sec, opt = split(rest[0])
    name = resolve(cfg, sec)
    if name is None: sys.exit(1)
    if opt is None: print(db[cfg][name]['.type']); sys.exit(0)
    if opt not in db[cfg][name]: sys.exit(1)
    v = db[cfg][name][opt]; print(' '.join(v) if isinstance(v, list) else v)
elif cmd == 'show':
    cfg = rest[0]
    for n in order(cfg):
        print('%s.%s=%s' % (cfg, n, db[cfg][n]['.type']))
        for k, v in db[cfg][n].items():
            if k == '.type': continue
            for x in (v if isinstance(v, list) else [v]):
                print("%s.%s.%s='%s'" % (cfg, n, k, x))
elif cmd == 'delete':
    cfg, sec, opt = split(rest[0])
    name = resolve(cfg, sec)
    if name is None or opt is None or opt not in db[cfg][name]: sys.exit(1)
    del db[cfg][name][opt]
elif cmd == 'add_list':
    path, val = rest[0].split('=', 1)
    cfg, sec, opt = split(path)
    name = resolve(cfg, sec)
    if name is None: sys.exit(1)
    cur = db[cfg][name].get(opt, [])
    if not isinstance(cur, list): cur = [cur]
    db[cfg][name][opt] = cur + [val]
elif cmd == 'add':
    cfg, t = rest[0], rest[1]
    name = 'cfg%06d' % len(order(cfg))
    db.setdefault(cfg, {})[name] = {'.type': t}; order(cfg).append(name); print(name)
elif cmd == 'commit':
    pass
else:
    sys.exit(2)
save()
