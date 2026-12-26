import { Router } from '@angular/router';

// Quien inició sesión (o se registró) en medio de una compra vuelve a donde estaba: /login?volver=/comprar/...
// Solo se aceptan direcciones de la compra: con cualquiera, un enlace armado por otro podría llevar a donde quisiera.
export function rutaParaVolver(router: Router): string | null {
  const volver = router.parseUrl(router.url).queryParams['volver'];
  return typeof volver === 'string' && volver.startsWith('/comprar/') ? volver : null;
}
