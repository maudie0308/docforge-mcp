import { type Args, type Section, InputError, xmlSafe } from '../schemas.js';

const cells = (line: string) =>
  line
    .slice(1, -1)
    .split('|')
    .map((v) => v.trim());
const isRow = (line: string) => line.length > 1 && line.startsWith('|') && line.endsWith('|');
export function sectionsFor(input: Args<'generate_docx'>) {
  const sections: Section[] = [];
  const lines = xmlSafe(input.markdown ?? '')
    .split(/\r?\n/)
    .map((s) => s.trim());
  let previousList = false;
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i],
      heading = /^(#{1,3})\s+(.+)$/.exec(s),
      item = /^([-*+] |\d+\. )(.+)$/.exec(s);
    if (item) {
      const type = /\d/.test(item[1]) ? 'numbered' : 'bullets';
      const last = sections.at(-1);
      if (previousList && last?.type === type) last.items.push(item[2]);
      else sections.push({ type, items: [item[2]] });
    } else if (heading)
      sections.push({ type: 'heading', level: heading[1].length as 1 | 2 | 3, text: heading[2] });
    else if (s.startsWith('>')) sections.push({ type: 'callout', text: s.slice(1).trim() });
    else if (
      isRow(s) &&
      isRow(lines[i + 1] ?? '') &&
      cells(lines[i + 1]).every((c) => /^:?-{3,}:?$/.test(c))
    ) {
      const rows: string[][] = [];
      i++;
      while (isRow(lines[i + 1] ?? '')) rows.push(cells(lines[++i]));
      sections.push({ type: 'table', headers: cells(s), rows });
    } else if (s) sections.push({ type: 'paragraph', text: s });
    previousList = !!item;
  }
  sections.push(...input.sections);
  let blocks = 0;
  for (const s of sections) {
    if (s.type === 'table') {
      if (
        s.headers.length > 12 ||
        s.rows.some((r) => r.length !== s.headers.length || r.some((v) => String(v).length > 1000))
      )
        throw new InputError(
          'Tables need matching row widths, up to 12 columns and 1,000 characters per cell',
        );
      blocks += s.headers.length * (1 + s.rows.length);
    } else blocks += 'items' in s ? s.items.length : 1;
  }
  if (blocks > 50000 || sections.length > 3000 || Object.keys(input.metadata ?? {}).length > 12)
    throw new InputError('Document exceeds section, cell or metadata limit');
  return sections;
}
export function metadata(input: Args<'generate_docx'>) {
  return xmlSafe(
    Object.entries(input.metadata ?? {})
      .map(([k, v]) => k + ': ' + v)
      .join('   |   '),
  );
}
