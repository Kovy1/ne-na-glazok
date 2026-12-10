#!/bin/bash
# Полный прогон: сборка тестовой страницы и все тесты из tests.list (или из файла LIST=...).
# Строка «имя rc=0 …» — тест пройден; подробности — out/reg/<имя>.log. Итог в конце: пройдено / всего.
cd "$(dirname "$0")" || exit 1
mkdir -p out/reg
[ -f sync/Code.gs ] || cp ../sync/Code.gs sync/Code.gs
# страница приложения 90 для проверки совместимости (из истории репозитория)
[ -f out/app90.html ] || git -C .. show 5392f60:index.html > out/app90.html 2>/dev/null || rm -f out/app90.html
python3 build.py --demo > /dev/null || { echo "сборка не удалась"; exit 1; }
ok=0; all=0; bad=""
for t in $(cat "${LIST:-tests.list}"); do
  f=${t%.js}; f=$f.js
  [ -f "$f" ] || continue
  n=$(echo "$t" | tr '/' '_')
  timeout 240 node -r ./pwpatch.js "$f" > "out/reg/$n.log" 2>&1; rc=$?
  all=$((all+1)); [ $rc -eq 0 ] && ok=$((ok+1))
  echo "$t rc=$rc $(tail -1 "out/reg/$n.log" | cut -c1-150)"
  if [ $rc -ne 0 ]; then
    # причина падения: первые строки сообщения об ошибке и номер последней пройденной проверки
    bad="$bad $t"
    L="out/reg/$n.log"
    [ $rc -eq 124 ] && echo "  причина: превышено время теста (240 с)"
    last=$(grep -E '^(ok |[0-9]+ OK)' "$L" | tail -1 | cut -c1-150)
    nok=$(grep -cE '^(ok |[0-9]+ OK)' "$L")
    echo "  пройдено проверок до падения: $nok${last:+ (последняя: $last)}"
    first=$(grep -nE 'FAIL|Error|ENOENT|Timeout|AssertionError' "$L" | head -1 | cut -d: -f1)
    if [ -n "$first" ]; then sed -n "${first},$((first+7))p" "$L"; else grep -v '^\s*$' "$L" | tail -8; fi | cut -c1-220 | sed 's/^/  | /'
  fi
done
echo "ИТОГО: пройдено $ok из $all"
[ -n "$bad" ] && echo "Упали:$bad"
