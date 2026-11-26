import { describe, it, expect, beforeEach } from 'vitest';
import { reducirEstado, ESTADO_INICIAL, fusionarConfiguracion, CONFIGURACION_PREDETERMINADA } from './store';

describe('Gestor de Estado (Store)', () => {
  beforeEach(() => {
    if (typeof globalThis.localStorage !== 'undefined' && typeof globalThis.localStorage.clear === 'function') {
      globalThis.localStorage.clear();
    }
  });

  it('debe cambiar de pantalla correctamente', () => {
    const estado = reducirEstado(ESTADO_INICIAL, {
      type: 'CAMBIAR_PANTALLA',
      payload: 'no_emparejados',
    });
    expect(estado.pantallaActiva).toBe('no_emparejados');
  });

  it('debe procesar el pegado de datos para auxiliar y reiniciar resultado previo', () => {
    const texto = "Fecha\tValor\tDescripción\n25/11/2026\t100000\tAbono";
    const estado = reducirEstado(ESTADO_INICIAL, {
      type: 'PEGAR_DATOS',
      payload: { origen: 'auxiliar', texto },
    });

    expect(estado.partidasAuxiliarRaw).toHaveLength(1);
    expect(estado.partidasAuxiliarRaw[0]?.valorRaw).toBe('100000');
    expect(estado.resultado).toBeUndefined();
  });

  it('debe ejecutar la conciliación al disparar la acción ANALIZAR', () => {
    const textoAux = "25/11/2026\t100.000\tFactura 1";
    const textoExt = "25/11/2026\t100.000\tPago factura 1";

    let estado = reducirEstado(ESTADO_INICIAL, {
      type: 'PEGAR_DATOS',
      payload: { origen: 'auxiliar', texto: textoAux },
    });

    estado = reducirEstado(estado, {
      type: 'PEGAR_DATOS',
      payload: { origen: 'extracto', texto: textoExt },
    });

    estado = reducirEstado(estado, { type: 'ANALIZAR' });

    expect(estado.resultado).toBeDefined();
    expect(estado.resultado?.parejas).toHaveLength(1);
    expect(estado.resultado?.resumen.porcentajeConciliado).toBe(100);
  });

  it('debe fusionar JSON de ajustes incompleto o inválido con la configuración predeterminada', () => {
    expect(fusionarConfiguracion({})).toEqual(CONFIGURACION_PREDETERMINADA);
    expect(fusionarConfiguracion({ modoSigno: 'invertido', toleranciaDias: -3 }).modoSigno).toBe(
      'invertido'
    );
    expect(fusionarConfiguracion({ toleranciaDias: -3 }).toleranciaDias).toBe(0);
    expect(fusionarConfiguracion({ palabrasClaveCargos: 'gmf' }).palabrasClaveCargos).toEqual(
      CONFIGURACION_PREDETERMINADA.palabrasClaveCargos
    );
  });

  it('importar ajustes rotos no debe impedir ANALIZAR', () => {
    let estado = reducirEstado(ESTADO_INICIAL, {
      type: 'PEGAR_DATOS',
      payload: { origen: 'auxiliar', texto: '25/11/2026\t100.000\tFactura 1' },
    });
    estado = reducirEstado(estado, {
      type: 'PEGAR_DATOS',
      payload: { origen: 'extracto', texto: '25/11/2026\t100.000\tPago' },
    });
    estado = reducirEstado(estado, {
      type: 'IMPORTAR_CONFIGURACION',
      payload: { palabrasClaveCargos: 'gmf', modoSigno: 'no-existe' },
    });
    estado = reducirEstado(estado, { type: 'ANALIZAR' });
    expect(estado.resultado?.parejas).toHaveLength(1);
  });

  it('debe conciliar los datos de ejemplo de la pantalla principal', () => {
    const ejemploAuxiliar = [
      'Fecha\tValor\tDescripción',
      '10/11/2026\t1.500.000\tFactura Venta 101 - Inversiones SAS',
      '12/11/2026\t2.350.000\tFactura Venta 102 - Distribuidora Andina',
      '15/11/2026\t-800.000\tPago Nómina Quincena 1',
      '18/11/2026\t450.000\tAbono Cliente Gómez',
      '20/11/2026\t3.000.000\tFactura Venta 103 - Almacenes Éxito',
      '22/11/2026\t120.000\tFactura Venta 104 - Minorista',
      '25/11/2026\t-350.000\tServicios Públicos Enel',
      '26/11/2026\t50.000\tCobro transporte',
      '28/11/2026\t70.000\tCobro embalaje',
    ].join('\n');

    const ejemploExtracto = [
      'Fecha\tValor\tDescripción',
      '11/11/2026\t1.500.000\tConsignación Nacional Inversiones',
      '13/11/2026\t2.350.000\tTransferencia Recibida Andina',
      '15/11/2026\t-800.000\tDébito Dispersión Nómina',
      '20/11/2026\t3.000.000\tTransferencia ACH Almacenes',
      '24/11/2026\t-350.000\tPago PSE Enel Colombia',
      '27/11/2026\t120.000\tDepósito Cheque Minorista (Suma cobros)',
      '28/11/2026\t-12.450\tGravamen Movimiento Financiero 4x1000',
      '29/11/2026\t-45.000\tComisión Manejo de Cuenta Bancaria',
      '20/11/2026\t450.000\tDepósito en Efectivo Corresponsal',
    ].join('\n');

    let estado = reducirEstado(ESTADO_INICIAL, {
      type: 'PEGAR_DATOS',
      payload: { origen: 'auxiliar', texto: ejemploAuxiliar },
    });
    estado = reducirEstado(estado, {
      type: 'PEGAR_DATOS',
      payload: { origen: 'extracto', texto: ejemploExtracto },
    });
    estado = reducirEstado(estado, { type: 'ANALIZAR' });

    expect(estado.resultado?.resumen.cuadreVerificado).toBe(true);
    expect(estado.resultado?.parejas.length).toBeGreaterThan(0);
    expect(estado.resultado?.pendientesExtracto.some((p) => p.sugerencia.tipo === 'probable_cargo_bancario')).toBe(
      true
    );
  });
});
