import {
  AlignmentType,
  Document,
  Footer,
  HeadingLevel,
  LevelFormat,
  Packer,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { type Args, xmlSafe } from '../schemas.js';
import { metadata, sectionsFor } from './sections.js';

export function generateDocx(input: Args<'generate_docx'>) {
  const navy = '173452',
    accent = '116B75';
  const run = (s: string, size = 22, color = navy, bold = false) =>
    new TextRun({ text: xmlSafe(s), size, color, bold, font: 'Calibri' });
  const children: (Paragraph | Table)[] = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { before: 320, after: 180 },
      children: [run(input.title, 54, navy, true)],
    }),
  ];
  if (input.subtitle) children.push(new Paragraph({ children: [run(input.subtitle, 30, accent)] }));
  if (metadata(input)) children.push(new Paragraph({ children: [run(metadata(input), 19, '53697A')] }));
  let instance = 0;
  for (const s of sectionsFor(input)) {
    switch (s.type) {
      case 'heading':
        children.push(
          new Paragraph({
            heading: ([HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3] as const)[
              s.level - 1
            ],
            keepNext: true,
            spacing: { before: 280, after: 120 },
            children: [run(s.text, 40 - 4 * s.level, accent, true)],
          }),
        );
        break;
      case 'paragraph':
      case 'callout':
        children.push(
          new Paragraph({
            spacing: { before: 120, after: 120, line: 310 },
            ...(s.type === 'callout'
              ? { shading: { fill: 'E4F3F4' }, indent: { left: 160, right: 160 } }
              : {}),
            children: [run(s.text)],
          }),
        );
        break;
      case 'bullets':
      case 'numbered':
        instance++;
        for (const item of s.items)
          children.push(
            new Paragraph({
              children: [run(item)],
              ...(s.type === 'bullets'
                ? { bullet: { level: 0 } }
                : { numbering: { reference: 'steps', level: 0, instance } }),
            }),
          );
        break;
      case 'table':
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            margins: { top: 90, bottom: 90, left: 110, right: 110 },
            rows: [s.headers, ...s.rows].map(
              (row, i) =>
                new TableRow({
                  tableHeader: i === 0,
                  children: row.map(
                    (v) =>
                      new TableCell({
                        shading: { fill: !i ? navy : i % 2 ? 'F0F5FA' : 'FFFFFF' },
                        children: [
                          new Paragraph({
                            children: [run(String(v ?? ''), 20, i ? navy : 'FFFFFF', !i)],
                          }),
                        ],
                      }),
                  ),
                }),
            ),
          }),
        );
    }
  }
  return Packer.toBuffer(
    new Document({
      creator: 'DocForge',
      title: xmlSafe(input.title),
      numbering: {
        config: [
          {
            reference: 'steps',
            levels: [
              {
                level: 0,
                format: LevelFormat.DECIMAL,
                text: '%1.',
                alignment: AlignmentType.START,
                style: { paragraph: { indent: { left: 720, hanging: 360 } } },
              },
            ],
          },
        ],
      },
      sections: [
        {
          children,
          footers: {
            default: new Footer({
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      children: ['Page ', PageNumber.CURRENT, ' / ', PageNumber.TOTAL_PAGES],
                    }),
                  ],
                }),
              ],
            }),
          },
        },
      ],
    }),
  );
}
