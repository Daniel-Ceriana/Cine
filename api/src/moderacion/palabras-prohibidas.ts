// Primer filtro de los textos: insultos que no se publican en ningún contexto. La lista es corta a propósito. Quedan afuera las que
// también se usan bien ("coger el tren", "bolitas de queso", una película sobre los nazis): el contexto lo mira OpenAI.
const PALABRAS =
  'puta puto hijodeputa hdp reputa putita putito mierda sorete pelotudo pelotuda conchudo conchuda pija poronga chota verga ojete ' +
  'garchar culiado culiada culiao trolo trola marica maricon maricones mogolico mogolica sudaca pendejo pendeja cabron cabrones ' +
  'gilipollas porno fuck fucking fucker motherfucker shit bitch cunt nigger nigga faggot porn';

// Cada letra puede venir repetida ("mieeerda") y la palabra puede estar en plural. Tiene que ser la palabra entera: "computadora"
// contiene una de la lista y está bien.
const PROHIBIDAS = new RegExp(`(?<![a-z])(${PALABRAS.replace(/[a-z]/g, '$&+').replaceAll(' ', '|')})s*(?![a-z])`);

const DISFRACES: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' };

export function tienePalabrasProhibidas(texto: string): boolean {
  const simple = texto
    .toLowerCase()
    .normalize('NFD') // separa la letra de su tilde: "ó" pasa a ser "o" + "´"
    .replace(/\p{M}/gu, '') // y acá se van las tildes
    .replace(/[013457@$]/g, (c) => DISFRACES[c])
    .replace(/(?<![a-z])([a-z])[^a-z]+(?=[a-z](?![a-z]))/g, '$1'); // "p.u t-a" -> "puta"
  return PROHIBIDAS.test(simple);
}
