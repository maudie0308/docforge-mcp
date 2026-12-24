import { parse } from 'csv-parse/sync';
import { type Args, type Row, InputError } from '../schemas.js';
import { generateExcel } from './excel.js';

function read(input: Row[] | string): Row[] {
  if (typeof input !== 'string') return input;
  try {
    const records: string[][] = parse(input, {
      bom: true,
      skip_empty_lines: true,
      trim: true,
      to: 50002,
    });
    const headers = records.shift()?.map((k) => k.trim()) ?? [];
    if (
      headers.length > 128 ||
      headers.some((k) => !k || ['__proto__', 'constructor', 'prototype'].includes(k)) ||
      new Set(headers).size !== headers.length
    )
      throw new InputError('Invalid or duplicate CSV headers');
    if (records.length > 50000) throw new InputError('Maximum 50,000 rows per table');
    return records.map((values) => Object.fromEntries(headers.map((k, i) => [k, values[i]])));
  } catch (e) {
    if (e instanceof InputError) throw e;
    throw new InputError('Invalid CSV. Check quoting and column counts.');
  }
}
function amount(raw: Row[string]) {
  const s = String(raw).replace(/^[$€£]\s*/, '');
  if (!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(s))
    throw new InputError('Invalid or missing amount');
  const value = Number(s.replaceAll(',', ''));
  if (!Number.isFinite(value)) throw new InputError('Amount out of range');
  return value;
}
export async function reconcileTables({
  leftRows,
  rightRows = [],
  keyColumn,
  amountColumn,
  tolerance,
  includeExcel,
}: Args<'reconcile_tables'>) {
  if (keyColumn === amountColumn) throw new InputError('Key and amount columns must differ');
  const duplicates: { side: string; key: string; row: Row }[] = [];
  function index(input: Row[] | string, side: string) {
    const map = new Map<string, Row>();
    for (const raw of read(input)) {
      const row: Row = Object.fromEntries(
        Object.entries(raw).map(([k, v]) => [
          k,
          typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : v,
        ]),
      );
      const key = String(Object.hasOwn(row, keyColumn) ? (row[keyColumn] ?? '') : '').toLowerCase();
      if (!key) throw new InputError('Missing key in ' + side + ' table: ' + keyColumn);
      row[keyColumn] = key;
      if (amountColumn) row[amountColumn] = amount(row[amountColumn]);
      if (map.has(key)) duplicates.push({ side, key, row });
      else map.set(key, row);
    }
    return map;
  }
  const left = index(leftRows, 'left'),
    right = index(rightRows, 'right');
  const summary = {
    matched: 0,
    amount_mismatch: 0,
    left_only: 0,
    right_only: 0,
    duplicates: duplicates.length,
  };
  const results = Array.from(new Set([...left.keys(), ...right.keys()]), (key) => {
    const a = left.get(key),
      b = right.get(key);
    const leftAmount = amountColumn && a ? Number(a[amountColumn]) : null;
    const rightAmount = amountColumn && b ? Number(b[amountColumn]) : null;
    const delta = leftAmount !== null && rightAmount !== null ? Math.abs(leftAmount - rightAmount) : 0;
    const mismatch =
      delta > tolerance &&
      (tolerance === 0 ||
        delta - tolerance >
          Number.EPSILON * Math.max(Math.abs(leftAmount ?? 0), Math.abs(rightAmount ?? 0)));
    const status = !a ? 'right_only' : !b ? 'left_only' : mismatch ? 'amount_mismatch' : 'matched';
    summary[status]++;
    return { key, status, leftAmount, rightAmount };
  });
  const cleanRows = { left: [...left.values()], right: [...right.values()] };
  const buffer = includeExcel
    ? await generateExcel({
        sheets: [
          {
            name: 'Reconciliation',
            rows: results,
            columns: ['key', 'status', 'leftAmount', 'rightAmount'].map((key) => ({ key })),
            freezeHeader: true,
            autoFilter: true,
            highlights: [],
          },
          {
            name: 'Duplicates',
            rows: duplicates.map(({ side, key }) => ({ side, key })),
            columns: [{ key: 'side' }, { key: 'key' }],
            freezeHeader: true,
            autoFilter: true,
            highlights: [],
          },
        ],
      })
    : undefined;
  return { summary, results, duplicates, cleanRows, buffer };
}
