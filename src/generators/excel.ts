import ExcelJS from 'exceljs';
import { type Args, InputError, xmlSafe } from '../schemas.js';

const formats = {
  currency: '"$"#,##0.00;[Red]("$"#,##0.00)',
  percent: '0.00%',
  number: '#,##0.00',
  text: '@',
};
const fill = (argb: string): ExcelJS.Fill => ({
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb },
  bgColor: { argb },
});

export async function generateExcel({ sheets }: Args<'generate_excel'>) {
  const book = new ExcelJS.Workbook();
  book.creator = 'DocForge';
  const names = new Set<string>();
  let cells = 0;
  for (const spec of sheets) {
    const { name, rows, highlights } = spec;
    if (names.has(name.toLowerCase()) || name !== xmlSafe(name) || /^history$/i.test(name))
      throw new InputError('Invalid or duplicate sheet name');
    names.add(name.toLowerCase());
    type Column = NonNullable<typeof spec.columns>[number];
    const columns: Column[] =
      spec.columns ?? [...new Set(rows.flatMap(Object.keys))].map((key) => ({ key }));
    const keys = columns.map((c) => c.key);
    cells += (rows.length + 1) * columns.length;
    if (cells > 500000 || !keys.length || keys.length > 128 || new Set(keys).size !== keys.length)
      throw new InputError('Use 1–128 unique columns per sheet and at most 500,000 cells per workbook');
    const ws = book.addWorksheet(name, {
      views: spec.freezeHeader ? [{ state: 'frozen', ySplit: 1 }] : [],
    });
    const header = ws.addRow(columns.map((c) => xmlSafe(c.header ?? c.key)));
    header.height = 26;
    header.eachCell((c) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = fill('FF173452');
      c.alignment = { vertical: 'middle', indent: 1 };
    });
    const widths = columns.map((c) => (c.header ?? c.key).length + 6);
    for (const row of rows) {
      ws.addRow(
        columns.map(({ key }, i) => {
          const v = Object.hasOwn(row, key) ? row[key] : null;
          widths[i] = Math.max(widths[i], String(v ?? '').length + 3);
          return typeof v === 'string' ? xmlSafe(v) : v;
        }),
      );
    }
    if (spec.autoFilter)
      ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: rows.length + 1, column: keys.length } };
    const total = rows.length && columns.some((c) => c.summary) ? ws.getRow(rows.length + 2) : undefined;
    columns.forEach(({ width, format, summary }, i) => {
      const col = ws.getColumn(i + 1);
      col.width = width ?? Math.min(60, Math.max(14, widths[i]));
      if (format) col.numFmt = formats[format];
      if (total) {
        const cell = total.getCell(i + 1);
        if (summary) {
          cell.value = {
            formula: summary + '(' + col.letter + '2:' + col.letter + (rows.length + 1) + ')',
          };
          if (summary === 'COUNT') cell.numFmt = '0';
        } else if (i === 0) cell.value = 'Summary';
        cell.fill = fill('FFE1EDF5');
        cell.font = { bold: true };
      }
    });
    highlights.forEach(({ key, operator, value, color }, i) => {
      if (!keys.includes(key)) throw new InputError('Unknown highlight column: ' + key);
      const letter = ws.getColumn(keys.indexOf(key) + 1).letter;
      if (rows.length)
        ws.addConditionalFormatting({
          ref: letter + '2:' + letter + (rows.length + 1),
          rules: [
            {
              type: 'cellIs',
              priority: i + 1,
              operator,
              formulae: [value],
              style: { fill: fill('FF' + color.replace('#', '')) },
            },
          ],
        });
    });
  }
  return Buffer.from(await book.xlsx.writeBuffer());
}
