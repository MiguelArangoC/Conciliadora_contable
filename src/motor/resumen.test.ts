import { describe, it, expect } from 'vitest';
import { calcularResumenConciliacion } from './resumen';
import { ParejaConciliada, PartidaPendiente, PartidaValida } from './tipos';

function crearPartidaValida(
  id: string,
  origen: 'auxiliar' | 'extracto',
  valorOriginalCentavos: number
): PartidaValida {
  return {
    id,
    filaOrigen: 1,
    origen,
    diasEpoch: 100,
    fechaIso: '2026-11-25',
    fechaTexto: '25/11/2026',
    valorOriginalCentavos,
    valorComparacionCentavos: valorOriginalCentavos,
    descripcion: 'Test',
  };
}

describe('Cálculo de Resumen y Cuadre Contable (RF-12)', () => {
  it('debe calcular totales conciliados, pendientes y verificar cuadre matemático exacto', () => {
    const aux1 = crearPartidaValida('A1', 'auxiliar', 100000);
    const ext1 = crearPartidaValida('E1', 'extracto', 100000);

    const parejas: ParejaConciliada[] = [
      {
        id: 'p1',
        partidaAuxiliar: aux1,
        partidaExtracto: ext1,
        diferenciaDias: 0,
        valorCentavos: 100000,
      },
    ];

    const pendientesAuxiliar: PartidaPendiente[] = [
      {
        partida: crearPartidaValida('A2', 'auxiliar', 50000),
        sugerencia: { tipo: 'sin_sugerencia', descripcion: '' },
      },
    ];

    const pendientesExtracto: PartidaPendiente[] = [
      {
        partida: crearPartidaValida('E2', 'extracto', 20000),
        sugerencia: { tipo: 'probable_cargo_bancario', descripcion: '' },
      },
    ];

    const resumen = calcularResumenConciliacion(parejas, pendientesAuxiliar, pendientesExtracto);

    // Auxiliar total: 150.000 (100.000 conc + 50.000 pend)
    expect(resumen.auxiliar.totalValorCentavos).toBe(150000);
    expect(resumen.auxiliar.totalConciliadoCentavos).toBe(100000);
    expect(resumen.auxiliar.totalPendienteCentavos).toBe(50000);

    // Extracto total: 120.000 (100.000 conc + 20.000 pend)
    expect(resumen.extracto.totalValorCentavos).toBe(120000);
    expect(resumen.extracto.totalConciliadoCentavos).toBe(100000);
    expect(resumen.extracto.totalPendienteCentavos).toBe(20000);

    // Diferencia neta: 150.000 - 120.000 = 30.000
    expect(resumen.diferenciaNetaCentavos).toBe(30000);

    // Cuadre: (totalAux - totalExt) === (pendAux - pendExt) => 30.000 === (50.000 - 20.000)
    expect(resumen.cuadreVerificado).toBe(true);
  });
});
