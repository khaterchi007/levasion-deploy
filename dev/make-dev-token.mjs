// Génère une session admin de DÉVELOPPEMENT (JWT HS256, 30 jours) pour l'aperçu web de la tablette.
// Même format que levasion-api/src/auth.js (issueSession). Aucune dépendance : node:crypto uniquement.
// Usage : JWT_SECRET=... DEV_ADMIN_EMAIL=... node make-dev-token.mjs
import { createHmac } from 'node:crypto';

const secret = process.env.JWT_SECRET;
const email = process.env.DEV_ADMIN_EMAIL ?? 'dev@example.com';
if (!secret) {
  console.error('JWT_SECRET manquant');
  process.exit(1);
}

const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const header = b64({ alg: 'HS256' });
const payload = b64({ name: 'Dev local', role: 'admin', sub: email, iat: now, exp: now + 30 * 86400, iss: 'levasion-api' });
const signature = createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');

process.stdout.write(`${header}.${payload}.${signature}`);
