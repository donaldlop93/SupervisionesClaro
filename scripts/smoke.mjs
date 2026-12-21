import { existsSync, readFileSync } from 'node:fs';

function cargarEnvLocal() {
  if (!existsSync('.env')) return;
  for (const linea of readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const match = /^([^#=]+)=(.*)$/.exec(linea.trim());
    if (!match) continue;
    const [, clave, valor] = match;
    if (process.env[clave] === undefined) process.env[clave] = valor;
  }
}

cargarEnvLocal();

const baseUrl = (process.env.SMOKE_BASE_URL || process.env.PUBLIC_APP_URL || 'http://localhost:8080').replace(/\/$/, '');
const anonKey = process.env.ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
const adminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL || '';
const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD || '';

const fallos = [];
let pasos = 0;

function ok(mensaje) {
  pasos += 1;
  console.log(`OK  ${mensaje}`);
}

function fallo(mensaje) {
  fallos.push(mensaje);
  console.error(`FAIL ${mensaje}`);
}

async function request(url, options = {}) {
  return fetch(url, { ...options, signal: AbortSignal.timeout(15000) });
}

async function check(nombre, fn) {
  try {
    await fn();
    ok(nombre);
  } catch (error) {
    fallo(`${nombre}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

if (!anonKey) fallo('Falta ANON_KEY en el entorno');
if (!adminEmail || !adminPassword) fallo('Faltan BOOTSTRAP_ADMIN_EMAIL y BOOTSTRAP_ADMIN_PASSWORD');

console.log(`Smoke test: ${baseUrl}`);
const supabaseBase = `${baseUrl}/supabase`;
const anonHeaders = {
  apikey: anonKey,
  Authorization: `Bearer ${anonKey}`,
};

await check('web sirve la SPA', async () => {
  const res = await request(`${baseUrl}/`);
  const html = await res.text();
  if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
  if (!html.includes('id="root"')) throw new Error('No contiene el contenedor de la SPA');
});

await check('API health responde ok', async () => {
  const res = await request(`${baseUrl}/api/health`);
  if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  if (body.status !== 'ok') throw new Error(`Respuesta inesperada: ${JSON.stringify(body)}`);
});

await check('anónimo lee configuración pública por REST', async () => {
  const res = await request(
    `${supabaseBase}/rest/v1/configuracion_app?select=nombre_empresa&id=eq.true`,
    { headers: anonHeaders },
  );
  if (res.status !== 200) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  const rows = await res.json();
  if (!Array.isArray(rows) || rows.length !== 1 || !rows[0].nombre_empresa) {
    throw new Error('No devolvió la fila de configuración');
  }
});

await check('anónimo no puede leer perfiles', async () => {
  const res = await request(`${supabaseBase}/rest/v1/profiles?select=id`, {
    headers: anonHeaders,
  });
  if (res.ok) throw new Error(`Debió rechazar, respondió HTTP ${res.status}`);
  if (![401, 403].includes(res.status)) throw new Error(`HTTP inesperado ${res.status}`);
});

await check('signup público deshabilitado', async () => {
  const res = await request(`${supabaseBase}/auth/v1/signup`, {
    method: 'POST',
    headers: { ...anonHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `smoke-${Date.now()}@example.com`,
      password: 'SmokeTest12345!',
    }),
  });
  if (res.ok) throw new Error('El registro público respondió 2xx');
});

await check('admin inicia sesión y lee perfiles por RLS', async () => {
  if (!adminEmail || !adminPassword) throw new Error('Faltan credenciales de admin');
  const res = await request(`${supabaseBase}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: adminEmail, password: adminPassword }),
  });
  if (res.status !== 200) throw new Error(`Login HTTP ${res.status}`);
  const session = await res.json();
  if (!session.access_token || !session.user?.id) throw new Error('Respuesta de login sin token');

  const perfiles = await request(
    `${supabaseBase}/rest/v1/profiles?select=id,rol&id=eq.${session.user.id}`,
    {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${session.access_token}`,
      },
    },
  );
  if (perfiles.status !== 200) throw new Error(`REST con admin HTTP ${perfiles.status}`);
  const rows = await perfiles.json();
  if (!Array.isArray(rows) || rows.length !== 1 || rows[0].rol !== 'admin') {
    throw new Error('El admin no pudo leer su propio perfil');
  }
});

console.log(`\n${pasos} verificaciones OK, ${fallos.length} fallos`);
if (fallos.length > 0) {
  process.exit(1);
}
