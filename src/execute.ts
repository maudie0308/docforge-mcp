import { Actor } from 'apify';
import { schemas, type Action, checkSize, InputError } from './schemas.js';
import { generateExcel } from './generators/excel.js';
import { generateDocx } from './generators/docx.js';
import { generatePdf } from './generators/pdf.js';
import { generateChart } from './generators/chart.js';
import { reconcileTables } from './generators/reconcile.js';
import { chargeSuccess } from './billing.js';
import { storeArtifact } from './storage.js';

export async function execute(action: Action, input: unknown, batch = false) {
  checkSize(input);
  let artifact: Awaited<ReturnType<typeof storeArtifact>> | undefined;
  let details: Record<string, unknown> = {};
  switch (action) {
    case 'generate_excel': {
      const args = schemas.generate_excel.parse(input);
      artifact = await storeArtifact(await generateExcel(args), 'xlsx', args, batch);
      break;
    }
    case 'generate_docx': {
      const args = schemas.generate_docx.parse(input);
      artifact = await storeArtifact(await generateDocx(args), 'docx', args, batch);
      break;
    }
    case 'generate_pdf': {
      const args = schemas.generate_pdf.parse(input);
      artifact = await storeArtifact(await generatePdf(args), 'pdf', args, batch);
      break;
    }
    case 'generate_chart': {
      const args = schemas.generate_chart.parse(input);
      artifact = await storeArtifact(generateChart(args), 'svg', args, batch);
      break;
    }
    case 'reconcile_tables': {
      const args = schemas.reconcile_tables.parse(input);
      const { buffer, ...data } = await reconcileTables(args);
      details = data;
      if (args.includeExcel) {
        if (!buffer) throw new Error('Missing reconciliation report');
        artifact = await storeArtifact(buffer, 'xlsx', args, batch);
      }
      break;
    }
    default:
      throw new InputError('Unknown action');
  }
  const result = { action, ...details, ...artifact };
  if (batch) await Actor.pushData(result);
  await chargeSuccess(action, artifact?.sizeBytes ?? Buffer.byteLength(JSON.stringify(details)));
  return result;
}
