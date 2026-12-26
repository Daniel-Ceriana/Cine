// Un día con movimiento del reporte de facturación, en hora argentina
export interface FilaReporte {
  dia: string; // 'YYYY-MM-DD'
  compras: number; // compras pagadas ese día
  entradas: number; // todas las vendidas: en dinero, con puntos y gratis por el 2x1
  entradas_con_puntos: number; // de esas, las canjeadas
  entradas_2x1: number; // de esas, las gratis
  ventas_entradas: number;
  ventas_candy: number;
  ventas_total: number;
  credito_usado: number; // parte pagada con crédito (no es dinero nuevo)
  cobrado_dinero: number; // ventas_total - credito_usado
  canceladas: number; // compras canceladas ese día (del cliente o del cine)
  entradas_canceladas: number;
  cancelado: number; // total de esas compras
  neto: number; // ventas_total - cancelado
}

export interface FilaRanking {
  nombre: string;
  cantidad: number;
}

// Los más vendidos de un período, de mayor a menor
export interface Rankings {
  peliculas: FilaRanking[]; // entradas
  productos: FilaRanking[]; // unidades, sin contar las que vinieron en un combo
  combos: FilaRanking[];
}

// Cuánto se llenaron las funciones de un día de la semana y una hora
export interface FilaOcupacion {
  dia_semana: number; // 1 = lunes ... 7 = domingo
  hora: number; // hora de inicio, sin los minutos
  funciones: number;
  vendidas: number;
  capacidad: number; // butacas de todas esas funciones
}
