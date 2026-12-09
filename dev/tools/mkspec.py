"""Ресурсная спецификация 1С для репетиции миграции: собирается из настоящих ТТК (.docx) в той же разметке, что выгрузка 1С.
   Чтобы было похоже на реальный файл: часть ТТК в спецификацию не входит (останутся «ТТК без блюда»), есть блюда без файла ТТК,
   повторы названий и блюда без номера ТТК. Всё детерминировано: повторный запуск даёт тот же файл.
   python3 mkspec.py <папка с .docx> <выход.xlsx> <отчёт.json>"""
import sys, os, re, json, docx, openpyxl
src, out, rep = sys.argv[1:4]
files = sorted(os.path.join(d, f) for d, _, fs in os.walk(src) for f in fs if f.lower().endswith('.docx') and not f.startswith('~$'))
def num_of(t):
    m = re.search(r'КАРТА\s*№\s*([\d.]+)', t) ; return m.group(1).rstrip('.') if m else ''
dishes, probs = [], []
for f in files:
    try: d = docx.Document(f)
    except Exception as e: probs.append([os.path.basename(f), 'не читается']); continue
    txt = '\n'.join(p.text for p in d.paragraphs[:20])
    num = num_of(txt) or (re.search(r'№\s*([\d.]+)', os.path.basename(f)) or [None, ''])[1]
    m = re.search(r'Наименование блюда:\s*«(.+?)»\s*(\d[\d/ ,]*)?\s*(гр|г|мл|кг)?', txt)
    name = (m.group(1) if m else re.sub(r'^ТТК\s*№\s*[\d.]+\s*|\.docx$', '', os.path.basename(f))).strip().strip('«»')
    o = None
    for t in d.tables[:2]:
        for r in t.rows[:3]:
            for c in r.cells:
                o = o or re.search(r'1\s*порци\w*\s*(\d+)', c.text)
    o = o or re.search(r'(\d+)\s*(гр|г|мл)\.?\s*\.docx$', os.path.basename(f))
    out_g = int(o.group(1)) if o else 100
    rows = []
    for t in d.tables:
        if not any('Брутто' in c.text for r in t.rows[:4] for c in r.cells): continue
        for r in t.rows:
            c = [x.text.strip() for x in r.cells]
            if not re.fullmatch(r'\d+', c[0] or '') or len(c) < 4: continue
            g = (c[2] or c[3]).replace(',', '.')
            try: g = float(g)
            except ValueError: continue
            if g > 0: rows.append([re.sub(r'\s+', ' ', c[1]), g])
        break
    if not rows: probs.append([os.path.basename(f), 'нет таблицы рецептуры']); continue
    dishes.append({'name': name, 'num': num, 'out': out_g, 'rows': rows, 'file': os.path.basename(f)})
spec, orph = [], []
for i, d in enumerate(dishes):
    if i % 11 == 5: orph.append(d['file']); continue                        # ТТК есть, блюда в спецификации нет
    e = dict(d)
    if i % 13 == 2: e['num'] = ''                                           # блюдо без номера ТТК
    spec.append(e)
for k in range(24):                                                         # блюда без файла ТТК
    b = dishes[(k * 7) % len(dishes)]
    spec.append({'name': 'Блюдо без карты ' + 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ'[k], 'num': str(5000 + k), 'out': b['out'], 'rows': b['rows'], 'file': ''})
for k in range(12):                                                         # повтор строки блюда в файле (как в реальной выгрузке)
    spec.append(dict(spec[k * 9]))
wb = openpyxl.Workbook(); ws = wb.active; R = [0]
def row(vals):
    R[0] += 1
    for col, v in vals.items(): ws.cell(row=R[0], column=col + 1, value=v)
for i, d in enumerate(spec):
    row({0: 'Список сырья по Спецификации'}); row({}); row({0: 'На дату', 6: '23.11.2026'}); row({}); row({0: 'Действует с', 6: '01.10.2026', 11: 'по'}); row({})
    row({0: '№ п/п', 2: 'Выходные изделия', 15: 'Ед. изм', 17: 'Количество', 21: 'Количество в кг.'}); row({}); row({})
    row({0: '1', 2: 'СМ ' + d['name'] + ' ' + str(d['out']) + 'гр' + (' ТТК №' + d['num'] if d['num'] else ''), 15: 'шт', 17: 1, 21: d['out'] / 1000}); row({}); row({})
    row({0: 'Сырье:'}); row({0: '№ п/п', 2: 'Наименование товара', 15: 'Ед. изм', 17: 'Количество', 21: 'Количество в кг.'}); row({}); row({})
    for j, (n, g) in enumerate(d['rows']): row({0: str(j + 1), 2: n + ' вес - -', 15: 'г', 17: g, 21: g / 1000}); row({})
    row({21: sum(g for _, g in d['rows']) / 1000}); row({}); row({})
wb.save(out)
ing = sorted({n.lower() for d in spec for n, _ in d['rows']})
json.dump({'docx': len(files), 'read': len(dishes), 'probs': probs, 'specRows': len(spec), 'specUniq': len({(d['name'], d['num']) for d in spec}), 'noNum': sum(1 for d in spec if not d['num']),
           'noTtk': 24, 'dupRows': 12, 'orphans': orph, 'ingRows': sum(len(d['rows']) for d in spec), 'ingUniq': len(ing), 'xlsxRows': R[0]}, open(rep, 'w'), ensure_ascii=False, indent=1)
print(json.dumps({k: v for k, v in json.load(open(rep)).items() if k not in ('orphans', 'probs')}, ensure_ascii=False), 'orph', len(orph), 'probs', len(probs))
