import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LogService } from './log-service';
import { ReporteService } from './reporte-service';

describe('servicios de reportes y log contra la API', () => {
  let servidor: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servidor = TestBed.inject(HttpTestingController);
  });
  afterEach(() => servidor.verify());

  it('las tres consultas de ventas mandan el período', () => {
    const reportes = TestBed.inject(ReporteService);
    reportes.getFacturacion('2026-12-01', '2026-12-31');
    reportes.getRankings('2026-12-01', '2026-12-31');
    reportes.getOcupacion('2026-12-01', '2026-12-31');
    for (const que of ['facturacion', 'rankings', 'ocupacion']) {
      servidor.expectOne(`/api/admin/reportes/${que}?desde=2026-12-01&hasta=2026-12-31`).flush([]);
    }
  });

  it('el log manda solo los filtros elegidos', () => {
    const filtros = { usuarioId: '', accion: 'crear', entidad: '', desde: '2026-12-20', hasta: '2026-12-26' };
    TestBed.inject(LogService).getPagina(filtros, 50, 50);
    servidor.expectOne('/api/admin/log?desde=2026-12-20&hasta=2026-12-26&saltear=50&cantidad=50&accion=crear').flush([]);
  });
});
