import { Client } from 'pg';

// Las pruebas e2e crean y borran cuentas, así que nunca usan la base con la que se trabaja: usan "cine_pruebas", en el mismo
// Postgres de Docker. Y si DATABASE_URL no es de esta máquina, no corren.
const BASE = 'cine_pruebas';

try {
  process.loadEnvFile('.env');
} catch {
  // sin .env (por ejemplo, en CI): se usan las variables del entorno
}

const url = new URL(process.env.DATABASE_URL ?? '');
if (!['localhost', '127.0.0.1'].includes(url.hostname)) {
  throw new Error(`Las pruebas e2e solo corren contra una base local, y DATABASE_URL apunta a ${url.hostname}`);
}

if (url.pathname !== `/${BASE}`) {
  const cliente = new Client({ connectionString: url.href });
  await cliente.connect();
  const { rowCount } = await cliente.query('select 1 from pg_database where datname = $1', [BASE]);
  if (!rowCount) await cliente.query(`create database ${BASE}`);
  await cliente.end();
  url.pathname = `/${BASE}`;
}

// Lo que ya está en process.env le gana al archivo .env: las pruebas no dependen de cómo tengas configurado el tuyo
Object.assign(process.env, {
  DATABASE_URL: url.href,
  JWT_SECRET: 'clave-solo-para-las-pruebas-e2e-0123456789',
  ENTORNO: 'produccion', // así se prueba también que la cookie sale con Secure
  ACCESO_RAPIDO: 'si',
  MODO_DEMO: 'no', // si no, cada prueba arrancaría vaciando y cargando la base
  CLAVE_PROXY: 'clave-de-vercel-para-las-pruebas-0123456789',
  OPENAI_API_KEY: '', // ninguna prueba le pide nada a OpenAI
  PROPIETARIO_EMAIL: 'dueno@example.com',
  PROPIETARIO_PASSWORD: 'clave-del-propietario',
});
