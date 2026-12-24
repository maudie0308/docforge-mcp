import { z } from 'zod';

export const maxBytes = 5 * 1024 * 1024;
export class InputError extends Error {}
export function checkSize(data: unknown) {
  if (Buffer.byteLength(JSON.stringify(data) ?? '') > maxBytes)
    throw new InputError('Input exceeds 5 MB');
}

const common = { fileName: z.string().max(255).optional(), includeBase64: z.boolean().optional() };
const label = z.string().trim().min(1).max(120);
const key = label.refine((k) => !['__proto__', 'prototype', 'constructor'].includes(k), 'Reserved key');
const number = z.number().finite().min(-1e100).max(1e100);
const cell = z.union([z.string().max(32767), number, z.boolean(), z.null()]);
const row = z.record(key, cell);
export type Row = z.infer<typeof row>;
const column = z.object({
  key,
  header: label.optional(),
  width: z.number().min(4).max(100).optional(),
  format: z.enum(['currency', 'percent', 'number', 'text']).optional(),
  summary: z.enum(['SUM', 'AVERAGE', 'COUNT']).optional(),
});
const sheet = z.object({
  name: label
    .max(31)
    .regex(/^[^\\/?*:[\]]+$/)
    .refine((n) => !n.startsWith("'") && !n.endsWith("'")),
  columns: z.array(column).min(1).max(128).optional(),
  rows: z.array(row).max(50000),
  freezeHeader: z.boolean().default(true),
  autoFilter: z.boolean().default(true),
  highlights: z
    .array(
      z.object({
        key,
        operator: z.enum(['greaterThan', 'lessThan', 'equal']),
        value: number,
        color: z
          .string()
          .regex(/^#?[a-fA-F0-9]{6}$/)
          .default('#FCE8B2'),
      }),
    )
    .max(32)
    .default([]),
});
const text = z.string().min(1).max(20000);
const section = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('heading'),
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(1),
    text,
  }),
  z.object({ type: z.literal('paragraph'), text }),
  z.object({ type: z.literal('callout'), text }),
  z.object({ type: z.literal('bullets'), items: z.array(text).min(1).max(1000) }),
  z.object({ type: z.literal('numbered'), items: z.array(text).min(1).max(1000) }),
  z.object({
    type: z.literal('table'),
    headers: z.array(label).min(1).max(12),
    rows: z.array(z.array(cell).max(12)).max(50000),
  }),
]);
export type Section = z.infer<typeof section>;
const documentFields = {
  ...common,
  title: label,
  subtitle: label.optional(),
  metadata: z.record(key, label).optional(),
  markdown: z.string().max(200000).optional(),
  sections: z.array(section).max(2000).default([]),
};
const table = z.union([z.string().max(maxBytes), z.array(row).max(50000)]);
export const schemas = {
  generate_excel: z.object({ ...common, sheets: z.array(sheet).min(1).max(32) }),
  generate_docx: z.object(documentFields),
  generate_pdf: z.object({
    ...documentFields,
    theme: z.enum(['executive', 'minimal', 'invoice', 'modern']).default('executive'),
  }),
  generate_chart: z.object({
    ...common,
    title: label,
    description: text.optional(),
    type: z.enum(['bar', 'horizontal_bar', 'line', 'area', 'pie', 'donut', 'kpi_grid']),
    data: z
      .array(z.object({ label, value: number }))
      .min(1)
      .max(100),
    palette: z
      .array(z.string().regex(/^#[a-fA-F0-9]{6}$/))
      .min(1)
      .max(100)
      .optional(),
    width: z.number().int().min(480).max(4096).default(960),
    height: z.number().int().min(360).max(4096).default(540),
  }),
  reconcile_tables: z.object({
    ...common,
    leftRows: table,
    rightRows: table.optional(),
    keyColumn: key,
    amountColumn: key.optional(),
    tolerance: number.nonnegative().default(0),
    includeExcel: z.boolean().default(false),
  }),
};
export type Action = keyof typeof schemas;
export type Args<K extends Action> = z.infer<(typeof schemas)[K]>;
export const actions = Object.keys(schemas) as Action[];
export function xmlSafe(s: string) {
  return s.replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '');
}
