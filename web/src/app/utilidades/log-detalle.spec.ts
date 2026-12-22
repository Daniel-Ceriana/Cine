import { LogModel } from '../modelos/log-model';
import { etiquetaCampo, filasFunciones, textoDescripcion, textoProducto, valorLegible } from './log-detalle';

describe('detalle del log', () => {
  it.each([
    ['precio', 12500, '$ 12.500'],
    ['activo', false, 'No'],
    ['descripcion', null, '—'],
    ['porcentaje', 0, '0'], // el 0 es un valor, no un campo vacío
    ['tipo', 'rango_edad', 'Por edad'],
    ['tipo', 'primera_compra', 'Primera compra'],
    ['rol', 'empleado_candy', 'Empleado de candy'],
    ['fecha_estreno', '2026-12-29', '29/12/2026'],
    ['inicio', '2026-12-22T01:30:00Z', 'lun 21/12 22:30'],
    ['categoria_id', '7d1f', 'otro'], // los identificadores no se muestran
    ['nombre', 'Combo_2x1', 'Combo_2x1'], // lo que escribió una persona queda igual
  ])('%s: %s se lee "%s"', (campo, valor, esperado) => {
    expect(valorLegible(campo, valor)).toBe(esperado);
  });

  it('un campo sin etiqueta propia igual se puede leer', () => {
    expect(etiquetaCampo('precio_base')).toBe('Precio base');
    expect(etiquetaCampo('campo_nuevo')).toBe('Campo nuevo');
  });

  it('textoDescripcion separa la acción del resto', () => {
    const registro = { entidad: 'cupon', descripcion: 'Eliminó el cupón "Verano"' } as LogModel;
    expect(textoDescripcion(registro)).toEqual({ accion: 'Eliminó', resto: 'el cupón "Verano"' });
  });

  it('la configuración se nombra sin su clave interna', () => {
    const registro = { entidad: 'configuracion', descripcion: 'Modificó la configuración "recargo_vip"' } as LogModel;
    expect(textoDescripcion(registro).resto).toBe('la configuración "Recargo vip"');
  });

  it('un producto de un combo dice si se agregó, se sacó o cambió', () => {
    expect(textoProducto({ producto: 'Gaseosa', antes: null, despues: 2 })).toBe('+ 2 × Gaseosa');
    expect(textoProducto({ producto: 'Gaseosa', antes: 2, despues: null })).toBe('− Gaseosa');
    expect(textoProducto({ producto: 'Gaseosa', antes: 1, despues: 2 })).toBe('Gaseosa: 1 → 2');
  });

  it('una función muestra lo que se creó, o el antes y el después de lo que cambió', () => {
    const inicio = '2026-12-22T01:30:00Z';
    const [creada, modificada] = filasFunciones([
      { inicio, sala: 2, idioma: 'subtitulada', precio_base: 5000 },
      { inicio, cambios: { precio_base: { antes: 5000, despues: 6000 } } },
    ]);
    expect(creada).toEqual({ cuando: 'lun 21/12 22:30', lineas: ['Sala 2 · Subtitulada · $ 5.000'] });
    expect(modificada.lineas).toEqual(['Precio base: $ 5.000 → $ 6.000']);
  });
});
