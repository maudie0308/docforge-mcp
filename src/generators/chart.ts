import { type Args, InputError, xmlSafe } from '../schemas.js';

const colors = ['#126782', '#16A085', '#E19736', '#6959C8', '#D85B65', '#4787CF'];
function escape(value: string) {
  return xmlSafe(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}
const fmt = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 5, notation: 'compact' });
export function generateChart({
  type,
  title,
  description,
  data,
  palette = colors,
  width,
  height,
}: Args<'generate_chart'>) {
  const n = data.length,
    horizontal = type === 'horizontal_bar',
    round = type === 'pie' || type === 'donut',
    cards = type === 'kpi_grid';
  const cols = Math.min(n, Math.max(2, Math.floor(width / 225)));
  const w = Math.max(width, round ? 660 : horizontal || cards ? 480 : 100 + n * 86);
  const h = Math.max(
    height,
    round ? 140 + n * 30 : horizontal ? 150 + n * 42 : cards ? 110 + Math.ceil(n / cols) * 124 : 400,
  );
  const color = (i: number) => palette[i % palette.length];
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="title desc" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><title id="title">${escape(title)}</title><desc id="desc">${escape(description ?? type + ' chart of ' + data.map((d) => d.label + ': ' + d.value).join(', '))}</desc><rect width="100%" height="100%" fill="white"/><g font-family="Arial, sans-serif" fill="#172E46">`,
  ];
  function text(
    x: number,
    y: number,
    s: string,
    size = 14,
    anchor = 'start',
    max = Infinity,
    bold = false,
  ) {
    const fit =
      [...s].length * size * 0.59 > max ? ` textLength="${max}" lengthAdjust="spacingAndGlyphs"` : '';
    out.push(
      `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${bold ? 700 : 400}"${fit}>${escape(s)}</text>`,
    );
  }
  function rect(x: number, y: number, width: number, height: number, fill: string, r = 3) {
    out.push(`<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${r}" fill="${fill}"/>`);
  }
  text(30, 44, title, 24, 'start', w - 60, true);
  rect(30, 62, 54, 4, color(0));
  const values = data.map((d) => d.value);
  if (cards) {
    const step = (w - 40) / cols;
    data.forEach(({ label, value }, i) => {
      const x = 26 + (i % cols) * step,
        y = 90 + Math.floor(i / cols) * 124;
      rect(x, y, step - 12, 110, '#F2F6FA', 10);
      rect(x, y + 14, 5, 82, color(i));
      text(x + 20, y + 33, label, 15, 'start', step - 50);
      text(x + 20, y + 81, fmt.format(value), 32, 'start', step - 50, true);
    });
  } else if (round) {
    const total = values.reduce((a, b) => a + b, 0);
    if (total <= 0 || values.some((v) => v < 0))
      throw new InputError('Pie and donut charts require nonnegative values with a positive total');
    const x = w * 0.26,
      y = (h + 70) / 2,
      r = Math.min(w * 0.21, (h - 120) / 2);
    let angle = -Math.PI / 2;
    const point = (a: number) => [x + r * Math.cos(a), y + r * Math.sin(a)].join(' ');
    data.forEach(({ value, label }, i) => {
      const arc = (value / total) * 2 * Math.PI;
      if (value === total) out.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${color(i)}"/>`);
      else if (value > 0)
        out.push(
          `<path d="M${x} ${y} L${point(angle)} A${r} ${r} 0 ${arc > Math.PI ? 1 : 0} 1 ${point(angle + arc)} Z" fill="${color(i)}" stroke="white"/>`,
        );
      angle += arc;
      const line = y + (i - (n - 1) / 2) * 30;
      rect(w * 0.52, line - 10, 12, 12, color(i));
      text(w * 0.52 + 22, line, label, 14, 'start', w * 0.48 - 182);
      text(
        w - 26,
        line,
        fmt.format(value) + ' (' + ((100 * value) / total).toFixed(1) + '%)',
        14,
        'end',
        122,
        true,
      );
    });
    if (type === 'donut') {
      out.push(`<circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="white"/>`);
      text(x, y + 6, fmt.format(total), 20, 'middle', r, true);
    }
  } else {
    const low = Math.min(0, ...values),
      high = Math.max(0, ...values),
      range = high - low || 1;
    const scale = (v: number) =>
      horizontal ? 180 + (w - 260) * ((v - low) / range) : h - 64 - (h - 174) * ((v - low) / range);
    const zero = scale(0);
    for (let i = 0; i <= 4; i++) {
      const v = low + (i * range) / 4,
        p = scale(v);
      if (horizontal) {
        rect(p, 90, 1, h - 150, '#DBE4ED');
        text(p, h - 32, fmt.format(v), 12, 'middle', 48);
      } else {
        rect(76, p, w - 106, 1, '#DBE4ED');
        text(66, p + 4, fmt.format(v), 12, 'end', 56);
      }
    }
    const step = (horizontal ? h - 150 : w - 106) / n;
    const points = values.map((v, i) => [76 + step * (i + 0.5), scale(v)]);
    if (type === 'line' || type === 'area') {
      const path = points.map((p) => p.join(',')).join(' ');
      if (type === 'area')
        out.push(
          `<polygon points="${points[0][0]},${zero} ${path} ${points[n - 1][0]},${zero}" fill="${color(0)}" opacity=".16"/>`,
        );
      out.push(`<polyline points="${path}" stroke="${color(0)}" stroke-width="3" fill="none"/>`);
    }
    data.forEach(({ label, value }, i) => {
      const [x, y] = points[i],
        size = Math.min(54, step * 0.62);
      if (horizontal) {
        const cy = 90 + (i + 0.5) * step;
        rect(Math.min(zero, y), cy - size / 2, Math.abs(y - zero), size, color(i));
        text(110, cy + 5, label, 14, 'end', 96);
        text(
          y + (value < 0 ? -6 : 6),
          cy + 5,
          fmt.format(value),
          14,
          value < 0 ? 'end' : 'start',
          60,
          true,
        );
      } else {
        if (type === 'bar') rect(x - size / 2, Math.min(y, zero), size, Math.abs(y - zero), color(i));
        else out.push(`<circle cx="${x}" cy="${y}" r="5" fill="${color(0)}" stroke="white"/>`);
        text(x, h - 24, label, 14, 'middle', step - 10);
        text(x, y + (value < 0 ? 20 : -12), fmt.format(value), 14, 'middle', step - 10, true);
      }
    });
  }
  return Buffer.from(out.join('') + '</g></svg>');
}
