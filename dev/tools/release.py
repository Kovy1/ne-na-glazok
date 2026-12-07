#!/usr/bin/env python3
"""Из текущего main (index.html) достаёт встроенную базу KBZHU_SEED и адреса KBZHU_URL/KBZHU_PTR в копию dev:
live/ingredients/*.json, live/recipes/*.json, sync/script_url.txt, sync/pointer.txt. Запуск: release.py <mainprev.html> <каталог копии dev>"""
import json, os, re, sys, shutil
src, dst = sys.argv[1], sys.argv[2]
h = open(src, encoding='utf-8').read()
def js_value(name):
    i = h.index('window.' + name + '=') + len('window.' + name + '=')
    dec = json.JSONDecoder()
    v, end = dec.raw_decode(h[i:])
    return v
seed = js_value('KBZHU_SEED')
for kind, key in (('ingredients', 'ings'), ('recipes', 'recipes')):
    d = os.path.join(dst, 'live', kind)
    shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    for k, v in seed.get(key, {}).items():
        json.dump(v, open(os.path.join(d, k + '.json'), 'w', encoding='utf-8'), ensure_ascii=False)
for name, fn in (('KBZHU_URL', 'script_url.txt'), ('KBZHU_PTR', 'pointer.txt')):
    p = os.path.join(dst, 'sync', fn)
    if 'window.' + name + '=' in h:
        open(p, 'w', encoding='utf-8').write(js_value(name))
    elif os.path.exists(p):
        os.remove(p)
print('seed: ings', len(seed.get('ings', {})), 'recipes', len(seed.get('recipes', {})), 'url', 'window.KBZHU_URL=' in h, 'ptr', 'window.KBZHU_PTR=' in h)
