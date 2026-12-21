import { createHmac, randomBytes } from 'node:crypto';

const base64url = (value) => Buffer.from(value).toString('base64url');
const secret = randomBytes(48).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const exp = now + 60 * 60 * 24 * 365 * 10;

function sign(payload) {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64url(JSON.stringify(payload));
  const signature = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

const issuer = 'supervisiones-claro';
const anonKey = sign({ role: 'anon', iss: issuer, iat: now, exp });
const serviceKey = sign({ role: 'service_role', iss: issuer, iat: now, exp });

console.log(`JWT_SECRET=${secret}`);
console.log(`ANON_KEY=${anonKey}`);
console.log(`SERVICE_ROLE_KEY=${serviceKey}`);
console.log(`POSTGRES_PASSWORD=${randomBytes(24).toString('base64url')}`);
