/* .docx с таблицей рецептуры для проверок (как в pwttksame) */
const zlib = require('zlib');
function zip1(name, data) {      // .docx из одного файла, без сжатия
  const n = Buffer.from(name), c = zlib.crc32(data), h = Buffer.alloc(30), d = Buffer.alloc(46), e = Buffer.alloc(22);
  h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(c, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
  d.writeUInt32LE(0x02014b50, 0); d.writeUInt16LE(20, 4); d.writeUInt16LE(20, 6); d.writeUInt32LE(c, 16); d.writeUInt32LE(data.length, 20); d.writeUInt32LE(data.length, 24); d.writeUInt16LE(n.length, 28);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(1, 8); e.writeUInt16LE(1, 10); e.writeUInt32LE(46 + n.length, 12); e.writeUInt32LE(30 + n.length + data.length, 16);
  return Buffer.concat([h, n, data, d, n, e]);
}
const P = t => '<w:p><w:r><w:t>' + t + '</w:t></w:r></w:p>', R = a => '<w:tr>' + a.map(x => '<w:tc>' + P(x) + '</w:tc>').join('') + '</w:tr>', HD = ['№ п/п', 'Наименование сырья', 'Брутто, гр.', 'Нетто, гр.'];
const docx = (num, dish, rows, out) => zip1('word/document.xml', Buffer.from('<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + P('ТЕХНИКО-ТЕХНОЛОГИЧЕСКАЯ КАРТА № ' + num) + P('Наименование блюда: «' + dish) + '<w:tbl>' + R(HD) + rows.map((x, i) => R(x === 'HD' ? HD : typeof x === 'string' ? ['', x.split('=')[0], '', x.split('=')[1]] : [String(i + 1), x[0], String(x[1]), String(x[1])])).join('') + (out ? R(['', out[0], '', out[1]]) : '') + '</w:tbl></w:body></w:document>'));
module.exports = { docx };
