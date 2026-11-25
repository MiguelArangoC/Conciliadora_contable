import { describe, it, expect } from 'vitest';
import { ejecutarConciliacion } from './conciliador';
import { leerTextoPegado } from './lector';
import { ConfiguracionConciliacion } from './tipos';

const TEXTO_LIBRO = `02/11/2026\t-1.500.000,00\tPAGO FACT 1001 ALFA SAS
03/11/2026\t-850.000,00\tPAGO FACT 1002 BETA LTDA
04/11/2026\t-200.000,00\tPAGO FACT 1003 GAMA
05/11/2026\t-300.000,00\tPAGO FACT 1004 DELTA
06/11/2026\t-1.000.000,00\tPAGO FACT 2001 EPSILON
06/11/2026\t-1.200.000,00\tPAGO FACT 2002 EPSILON
07/11/2026\t-300.000,00\tPAGO FACT 1005 DELTA
07/11/2026\t-800.000,00\tPAGO FACT 2003 EPSILON
09/11/2026\t-200.000,00\tPAGO FACT 1006 GAMA
09/11/2026\t-45.300,50\tPAGO FACT 1007 ZETA
12/11/2026\t-2.750.000,00\tPAGO FACT 1008 ETA
14/11/2026\t2.000.000,00\tRECAUDO CLIENTE THETA
15/11/2026\t-1.234.567,89\tPAGO FACT 1009 IOTA
16/11/2026\t-200.000,00\tPAGO FACT 1010 GAMA
20/11/2026\t-640.000,00\tPAGO FACT 3010 KAPPA CHEQUE
31/02/2026\t-100.000,00\tAJUSTE FECHA ERRADA`;

const TEXTO_EXTRACTO = `02/11/2026\t1.500.000,00\tDEBITO PAGO ALFA SAS
02/11/2026\t6.000,00\tGMF 4X1000
06/11/2026\t300.000,00\tTRANSF A DELTA
08/11/2026\t850.000,00\tTRANSF A BETA LTDA
08/11/2026\t3.000.000,00\tPAGO PROVEEDORES MULTIPLE
09/11/2026\t45.300,50\tTRANSF A ZETA
10/11/2026\t200.000,00\tTRANSF A GAMA
13/11/2026\t7.500,00\tCOMISIÓN TRANSFERENCIA ACH
14/11/2026\t-2.000.000,00\tCONSIGNACIÓN THETA
16/11/2026\t1.234.567,89\tTRANSF A IOTA
17/11/2026\t200.000,00\tTRANSF A GAMA
25/11/2026\t2.750.000,00\tTRANSF A ETA
27/11/2026\t95.000,00\tTRANSFERENCIA A TERCERO
30/11/2026\t18.900,00\tCUOTA DE MANEJO`;

const CONFIG_INVERTIDO: ConfiguracionConciliacion = {
  modoSigno: 'invertido',
  toleranciaDias: 5,
  palabrasClaveCargos: ['gmf', '4x1000', 'comision', 'cuota de manejo'],
  formatoNumero: 'es-CO',
  formatoFecha: 'DD/MM/AAAA',
};

describe('Caso de prueba completo del usuario (16 libro x 14 extracto)', () => {
  const auxRaw = leerTextoPegado(TEXTO_LIBRO, 'auxiliar', {
    indiceColumnaFecha: 0,
    indiceColumnaValor: 1,
    indiceColumnaDescripcion: 2,
    tieneEncabezado: false,
  });

  const extRaw = leerTextoPegado(TEXTO_EXTRACTO, 'extracto', {
    indiceColumnaFecha: 0,
    indiceColumnaValor: 1,
    indiceColumnaDescripcion: 2,
    tieneEncabezado: false,
  });

  const resultado = ejecutarConciliacion(auxRaw, extRaw, CONFIG_INVERTIDO);

  it('debe excluir L16 (31/02/2026) y dejar 15 válidas en libro y 14 en extracto', () => {
    expect(resultado.partidasInvalidas).toHaveLength(1);
    expect(resultado.partidasInvalidas[0]?.filaOrigen).toBe(16);
    expect(resultado.resumen.auxiliar.cantidadTotal).toBe(15);
    expect(resultado.resumen.extracto.cantidadTotal).toBe(14);
  });

  it('debe encontrar exactamente las 8 parejas esperadas', () => {
    expect(resultado.parejas).toHaveLength(8);
    const pares = resultado.parejas
      .map((p) => `L${String(p.partidaAuxiliar.filaOrigen).padStart(2, '0')}->E${String(p.partidaExtracto.filaOrigen).padStart(2, '0')}`)
      .sort();

    expect(pares).toEqual([
      'L01->E01',
      'L02->E04',
      'L04->E03',
      'L09->E07',
      'L10->E06',
      'L12->E09',
      'L13->E10',
      'L14->E11',
    ]);
  });

  it('debe dejar 7 pendientes en libro y 6 en extracto (13 total) con sus sugerencias exactas', () => {
    const todosPendientes = [...resultado.pendientesAuxiliar, ...resultado.pendientesExtracto];
    expect(resultado.pendientesAuxiliar).toHaveLength(7);
    expect(resultado.pendientesExtracto).toHaveLength(6);
    expect(todosPendientes).toHaveLength(13);

    const conteoPorTipo = todosPendientes.reduce(
      (acc, item) => {
        acc[item.sugerencia.tipo] = (acc[item.sugerencia.tipo] ?? 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );

    expect(conteoPorTipo['probable_cargo_bancario']).toBe(3);
    expect(conteoPorTipo['combinacion_uno_a_varios']).toBe(4);
    expect(conteoPorTipo['fuera_de_tolerancia']).toBe(2);
    expect(conteoPorTipo['sin_sugerencia']).toBe(4);
  });

  it('debe cuadrar los totales del resumen con signos ya invertidos', () => {
    const { resumen } = resultado;
    expect(resumen.auxiliar.totalConciliadoCentavos).toBe(-232986839);
    expect(resumen.extracto.totalConciliadoCentavos).toBe(-232986839);

    expect(resumen.auxiliar.totalPendienteCentavos).toBe(-689000000);
    expect(resumen.extracto.totalPendienteCentavos).toBe(-587740000);

    expect(resumen.auxiliar.totalValorCentavos).toBe(-921986839);
    expect(resumen.extracto.totalValorCentavos).toBe(-820726839);

    expect(resumen.diferenciaNetaCentavos).toBe(-101260000);
    expect(resumen.cuadreVerificado).toBe(true);
  });
});
