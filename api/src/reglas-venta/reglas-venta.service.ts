import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { ValorConfiguracion } from '@picture-house/compartido';
import { DataSource, Repository } from 'typeorm';
import { Actor, LogService } from '../log/log.service.js';
import { GuardarReglasDto } from './dto/reglas-venta.dto.js';
import { LIMITES } from './limites.js';
import { ReglaVenta } from './regla-venta.entity.js';

@Injectable()
export class ReglasVentaService {
  constructor(
    @InjectRepository(ReglaVenta) private readonly reglas: Repository<ReglaVenta>,
    private readonly dataSource: DataSource,
    private readonly log: LogService,
  ) {}

  todas(): Promise<ValorConfiguracion[]> {
    return this.reglas.find({ order: { clave: 'ASC' } });
  }

  // Todos los cambios juntos: o se guardan todos o ninguno
  async guardar({ valores }: GuardarReglasDto, actor: Actor): Promise<ValorConfiguracion[]> {
    for (const { clave, valor } of valores) {
      const { minimo, maximo, entero } = LIMITES[clave];
      if (valor < minimo || valor > maximo || (entero && !Number.isInteger(valor))) {
        const mensaje = `Tiene que ser un número ${entero ? 'entero ' : ''}entre ${minimo} y ${maximo.toLocaleString('es-AR')}`;
        throw new BadRequestException({ mensaje, campo: clave });
      }
    }

    await this.dataSource.transaction(async (manager) => {
      // Siempre en el mismo orden, para que dos guardados a la vez no se traben
      for (const { clave, valor } of [...valores].sort((a, b) => a.clave.localeCompare(b.clave))) {
        const regla = await manager.findOne(ReglaVenta, { where: { clave }, lock: { mode: 'pessimistic_write' } });
        if (!regla) throw new NotFoundException({ mensaje: 'Esa opción de configuración no existe', campo: clave });
        await manager.update(ReglaVenta, clave, { valor });
        await this.log.registrarCambio(
          {
            actor,
            entidad: 'configuracion',
            entidadId: clave,
            nombre: `la configuración "${clave}"`,
            antes: { valor: regla.valor },
            despues: { valor },
          },
          manager,
        );
      }
    });
    return this.todas();
  }
}
