import PDFDocument from 'pdfkit';
import { type Args, InputError } from '../schemas.js';
import { metadata, sectionsFor } from './sections.js';

const themes = {
  executive: ['#183452', '#FFFFFF', '#E6EFF6'],
  minimal: ['#F0F1F2', '#202327', '#F6F6F6'],
  invoice: ['#116558', '#FFFFFF', '#E5F5EF'],
  modern: ['#503AB0', '#FFFFFF', '#F1EEFF'],
};
export async function generatePdf(input: Args<'generate_pdf'>) {
  const sections = sectionsFor(input);
  const doc = new PDFDocument({
    size: 'A4',
    margin: 0,
    info: { Title: input.title, Creator: 'DocForge' },
  });
  const chunks: Buffer[] = [];
  const result = new Promise<Buffer>((resolve, reject) => {
    doc
      .on('data', (chunk) => chunks.push(chunk))
      .on('end', () => resolve(Buffer.concat(chunks)))
      .on('error', reject);
  });
  const [primary, contrast, tint] = themes[input.theme];
  const left = 44,
    width = doc.page.width - 2 * left,
    bottom = doc.page.height - 64,
    ink = '#1B3044';
  let y = left,
    page = 0;
  function footer() {
    if (++page > 1000) throw new InputError('PDF exceeds 1,000 pages');
    doc.rect(left, bottom + 14, width, 1).fill('#DCE3E8');
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#546775')
      .text('Page ' + page, left, bottom + 24, { width, align: 'right', lineBreak: false });
    y = left;
  }
  footer();
  doc.on('pageAdded', footer);
  function room(h: number) {
    if (h > bottom - left) throw new InputError('A table row or text block exceeds one page');
    if (y + h > bottom) doc.addPage();
  }
  function block(value: string, size = 11, bold = false, bg?: string, fg = ink, pad = 0) {
    const font = bold ? 'Helvetica-Bold' : 'Helvetica',
      opts = { width: width - 2 * pad, lineGap: 2 };
    const h = doc.font(font).fontSize(size).heightOfString(value, opts) + 2 * pad + 2;
    if (h > bottom - left) {
      const split = Math.ceil(value.length / 2);
      block(value.slice(0, split), size, bold, bg, fg, pad);
      block(value.slice(split), size, bold, bg, fg, pad);
      return;
    }
    room(h);
    if (bg) doc.rect(left, y, width, h).fill(bg);
    doc
      .font(font)
      .fontSize(size)
      .fillColor(fg)
      .text(value, left + pad, y + pad, opts);
    y += h + 8;
  }
  block(input.title, 24, true, primary, contrast, 16);
  if (input.subtitle) block(input.subtitle, 14);
  if (metadata(input)) block(metadata(input), 10, false, tint, ink, 9);
  for (const s of sections) {
    switch (s.type) {
      case 'heading':
        y += 6;
        block(s.text, 22 - 3 * s.level, true);
        break;
      case 'paragraph':
        block(s.text);
        break;
      case 'callout':
        block(s.text, 11, false, tint, ink, 12);
        break;
      case 'bullets':
      case 'numbered':
        s.items.forEach((item, i) => block((s.type === 'bullets' ? '•  ' : i + 1 + '.  ') + item));
        break;
      case 'table': {
        const headers = s.headers;
        const cw = width / headers.length,
          opts = { width: cw - 12 };
        function row(values: string[], i: number) {
          const font = i ? 'Helvetica' : 'Helvetica-Bold';
          doc.font(font).fontSize(9);
          const h = Math.max(12, ...values.map((v) => doc.heightOfString(v, opts))) + 14;
          if (i && y + h > bottom) {
            doc.addPage();
            row(headers, 0);
            if (y + h > bottom) throw new InputError('Table row exceeds page height');
          }
          room(h);
          doc.rect(left, y, width, h).fill(!i ? primary : i % 2 ? tint : '#FFFFFF');
          doc
            .font(font)
            .fontSize(9)
            .fillColor(i ? ink : contrast);
          values.forEach((v, j) => doc.text(v, left + j * cw + 6, y + 7, opts));
          y += h;
        }
        row(s.headers, 0);
        s.rows.forEach((r, i) =>
          row(
            r.map((v) => String(v ?? '')),
            i + 1,
          ),
        );
        y += 14;
      }
    }
  }
  doc.end();
  return result;
}
