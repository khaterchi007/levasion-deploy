#!/usr/bin/env node
/**
 * Génère les QR codes des tables + une planche imprimable (HTML, 1 carte par table).
 *
 *   cd scripts && npm install
 *   TABLE_SIGNING_SECRET=... node generate-qr.mjs --tables 30 --domain levasion-bar.com
 *
 * Résultat : ../qrcodes/table-01.svg, table-01.png, ..., planche.html (à ouvrir puis imprimer).
 * Le secret DOIT être identique à TABLE_SIGNING_SECRET de l'API (fichier .env du serveur).
 */
import { createHmac } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import QRCode from 'qrcode';

const here = dirname(fileURLToPath(import.meta.url));

// Charge ../.env s'il existe (pratique sur le serveur)
const envFile = join(here, '..', '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const { values } = parseArgs({
  options: {
    tables: { type: 'string', default: process.env.MAX_TABLES ?? '30' },
    from: { type: 'string', default: '1' },
    domain: { type: 'string', default: process.env.DOMAIN ?? 'levasion-bar.com' },
    out: { type: 'string', default: join(here, '..', 'qrcodes') },
  },
});

const secret = process.env.TABLE_SIGNING_SECRET;
if (!secret || secret.length < 16) {
  console.error('TABLE_SIGNING_SECRET manquant (>= 16 caractères). Le définir dans ../.env ou en variable.');
  process.exit(1);
}

// Même algorithme que levasion-api/src/tables.js
const tableKey = (t) => createHmac('sha256', secret).update(`table:${t}`).digest('base64url').slice(0, 16);

const from = Number(values.from);
const to = Number(values.tables);
mkdirSync(values.out, { recursive: true });

const cards = [];
for (let t = from; t <= to; t++) {
  const url = `https://${values.domain}/t/${t}?k=${tableKey(t)}`;
  const name = `table-${String(t).padStart(2, '0')}`;
  const opts = { errorCorrectionLevel: 'M', margin: 2, color: { dark: '#14110f', light: '#ffffff' } };
  const svg = await QRCode.toString(url, { ...opts, type: 'svg' });
  writeFileSync(join(values.out, `${name}.svg`), svg);
  await QRCode.toFile(join(values.out, `${name}.png`), url, { ...opts, width: 1024 });
  cards.push({ t, url, svg });
  console.log(`${name}  ${url}`);
}

const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>QR codes — L'Évasion</title>
<style>
  @page { size: A4; margin: 10mm; }
  body { font-family: Georgia, serif; margin: 0; }
  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8mm; }
  .card { border: 1px dashed #bbb; border-radius: 4mm; padding: 6mm; text-align: center; break-inside: avoid; }
  .brand { font-size: 20pt; color: #b07a35; }
  .table { font: 700 16pt system-ui, sans-serif; margin: 2mm 0; }
  .card svg { width: 55mm; height: 55mm; }
  .hint { font: 10pt system-ui, sans-serif; color: #444; }
</style></head><body><div class="grid">
${cards
  .map(
    (c) => `<div class="card"><div class="brand">L'Évasion</div><div class="table">Table ${c.t}</div>${c.svg}
<div class="hint">Scannez pour voir le menu et commander</div></div>`,
  )
  .join('\n')}
</div></body></html>`;
writeFileSync(join(values.out, 'planche.html'), html);
console.log(`\n${cards.length} QR codes générés dans ${values.out} — ouvrir planche.html pour imprimer.`);
