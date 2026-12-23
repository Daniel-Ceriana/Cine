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
