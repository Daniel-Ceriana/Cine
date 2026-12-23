import { SetMetadata } from '@nestjs/common';

export const CLAVE_PUBLICO = 'publico';

// @Publico(): la ruta se puede usar sin sesión. SetMetadata le pega una etiqueta a la ruta y SesionGuard la lee.
// Todas las rutas nacen cerradas: olvidarse de este decorador da un 401 que se nota enseguida; si fuera al revés
// (marcar las privadas), un olvido dejaría datos abiertos sin que nadie se entere.
export const Publico = () => SetMetadata(CLAVE_PUBLICO, true);
