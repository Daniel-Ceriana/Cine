// El cine trabaja en hora argentina, pero Render y Neon corren en UTC: a las 21:00 de Argentina, para el servidor ya es
// "mañana". Todo lo que dependa de qué día es hoy pasa por acá.
const FORMATO_AR = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Argentina/Buenos_Aires',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}); // en-CA escribe las fechas como 'YYYY-MM-DD'

// Día de hoy en Argentina, 'YYYY-MM-DD'
export function hoyAr(ahora = new Date()): string {
  return FORMATO_AR.format(ahora);
}

// Si es un día que existe: '2026-02-31' tiene el formato correcto, pero JavaScript lo corre al 3 de marzo
export function esFechaReal(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const fecha = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === texto;
}

// Años cumplidos a un día dado. Se comparan los textos 'MM-DD': nada de restar milisegundos ni zonas horarias
export function edad(nacimiento: string, dia = hoyAr()): number {
  const anios = Number(dia.slice(0, 4)) - Number(nacimiento.slice(0, 4));
  return dia.slice(5) >= nacimiento.slice(5) ? anios : anios - 1;
}

// ---- Funciones del cine ----
// Argentina está fija en UTC-3 (no tiene horario de verano desde 2009)
const DESFASE_AR = '-03:00';

const PARTES_AR = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Argentina/Buenos_Aires',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

// '2026-12-26' + '21:00' (hora argentina) -> el momento exacto, que en la base queda como 2026-12-27 00:00 UTC
export function momentoAr(fecha: string, hora: string): Date {
  return new Date(`${fecha}T${hora}:00${DESFASE_AR}`);
}

// El camino inverso: un momento -> el día y la hora que se ven en Argentina
export function partesAr(momento: Date): { fecha: string; hora: string } {
  return { fecha: FORMATO_AR.format(momento), hora: PARTES_AR.format(momento) };
}

// 'YYYY-MM-DD' + n días. Se calcula en UTC, donde todos los días duran 24 horas
export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

// 'YYYY-MM-DD' -> 'DD/MM/YYYY'
export function fechaLegible(fecha: string): string {
  return fecha.split('-').reverse().join('/');
}

// Un momento -> 'DD/MM/YYYY HH:mm' en hora argentina, para los mensajes
export function momentoLegible(momento: Date): string {
  const { fecha, hora } = partesAr(momento);
  return `${fechaLegible(fecha)} ${hora}`;
}

// Día de la semana en Argentina: 0 = domingo ... 6 = sábado. La función del martes a las 23:00 es del martes, aunque en UTC ya
// sea miércoles
export function diaSemanaAr(momento: Date): number {
  return new Date(`${partesAr(momento).fecha}T00:00:00Z`).getUTCDay();
}
