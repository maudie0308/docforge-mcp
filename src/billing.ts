import { Actor } from 'apify';
import type { Action } from './schemas.js';

export const events = {
  generate_excel: 'excel-generated',
  generate_docx: 'docx-generated',
  generate_pdf: 'pdf-generated',
  generate_chart: 'chart-generated',
  reconcile_tables: 'table-reconciled',
} as const;
export async function chargeSuccess(action: Action, sizeBytes: number) {
  if (!(sizeBytes > 0) || !Actor.isAtHome()) return;
  const eventName = events[action];
  try {
    await Actor.charge({ eventName, count: 1 });
  } catch (error) {
    console.warn(
      'Apify billing unavailable for ' + eventName,
      error instanceof Error ? error.message : 'Charge failed',
    );
  }
}
