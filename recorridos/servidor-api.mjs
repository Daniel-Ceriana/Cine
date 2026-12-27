import pg from 'pg';

// Prende la API para los recorridos, con su propia base: se borra y se crea en cada corrida, así siempre arrancan de los mismos datos.
// Nunca usa la base con la que se trabaja. Y si DATABASE_URL no es de esta máquina, no arranca.
const BASE = 'cine_recorridos';

const url = new URL(process.env.DATABASE_URL ?? 'postgres://cine:cine@localhost:5432/cine');
if (!['localhost', '127.0.0.1'].includes(url.hostname)) {
  throw new Error(`Los recorridos solo corren contra una base local, y DATABASE_URL apunta a ${url.hostname}`);
}

url.pathname = '/postgres'; // para borrar una base hay que estar conectado a otra
const cliente = new pg.Client({ connectionString: url.href });
await cliente.connect();
await cliente.query(`drop database if exists ${BASE} with (force)`);
await cliente.query(`create database ${BASE}`);
await cliente.end();
url.pathname = `/${BASE}`;

// Lo que ya está en process.env le gana a api/.env: los recorridos no dependen de cómo tengas configurado el tuyo
Object.assign(process.env, {
  DATABASE_URL: url.href,
  PORT: '3100',
  ENTORNO: 'produccion', // con el límite de pedidos y la cookie como en la publicada (en localhost, Chrome la acepta sin https)
  JWT_SECRET: 'clave-solo-para-los-recorridos-0123456789',
  CLAVE_PROXY: '',
  ACCESO_RAPIDO: 'si',
  MODO_DEMO: 'si', // al arrancar aplica las migraciones y carga los datos de la demo
  PROPIETARIO_EMAIL: '',
  PROPIETARIO_PASSWORD: '',
  CLOUDINARY_URL: '', // ni imágenes ni moderación: no se le pide nada a nadie de afuera
  OPENAI_API_KEY: '',
});

process.chdir('../api');
await import('../api/dist/main.js');
