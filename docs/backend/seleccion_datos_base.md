# Selección de los datos base de la demo

**Aprobado por el usuario (2026-12-21).** Quedan 24 películas (incluidas las reales con sus pósters), las 4 salas, los 8 productos,
los 3 combos con precio nuevo, los 2 cupones como están (Jubilados desde 51 años) y el canje de una entrada a 5.000 puntos.
Las fechas de estreno **no se copian**: en la demo se calculan a partir de hoy, según el papel de cada película (en cartel,
próximamente o en preventa). Lo mismo con las funciones y las ventas: se generan solas.

## Películas

**Ojo con los pósters de películas reales** (Terminator, Avengers, Harry Potter...): son imágenes con derechos de autor.
En una demo pública de portfolio es común, pero si preferís no correr ese riesgo, quedate solo con las inventadas.

| Queda | Película | Clasif. | Imagen | Comentario |
|---|---|---|---|---|
| [x] | Código Cero Uno | +13 | picsum (al azar) | Inventada en el TP (imagen de picsum) |
| [x] | Umbral Oscuro | +18 | picsum (al azar) | Inventada en el TP (imagen de picsum) |
| [x] | Estación Cero | +13 | picsum (al azar) | Inventada en el TP (imagen de picsum) |
| [x] | Ríos de Colores | ATP | picsum (al azar) | Inventada en el TP (imagen de picsum) |
| [x] | Guardianes del Bosque Azul | ATP | picsum (al azar) | Inventada en el TP (imagen de picsum) |
| [x] | La Última Risa | ATP | picsum (al azar) | Inventada en el TP (imagen de picsum) |
| [x] | Terminator 2: El juicio final | +18 | subida a Supabase | Cargada por vos; película real |
| [x] | La isla olvidada | ATP | subida a Supabase | Cargada por vos; película real |
| [x] | Digger | +18 | subida a Supabase | Cargada por vos; película real |
| [x] | Avengers endgame | +13 | subida a Supabase | Cargada por vos; película real |
| [x] | Heart of the beast | +13 | subida a Supabase | Cargada por vos; película real |
| [x] | Harry Potter y la piedra filosofal | +13 | subida a Supabase | Cargada por vos; película real |
| [x] | Fall 2: Deadpoint | +18 | subida a Supabase | Cargada por vos; película real |
| [x] | Dulce sabor a muerte | +18 | subida a Supabase | Cargada por vos; película real |
| [ ] | algo | +13 | subida a Supabase | Película de prueba con datos mínimos |
| [ ] | preventa1 | ATP | subida a Supabase | Película de prueba con datos mínimos |
| [ ] | preventa2 | ATP | subida a Supabase | Película de prueba con datos mínimos |
| [x] | Butaca 14 | +13 | picsum (al azar) | Inventada (datos de prueba de P1) |
| [x] | Pochoclo Galáctico | ATP | picsum (al azar) | Inventada (datos de prueba de P1) |
| [x] | Fundido a Negro: La Última Función de la Noche en el Viejo Cine del Puerto | +13 | picsum (al azar) | Inventada (datos de prueba de P1) |
| [x] | Créditos Finales | ATP | picsum (al azar) | Inventada (datos de prueba de P1) |
| [x] | Doble Función | +13 | picsum (al azar) | Inventada (datos de prueba de P1) |
| [x] | Cortina Roja | ATP | picsum (al azar) | Inventada (datos de prueba de P1) |
| [x] | El Último Proyector | ATP | picsum (al azar) | Inventada (datos de prueba de P1) |
| [x] | Noche de Estreno | +13 | picsum (al azar) | Inventada (datos de prueba de P1) |
| [x] | La Sala Vacía | +18 | picsum (al azar) | Inventada (datos de prueba de P1) |
| [x] | Rollo Perdido | ATP | picsum (al azar) | Inventada (datos de prueba de P1) |

## Salas

- [x] Salas 1 (2D), 2 (3D), 3 (4D) y 4 (5D)
- [ ] Sala de prueba 901 (solo existía para los datos de prueba)

## Candy

Categorías: Pochoclos, Bebidas y Golosinas (quedan las tres).

| Queda | Producto | Precio | Se canjea por |
|---|---|---|---|
| [x] | Pochoclos chicos (Pochoclos) | $ 4.500 | 600 puntos |
| [x] | Pochoclos medianos (Pochoclos) | $ 6.500 | — |
| [x] | Pochoclos grandes (Pochoclos) | $ 8.500 | — |
| [x] | Gaseosa (Bebidas) | $ 3.500 | 400 puntos |
| [x] | Agua mineral (Bebidas) | $ 2.500 | — |
| [x] | Chocolate (Golosinas) | $ 2.800 | — |
| [x] | Alfajor (Golosinas) | $ 2.000 | 300 puntos |
| [x] | Caramelos (Golosinas) | $ 1.800 | — |

## Combos

Desde P2 los combos son **solo comida** (sin entradas), así que hay que ponerles precio nuevo. Propuesta: un poco
menos que comprar todo suelto.

| Queda | Combo | Trae | Suelto costaría | Precio propuesto |
|---|---|---|---|---|
| [x] | Combo Clásico | Pochoclos medianos + Gaseosa | $ 10.000 | $ 9.000 |
| [x] | Combo Pareja | Pochoclos grandes + 2 Gaseosas | $ 15.500 | $ 14.000 |
| [x] | Combo Dulce | Pochoclos chicos + Alfajor + Agua mineral | $ 9.000 | $ 8.000 |

## Cupones, puntos y configuración

- [x] Cupón **Primera compra**: 20 %
- [x] Cupón **Jubilados**: 30 % desde 51 años (¿el nombre corresponde a 51 años?)
- [ ] Canje de una entrada: **500 puntos** (como hoy). Con 1 punto por peso, equivale a comprar $ 500 para ganar una entrada de
  $ 5.000: muy barato. Propuesta: **5.000 puntos** (en el prototipo usé 3.000). Tildá una:
  - [ ] 500   - [] 3.000   - [x] 5.000
- [x] Configuración como hoy: recargo VIP $ 1.000, reserva de 5 minutos, cancelación hasta 2 horas antes, hasta 8 butacas y
  10 unidades de cada producto por compra.

## Precio de las entradas en la demo

- [x] Por formato, como en las funciones de prueba de P2: 2D $ 5.000 · 3D $ 6.500 · 4D $ 8.000 · 5D $ 9.500
