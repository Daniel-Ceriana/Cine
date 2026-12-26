// Qué valores acepta cada regla. La pantalla del admin muestra los mismos límites; acá se hacen cumplir.
export const LIMITES: Record<string, { minimo: number; maximo: number; entero: boolean }> = {
  max_butacas_por_compra: { minimo: 1, maximo: 20, entero: true },
  max_unidades_candy: { minimo: 1, maximo: 50, entero: true },
  recargo_vip: { minimo: 0, maximo: 100_000, entero: false },
  minutos_reserva: { minimo: 1, maximo: 30, entero: true },
  horas_cancelacion: { minimo: 0, maximo: 72, entero: true },
};
