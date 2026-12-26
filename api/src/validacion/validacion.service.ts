import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { ResultadoCodigo, SeccionValidacion } from '@picture-house/compartido';
import { DataSource, EntityManager, In, IsNull } from 'typeorm';
import { momentoLegible } from '../comun/fechas-ar.js';
import { ordenarButacas } from '../compras/calculo.service.js';
import { normalizarCodigo } from '../compras/codigo-compra.js';
import { Compra } from '../compras/compra.entity.js';
import { buscarCompras } from '../compras/compra.json.js';
import { Actor, LogService } from '../log/log.service.js';
import { ButacaEntidad } from '../salas/butaca.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { motivoParaNoValidar } from './reglas-validacion.js';

// El mismo código sirve en la puerta y en el candy, y cada sector guarda cuándo lo usó y quién: por eso usar uno no gasta el otro.
@Injectable()
export class ValidacionService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly log: LogService,
  ) {}

  // Qué compra es y si se puede validar ahora. No cambia nada
  async consultar(codigo: string, seccion: SeccionValidacion): Promise<ResultadoCodigo> {
    const { compra, motivo } = await this.evaluar(this.dataSource.manager, codigo, seccion);
    return this.aResultado(this.dataSource.manager, compra, motivo);
  }

  // Marca el código como usado en ese sector
  validar(codigo: string, seccion: SeccionValidacion, actor: Actor): Promise<ResultadoCodigo> {
    return this.dataSource.transaction(async (manager) => {
      const { compra, motivo } = await this.evaluar(manager, codigo, seccion);
      if (!compra) throw new NotFoundException({ mensaje: motivo });
      if (motivo) throw new ConflictException({ mensaje: motivo });

      // "Marcala como usada solo si todavía no lo estaba": si dos personas confirman a la vez, la base atiende primero a una, y para
      // la otra la condición ya no se cumple (affected = 0). No hace falta bloquear la fila antes.
      const deLaCompra = { id: compra.id, estado: 'pagada' as const };
      const { affected } =
        seccion === 'entrada'
          ? await manager.update(
              Compra,
              { ...deLaCompra, entradaValidadaAt: IsNull() },
              { entradaValidadaAt: new Date(), entradaValidadaPor: actor.id },
            )
          : await manager.update(
              Compra,
              { ...deLaCompra, candyEntregadoAt: IsNull() },
              { candyEntregadoAt: new Date(), candyEntregadoPor: actor.id },
            );
      if (!affected) {
        const ahora = await this.evaluar(manager, codigo, seccion); // para decir quién lo usó
        throw new ConflictException({ mensaje: ahora.motivo ?? 'Este código se usó hace un instante' });
      }

      const pelicula = compra.funcion.pelicula.nombre;
      await this.log.registrar(
        {
          actor,
          accion: seccion === 'entrada' ? 'validar_entrada' : 'entregar_candy',
          entidad: 'compra',
          entidadId: compra.id,
          descripcion:
            seccion === 'entrada'
              ? `Validó la entrada ${compra.codigo} de "${pelicula}"`
              : `Entregó el candy de la compra ${compra.codigo} ("${pelicula}")`,
          detalle: { datos: { codigo: compra.codigo, pelicula, inicio: compra.funcion.inicio.toISOString() } },
        },
        manager,
      );
      return this.aResultado(manager, compra, null);
    });
  }

  private async evaluar(
    manager: EntityManager,
    escrito: string,
    seccion: SeccionValidacion,
  ): Promise<{ compra: Compra | null; motivo: string | null }> {
    const codigo = normalizarCodigo(escrito);
    if (codigo.length !== 9) return { compra: null, motivo: 'El código tiene que tener 8 caracteres (ej.: K7Q2-9XMD)' };
    const [compra] = await buscarCompras(manager, { codigo });
    if (!compra) return { compra: null, motivo: 'No existe ninguna compra con ese código' };

    const motivo = motivoParaNoValidar(compra, seccion);
    const uso = seccion === 'entrada' ? compra.entradaValidadaAt : compra.candyEntregadoAt;
    if (!motivo && uso) {
      const quien = seccion === 'entrada' ? compra.entradaValidadaPor : compra.candyEntregadoPor;
      const usuario = quien && (await manager.findOneBy(Usuario, { id: quien }));
      const que = seccion === 'entrada' ? 'Esta entrada ya fue validada' : 'El candy ya fue entregado';
      return { compra, motivo: `${que} el ${momentoLegible(uso)}${usuario ? ` (${usuario.nombre} ${usuario.apellido})` : ''}` };
    }
    return { compra, motivo };
  }

  private async aResultado(manager: EntityManager, compra: Compra | null, motivo: string | null): Promise<ResultadoCodigo> {
    if (!compra) return { puede_validar: false, motivo, compra: null };

    const { pelicula, sala, inicio, idioma } = compra.funcion;
    const codigos = ordenarButacas(compra.butacas.map((b) => b.butacaCodigo));
    const plano = await manager.findBy(ButacaEntidad, { codigo: In(codigos) });
    // Lo pagado en dinero y lo pagado con puntos van en renglones distintos: para entregar, es el mismo producto
    const productos = new Map<string, number>();
    for (const { nombre, cantidad } of compra.items) productos.set(nombre, (productos.get(nombre) ?? 0) + cantidad);

    return {
      puede_validar: motivo === null,
      motivo,
      compra: {
        codigo: compra.codigo,
        comprador: compra.nombre,
        pelicula: pelicula.nombre,
        restriccion_edad: pelicula.restriccionEdad,
        inicio: inicio.toISOString(),
        sala_numero: sala.numero,
        formato: sala.formato,
        idioma,
        butacas: codigos.map((codigo) => ({ codigo, tipo: plano.find((b) => b.codigo === codigo)?.tipo ?? 'normal' })),
        productos: [...productos].map(([nombre, cantidad]) => ({ nombre, cantidad })),
        combos: compra.combos.map(({ nombre, cantidad }) => ({ nombre, cantidad })),
      },
    };
  }
}
