import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { Actor } from 'apify';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { SaxesParser } from 'saxes';
import { schemas, actions, maxBytes } from '../src/schemas.js';
import { generateExcel } from '../src/generators/excel.js';
import { generateDocx } from '../src/generators/docx.js';
import { generatePdf } from '../src/generators/pdf.js';
import { generateChart } from '../src/generators/chart.js';
import { reconcileTables } from '../src/generators/reconcile.js';
import { createApp } from '../src/mcp.js';
import { execute } from '../src/execute.js';
import { chargeSuccess, events } from '../src/billing.js';
import { safeName, storeArtifact } from '../src/storage.js';

const zip = (b: Buffer) => assert.equal(b.subarray(0, 4).toString('hex'), '504b0304');
const excel = {
  includeBase64: true,
  fileName: '../../report.xlsx',
  sheets: [
    {
      name: 'Sales',
      columns: [
        { key: 'region' },
        { key: 'sales', format: 'currency', summary: 'SUM' },
        { key: 'rate', format: 'percent', summary: 'AVERAGE' },
        { key: 'qty', summary: 'COUNT' },
      ],
      rows: [
        { region: 'West & East', sales: 25, rate: 0.25, qty: 2 },
        { region: 'North', sales: 75, rate: 0.75, qty: 4 },
      ],
      highlights: [{ key: 'sales', operator: 'greaterThan', value: 50 }],
    },
    { name: 'Notes', rows: [{ text: '=1+1' }] },
  ],
};
async function workbook(b: Buffer) {
  zip(b);
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(Uint8Array.from(b).buffer);
  return book;
}
test('Excel round trip preserves sheets, formatting, values and formulas', async () => {
  const book = await workbook(await generateExcel(schemas.generate_excel.parse(excel)));
  assert.deepEqual(
    book.worksheets.map((s) => s.name),
    ['Sales', 'Notes'],
  );
  const sheet = book.worksheets[0];
  assert.equal(sheet.getCell('A2').value, 'West & East');
  assert.equal(sheet.getCell('B3').value, 75);
  assert.equal(book.worksheets[1].getCell('A2').value, '=1+1');
  assert.equal(sheet.getCell('B4').formula, 'SUM(B2:B3)');
  assert.equal(sheet.getCell('C4').formula, 'AVERAGE(C2:C3)');
  assert.equal(sheet.getCell('D4').formula, 'COUNT(D2:D3)');
  assert.equal(sheet.views[0].state, 'frozen');
  assert.equal(sheet.autoFilter, 'A1:D3');
  assert.equal(sheet.getCell('A1').font.bold, true);
  assert.equal(sheet.getCell('C2').numFmt, '0.00%');
  assert.match(sheet.getCell('B2').numFmt, /\$/);
  assert.ok(sheet.getColumn(1).width! >= 14);
});
const documentInput = {
  title: 'Q1 & <Forecast>',
  subtitle: 'Forecast',
  metadata: { Region: 'West' },
  markdown:
    '# Revenue\n## Channels\n### Pipeline\nSales & <growth>\n- Retail\n- Online\n1. Plan\n2. Review\n> On target\n|Item|Units|\n|---|---|\n|Book|25|',
  sections: [{ type: 'paragraph', text: 'Final remarks' }],
};
test('DOCX contains valid escaped XML, table, list and page fields', async () => {
  const b = await generateDocx(schemas.generate_docx.parse(documentInput));
  zip(b);
  assert.ok(b.length > 3072);
  const archive = await JSZip.loadAsync(b);
  const xml = await archive.file('word/document.xml')!.async('string');
  new SaxesParser().write(xml).close();
  for (const value of [
    '&lt;growth&gt;',
    '&amp;',
    '<w:tbl>',
    '<w:numPr>',
    'On target',
    'Final remarks',
    'Heading3',
  ])
    assert.ok(xml.includes(value), value);
  assert.match(await archive.file('word/footer1.xml')!.async('string'), /PAGE/);
});
for (const theme of ['executive', 'modern', 'minimal', 'invoice']) {
  test('PDF signature, pagination and EOF — ' + theme, async () => {
    const b = await generatePdf(
      schemas.generate_pdf.parse({
        ...documentInput,
        theme,
        sections: [{ type: 'table', headers: ['Row'], rows: Array.from({ length: 60 }, (_, i) => [i]) }],
      }),
    );
    assert.equal(b.subarray(0, 5).toString(), '%PDF-');
    assert.equal(b.subarray(-12).toString().trim().slice(-5), '%%EOF');
    assert.ok((b.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length >= 2);
  });
}
const chart = {
  title: 'Q1 & <Q2>',
  type: 'bar',
  data: [
    { label: `A & <script>"'\u0001`, value: 8 },
    { label: 'Retail', value: 12 },
  ],
};
for (const type of ['bar', 'horizontal_bar', 'line', 'area', 'pie', 'donut', 'kpi_grid']) {
  test('SVG escaping and valid XML — ' + type, () => {
    const args = schemas.generate_chart.parse({ ...chart, type });
    const svg = generateChart(args).toString();
    assert.equal(svg, generateChart(args).toString());
    assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>'));
    new SaxesParser().write(svg).close();
    assert.match(svg, /A &amp; &lt;script&gt;&quot;&apos;/);
    assert.match(svg, /Retail/);
    assert.match(svg, /<title id="title">Q1 &amp; &lt;Q2&gt;<\/title><desc/);
    assert.doesNotMatch(svg, /<script|NaN|Infinity/);
  });
}
const reconciliation = {
  keyColumn: 'id',
  amountColumn: 'total',
  leftRows: 'id,total\n A ,"$1,200.50"\nB,25\n C,13\na,100',
  rightRows: [
    { id: 'a', total: 1200.5 },
    { id: ' b ', total: 26 },
    { id: 'D', total: 33 },
    { id: 'd', total: 0 },
  ],
};
const counts = { matched: 1, amount_mismatch: 1, left_only: 1, right_only: 1, duplicates: 2 };
test('CSV and JSON reconciliation, first wins, optional workbook and tolerance', async () => {
  const args = schemas.reconcile_tables.parse(reconciliation);
  const plain = await reconcileTables(args);
  assert.deepEqual(plain.summary, counts);
  assert.equal(plain.buffer, undefined);
  assert.deepEqual(plain.cleanRows.left[0], { id: 'a', total: 1200.5 });
  assert.deepEqual(
    plain.duplicates.map((d) => d.side),
    ['left', 'right'],
  );
  const report = await reconcileTables({ ...args, includeExcel: true, tolerance: 1 });
  assert.deepEqual(report.summary, { ...counts, matched: 2, amount_mismatch: 0 });
  const book = await workbook(report.buffer!);
  assert.equal(book.getWorksheet('Reconciliation')!.getCell('B3').value, 'matched');
  assert.equal(book.getWorksheet('Duplicates')!.rowCount, 3);
});
test('Validation, path sanitation and non-billable failures', async (t) => {
  t.mock.method(Actor, 'isAtHome', () => true);
  const charge = t.mock.method(Actor, 'charge', async () => {
    throw new Error('Unconfigured');
  });
  const warning = t.mock.method(console, 'warn', () => {});
  assert.equal(safeName('..\\..\\/../report.xlsx', 'xlsx'), 'report.xlsx');
  await assert.rejects(storeArtifact(Buffer.alloc(0), 'pdf', {}, false), /empty/);
  await chargeSuccess('generate_pdf', 0);
  await assert.rejects(execute('generate_chart', { ...chart, palette: ['red" onload="alert(1)'] }));
  await assert.rejects(
    execute('generate_chart', { ...chart, type: 'pie', data: [{ label: 'x', value: -1 }] }),
    /nonnegative/,
  );
  await assert.rejects(
    execute('reconcile_tables', { ...reconciliation, leftRows: 'id,total\na,bad' }),
    /amount/,
  );
  await assert.rejects(
    execute('reconcile_tables', { ...reconciliation, leftRows: 'id,total\n' + 'x,1\n'.repeat(50001) }),
    /50,000/,
  );
  await assert.rejects(
    execute('generate_excel', { sheets: [{ name: 'Sheet', rows: Array(50001).fill({ x: 1 }) }] }),
  );
  assert.equal(charge.mock.callCount(), 0);
  for (const action of actions) await chargeSuccess(action, 100);
  assert.deepEqual(
    charge.mock.calls.map((c) => c.arguments[0]),
    Object.values(events).map((eventName) => ({ eventName, count: 1 })),
  );
  assert.equal(warning.mock.callCount(), 5);
});
test('Apify console prefills validate for all actions', async () => {
  const ui = JSON.parse(await readFile('.actor/input_schema.json', 'utf8'));
  assert.deepEqual(ui.properties.action.enum, actions);
  for (const name of actions) schemas[name].parse(ui.properties[name].prefill);
});
test('Live stateless MCP, readiness, REST and error responses', async (t) => {
  t.mock.method(Actor, 'isAtHome', () => false);
  const charge = t.mock.method(Actor, 'charge', async () => {});
  const server = createApp().listen(0, '127.0.0.1');
  t.after(
    () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
        server.closeAllConnections();
      }),
  );
  await once(server, 'listening');
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const url = 'http://127.0.0.1:' + addr.port;
  for (const path of ['/', '/health']) {
    const response = await fetch(url + path, {
      headers: { 'x-apify-container-server-readiness-probe': '1' },
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      status: 'ok',
      server: 'docforge-mcp',
      version: '1.0.0',
      tools: actions,
    });
  }
  const post = (path: string, input: unknown) =>
    fetch(url + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify(input),
    });
  async function rpc(id: number, method: string, params: object) {
    const response = await post('/mcp', { jsonrpc: '2.0', id, method, params });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('mcp-session-id'), null);
    const body = await response.json();
    assert.equal(body.id, id);
    assert.ok(
      body.result && !body.result.isError,
      JSON.stringify(body.error ?? body.result?.content ?? null).slice(0, 500),
    );
    return body.result;
  }
  const init = await rpc(1, 'initialize', {
    protocolVersion: '2025-03-26',
    capabilities: {},
    clientInfo: { name: 'tests', version: '1' },
  });
  assert.equal(init.serverInfo.name, 'docforge-mcp');
  const list = await rpc(2, 'tools/list', {});
  assert.deepEqual(list.tools.map((x: { name: string }) => x.name).sort(), [
    'generate_chart',
    'generate_docx',
    'generate_excel',
    'generate_pdf',
    'reconcile_tables',
  ]);
  const [svg, rows] = await Promise.all([
    rpc(3, 'tools/call', { name: 'generate_chart', arguments: { ...chart, includeBase64: true } }),
    rpc(4, 'tools/call', { name: 'reconcile_tables', arguments: reconciliation }),
  ]);
  assert.match(Buffer.from(svg.structuredContent.base64, 'base64').toString(), /^<svg .*Retail/);
  assert.deepEqual(JSON.parse(rows.content[0].text).summary, counts);
  const stream = await fetch(url + '/mcp', { headers: { Accept: 'text/event-stream' } });
  assert.equal(stream.status, 200);
  await stream.body?.cancel();
  const deleted = await fetch(url + '/mcp', { method: 'DELETE' });
  assert.equal(deleted.status, 200);
  const rest = await post('/api/tools/generate_excel', excel);
  assert.equal(rest.status, 200);
  const output = await rest.json();
  assert.match(output.fileName, /^[\w-]+-report\.xlsx$/);
  const b = Buffer.from(output.base64, 'base64');
  assert.equal(b.length, output.sizeBytes);
  assert.equal((await workbook(b)).worksheets.length, 2);
  const report = await post('/api/tools/reconcile_tables', {
    ...reconciliation,
    includeExcel: true,
    includeBase64: true,
  });
  assert.equal(report.status, 200);
  const exported = await report.json();
  assert.deepEqual(exported.summary, counts);
  assert.equal(
    (await workbook(Buffer.from(exported.base64, 'base64'))).worksheets[0].name,
    'Reconciliation',
  );
  assert.equal((await post('/api/tools/generate_chart', {})).status, 400);
  assert.equal((await post('/api/tools/missing', {})).status, 404);
  assert.equal((await post('/api/tools/generate_pdf', { title: 'x'.repeat(maxBytes) })).status, 413);
  assert.equal(charge.mock.callCount(), 0);
});

test('Batch stores the artifact and summary before charging, with no charge on write failures', async (t) => {
  t.mock.method(Actor, 'isAtHome', () => true);
  const steps: string[] = [];
  t.mock.method(
    Actor,
    'setValue',
    async (name: string, buffer: Buffer, options: { contentType: string }) => {
      assert.equal(name, 'sales.svg');
      assert.equal(options.contentType, 'image/svg+xml');
      assert.ok(buffer.length > 0);
      steps.push('stored');
    },
  );
  t.mock.method(Actor, 'openKeyValueStore', async () => ({
    getPublicUrl: (key: string) => 'https://example.invalid/' + key,
  }));
  const dataset = t.mock.method(Actor, 'pushData', async (record: { downloadUrl: string }) => {
    assert.equal(record.downloadUrl, 'https://example.invalid/sales.svg');
    steps.push('dataset');
  });
  t.mock.method(Actor, 'charge', async ({ eventName }: { eventName: string }) => {
    steps.push(eventName);
  });
  const args = { ...chart, fileName: '../sales' };
  await execute('generate_chart', args, true);
  assert.deepEqual(steps, ['stored', 'dataset', 'chart-generated']);
  dataset.mock.mockImplementationOnce(async () => {
    throw new Error('Dataset failure');
  });
  await assert.rejects(execute('generate_chart', args, true), /Dataset failure/);
  assert.deepEqual(steps, ['stored', 'dataset', 'chart-generated', 'stored']);
});
