#!/usr/bin/env python3
"""Проверка релизной сборки против текущего main: seed и URL/PTR совпадают, есть KBZHU_RELEASE=1, в boot-скрипте нет тестовой обвязки,
doctype и title «Не на глазок». Копирует сборку в <выход> и печатает 'build <KBZHU_BUILD> <sha1[:10]>'. Запуск: release2.py <mainprev> <сборка> <выход>"""
import json, sys, hashlib, re, shutil
prev, built, out = sys.argv[1:4]
a = open(prev, encoding='utf-8').read(); b = open(built, encoding='utf-8').read()
def js_value(h, name):
    k = 'window.' + name + '='
    if k not in h: return None
    i = h.index(k) + len(k)
    return json.JSONDecoder().raw_decode(h[i:])[0]
for n in ('KBZHU_SEED', 'KBZHU_URL', 'KBZHU_PTR'):
    assert js_value(a, n) == js_value(b, n), n + ' отличается от main'
assert 'window.KBZHU_RELEASE=1;' in b, 'нет KBZHU_RELEASE=1'
boot = b[b.index('window.KBZHU_SEED=') - 2000:b.index('window.KBZHU_SEED=')]
assert 'KBZHU_TEST' not in boot and '__realLS' not in boot, 'тестовая обвязка в boot-скрипте'
assert 'KBZHU_TEST=1' not in b and 'window.__realLS=real' not in b, 'тестовая обвязка в файле'
assert b.lstrip().lower().startswith('<!doctype html'), 'нет doctype'
t = re.search(r'<title>(.*?)</title>', b).group(1)
assert t == 'Не на глазок', 'title: ' + t
bn = re.search(r'window\.KBZHU_BUILD=(\d+);', b).group(1)
shutil.copy(built, out)
print('build', bn, hashlib.sha1(open(out, 'rb').read()).hexdigest()[:10])
