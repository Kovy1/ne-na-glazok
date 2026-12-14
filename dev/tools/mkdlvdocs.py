# Синтетические «заказы на цех» (BIFF8 .xls) для pwdeliv — раскладка как у реального документа «Сборка для изготовления».
# Запуск: python3 tools/mkdlvdocs.py  (нужен xlwt). Реальные документы в репозиторий не кладём.
import xlwt, os
OUT = os.path.join(os.path.dirname(__file__), '..', 'fixtures', 'dlv')
def doc(fn, kitchen, date, trip, items, total=None, header=True, itogo=True):
    wb = xlwt.Workbook(encoding='utf-8'); ws = wb.add_sheet('Лист_1')
    ws.write(0, 1, 'заказ на цех'); ws.write(0, 10, 'Сборка для изготовления'); ws.write(0, 37, '8:59:09')
    ws.write(3, 1, kitchen); ws.write(3, 32, date)
    if trip: ws.write(8, 1, trip); ws.write(8, 3, 'рейс')
    if header:
        for c, t in [(1, '№ п/п'), (3, 'Наименование товара'), (16, 'Ед. изм'), (18, 'Кол-во'), (22, 'Кол-во в кг'), (26, 'Отбракованный товар при комплектации'), (33, 'Примечание'), (38, 'Остатки на следующий день')]: ws.write(12, c, t)
    r = 15
    for i, (nm, q, kg) in enumerate(items, 1):
        ws.write(r, 1, float(i)); ws.write(r, 3, nm); ws.write(r, 16, 'шт'); ws.write(r, 18, float(q)); ws.write(r, 22, kg); r += 2
    if itogo: ws.write(r, 1, 'Итого:'); ws.write(r, 18, float(sum(q for _, q, _ in items))); ws.write(r, 22, total if total is not None else round(sum(k for _, _, k in items), 3))
    ws.write(r + 3, 1, 'Заказ сдал'); ws.write(r + 3, 10, 'Менеджер по сбыту')
    wb.save(os.path.join(OUT, fn))
K = 'столовая при Областной больнице № 1'
doc('zc_0210_r1.xls', K, '02.10.2026', '1-й', [('СО Борщ постный 250г ТТК №28', 10, 2.5), ('СО Гречка отварная 150г ТТК №12', 20, 3.0), ('СО Булочка с творогом 90г', 6, 0.69)])
doc('zc_0210_r2.xls', K, '02.10.2026', '2-й', [('СО Плов 200г', 10, 2.0), ('СО Сырники 100г', 15, 1.5)])
doc('zc_0510_r1.xls', K, '05.10.2026', '1-й', [('СО Плов c филе куриным 200г ТТК №350', 41, 8.2), ('СО Шницель куриный 150г ТТК № 799', 30, 4.5), ('СО Щи 250/10г ТТК № 383', 15, 3.9)], total=16.6)
doc('zc_0610_itog.xls', K, '06.10.2026', '1-й', [('СО Котлета 100 г', 10, 1.0), ('СО Салат 100г', 10, 1.0)], total=2.5)
doc('zc_0710_notrip.xls', K, '07.10.2026', None, [('СО Рис 150г', 20, 3.0)])
doc('zc_bad_nokg.xls', K, '08.10.2026', '1-й', [('СО Рис 150г', 20, 3.0)], header=False)
doc('zc_medak.xls', 'столовая МедАк', '09.10.2026', '1-й', [('СО Рис 150г', 10, 1.5)])
print(sorted(os.listdir(OUT)))
# Цены для «Загрузить цены» (.xlsx): прейскурант буфета и цены отгрузки в виде выгрузки списка из 1С
import openpyxl
wb = openpyxl.Workbook(); ws = wb.active; ws.title = 'Готовая продукция'
ws['D1'] = 'ИП Тестова'; ws['A3'] = 'Прейскурант цен с 26.11.2026г'
ws.append([]); ws.append(['№ п/п', 'Наименование блюда', 'Единица измерения', 'Стоимость'])
ws.append(['ПЕРВЫЕ БЛЮДА'])
for i, (nm, v) in enumerate([('Борщ постный 250г', 75), ('Тыква запечённая 150г', 85), ('Бургер 300г', 160), ('Сосиска отварная 100г', 60), ('Яичница 90г', 55), ('Компот 200мл', 40), ('Гречка отварная 150г', 50)], 1):
    ws.append([i, nm, 'порция', v])
wb.save(os.path.join(OUT, 'pr_buffet.xlsx'))
wb = openpyxl.Workbook(); ws = wb.active; ws.title = 'Список'
ws.append(['Наименование', 'Цена'])
for nm, v in [('СО Борщ постный 250г ТТК № 28', 44.98), ('СО Отбивная №13 100г ТТК №99', 82.06), ('СО Бургер 300г', 135), ('СО Тыква запечённая 150г', 107.49)]:
    ws.append([nm, v])
wb.save(os.path.join(OUT, 'pr_1c.xlsx'))
print('xlsx ok')
