// Cuánto se llenaron las funciones de un día de la semana y una hora (función SQL ocupacion_horarios)
export interface FilaOcupacion {
  dia_semana: number; // 1 = lunes ... 7 = domingo
  hora: number; // hora de inicio, sin los minutos
  funciones: number;
  vendidas: number;
  capacidad: number; // butacas de todas esas funciones
}
