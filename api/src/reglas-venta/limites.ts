// Qué valores acepta cada regla y con cuál arranca (al que vuelve la demo al reiniciarse). La pantalla del admin muestra los mismos límites; acá se hacen cumplir.
export const LIMITES: Record<string, { minimo: number; maximo: number; entero: boolean; inicial: number }> = {
  max_butacas_por_compra: { minimo: 1, maximo: 20, entero: true, inicial: 8 },
  max_unidades_candy: { minimo: 1, maximo: 50, entero: true, inicial: 10 },
  recargo_vip: { minimo: 0, maximo: 100_000, entero: false, inicial: 1000 },
  minutos_reserva: { minimo: 1, maximo: 30, entero: true, inicial: 5 },
  horas_cancelacion: { minimo: 0, maximo: 72, entero: true, inicial: 2 },
};
