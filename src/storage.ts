import { Actor } from 'apify';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const mime = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
  svg: 'image/svg+xml',
};
export type Extension = keyof typeof mime;
export function safeName(name: string, ext: Extension) {
  const stem = name
    .split(/[\\/]/)
    .pop()!
    .replace(/\.(xlsx|docx|pdf|svg)$/i, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
  return (stem || 'docforge') + '.' + ext;
}
export async function storeArtifact(
  buffer: Buffer,
  ext: Extension,
  options: { fileName?: string; includeBase64?: boolean },
  batch: boolean,
) {
  if (!buffer.length) throw new Error('Generated file is empty');
  const name = safeName(options.fileName ?? 'docforge', ext);
  const fileName = batch ? name : randomUUID() + '-' + name;
  const mimeType = mime[ext];
  let downloadUrl: string | undefined;
  if (batch || Actor.isAtHome()) {
    await Actor.setValue(fileName, buffer, { contentType: mimeType });
    downloadUrl = (await Actor.openKeyValueStore()).getPublicUrl(fileName);
  } else if (process.env.DOCFORGE_OUTPUT_DIR) {
    const dir = resolve(process.env.DOCFORGE_OUTPUT_DIR);
    await mkdir(dir, { recursive: true });
    const path = resolve(dir, fileName);
    await writeFile(path, buffer, { flag: 'wx' });
    downloadUrl = pathToFileURL(path).href;
  }
  const base64 = options.includeBase64 || !downloadUrl ? buffer.toString('base64') : undefined;
  return {
    fileName,
    mimeType,
    sizeBytes: buffer.length,
    downloadUrl: downloadUrl ?? 'data:' + mimeType + ';base64,' + base64,
    ...(options.includeBase64 ? { base64 } : {}),
  };
}
