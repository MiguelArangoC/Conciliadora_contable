import { describe, it, expect } from 'vitest';
import { ejecutarConciliacion } from './conciliador';
import { leerTextoPegado } from './lector';
import { ConfiguracionConciliacion } from './tipos';

const TEXTO_LIBRO_2 = `01/10/2026\t-2.400.000,00\tPAGO FACT 5001 OMEGA SAS
02/10/2026\t-1.750.000,00\tPAGO FACT 5002 SIGMA LTDA
08/10/2026\t-430.000,00\tPAGO FACT 5003 TAU
09/10/2026\t-500.000,00\tPAGO FACT 5004 PHI
09/10/2026\t-500.000,00\tPAGO FACT 5005 PHI
12/10/2026\t-1.800.000,00\tPAGO FACT 5006 CHI
12/10/2026\t-700.000,00\tPAGO FACT 5007 CHI
14/10/2026\t-3.300.000,00\tPAGO FACT 5008 PSI
15/10/2026\t4.100.000,00\tRECAUDO CLIENTE OMICRON
16/10/2026\t-87.654,32\tPAGO FACT 5009 RHO
19/10/2026\t-300.000,00\tPAGO FACT 5010 LAMBDA
19/10/2026\t300.000,00\tDEVOLUCION PROVEEDOR LAMBDA
29/02/2026\t-50.000,00\tAJUSTE FECHA ERRADA
22/10/2026\t-910.000,00\tPAGO FACT 5011 TETA CHEQUE
28/10/2026\t-1.150.000,00\tPAGO FACT 5012 KAPPA
30/10/2026\t-33.000,00\tPAGO FACT 5013 MU
30/10/2026\t-615.000,00\tPAGO FACT 5014 NU`;

const TEXTO_EXTRACTO_2 = `01/10/2026\t2.400.000,00\tDEBITO PAGO OMEGA SAS
01/10/2026\t9.600,00\tGMF 4X1000
06/10/2026\t430.000,00\tTRANSF A TAU
07/10/2026\t1.750.000,00\tTRANSF A SIGMA LTDA
09/10/2026\t500.000,00\tTRANSF A PHI
10/10/2026\t500.000,00\tTRANSF A PHI
13/10/2026\t2.500.000,00\tPAGO PROVEEDORES MULTIPLE
13/10/2026\t8.500,00\tCOMISIÓN TRANSFERENCIA ACH
15/10/2026\t-4.100.000,00\tCONSIGNACIÓN OMICRON
18/10/2026\t87.654,32\tTRANSF A RHO
19/10/2026\t300.000,00\tTRANSF A LAMBDA
20/10/2026\t3.300.000,00\tTRANSF A PSI
31/09/2026\t120.000,00\tNOTA DEBITO FECHA ERRADA
27/10/2026\t140.000,00\tTRANSFERENCIA A TERCERO
30/10/2026\t19.900,00\tCUOTA DE MANEJO`;

const CONFIG_INVERTIDO: ConfiguracionConciliacion = {
  modoSigno: 'invertido',
  toleranciaDias: 5,
  palabrasClaveCargos: ['gmf', '4x1000', 'comision', 'cuota de manejo'],
  formatoNumero: 'es-CO',
  formatoFecha: 'DD/MM/AAAA',
};

describe('Caso de prueba 2 del usuario (pegado automático sin encabezado)', () => {
  // Usar leerTextoPegado SIN mapeo manual, tal como lo hace la UI al pegar
  const auxRaw = leerTextoPegado(TEXTO_LIBRO_2, 'auxiliar');
  const extRaw = leerTextoPegado(TEXTO_EXTRACTO_2, 'extracto');
  const resultado = ejecutarConciliacion(auxRaw, extRaw, CONFIG_INVERTIDO);

  it('debe cargar todas las filas incluyendo E01 y excluir solo L13 y E13', () => {
    expect(auxRaw).toHaveLength(17);
    expect(extRaw).toHaveLength(15);
    expect(resultado.partidasInvalidas).toHaveLength(2);
    expect(resultado.resumen.auxiliar.cantidadTotal).toBe(16);
    expect(resultado.resumen.extracto.cantidadTotal).toBe(14);
  });

  it('debe encontrar exactamente las 8 parejas esperadas incluyendo L01->E01', () => {
    expect(resultado.parejas).toHaveLength(8);
    const pares = resultado.parejas
      .map(
        (p) =>
          `L${String(p.partidaAuxiliar.filaOrigen).padStart(2, '0')}->E${String(p.partidaExtracto.filaOrigen).padStart(2, '0')}`
      )
      .sort();

    expect(pares).toEqual([
      'L01->E01',
      'L02->E04',
      'L03->E03',
      'L04->E05',
      'L05->E06',
      'L09->E09',
      'L10->E10',
      'L11->E11',
    ]);
  });

  it('debe clasificar 14 pendientes: 3 cargo, 3 combinacion (con texto en singular), 2 fuera de tolerancia y 6 sin sugerencia', () => {
    const todosPendientes = [...resultado.pendientesAuxiliar, ...resultado.pendientesExtracto];
    expect(resultado.pendientesAuxiliar).toHaveLength(8);
    expect(resultado.pendientesExtracto).toHaveLength(6);
    expect(todosPendientes).toHaveLength(14);

    const conteoPorTipo = todosPendientes.reduce(
      (acc, item) => {
        acc[item.sugerencia.tipo] = (acc[item.sugerencia.tipo] ?? 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );

    expect(conteoPorTipo['probable_cargo_bancario']).toBe(3);
    expect(conteoPorTipo['combinacion_uno_a_varios']).toBe(3);
    expect(conteoPorTipo['fuera_de_tolerancia']).toBe(2);
    expect(conteoPorTipo['sin_sugerencia']).toBe(6);

    const l06 = resultado.pendientesAuxiliar.find((p) => p.partida.filaOrigen === 6);
    expect(l06?.sugerencia.descripcion).toContain('junto a otra partida');
  });

  it('debe cuadrar exactamente los totales del resumen', () => {
    const { resumen } = resultado;
    expect(resumen.auxiliar.totalConciliadoCentavos).toBe(-186765432);
    expect(resumen.extracto.totalConciliadoCentavos).toBe(-186765432);
    expect(resumen.auxiliar.totalPendienteCentavos).toBe(-820800000);
    expect(resumen.extracto.totalPendienteCentavos).toBe(-597800000);
    expect(resumen.auxiliar.totalValorCentavos).toBe(-1007565432);
    expect(resumen.extracto.totalValorCentavos).toBe(-784565432);
    expect(resumen.diferenciaNetaCentavos).toBe(-223000000);
    expect(resumen.cuadreVerificado).toBe(true);
  });
});
