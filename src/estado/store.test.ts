import { describe, it, expect, beforeEach } from 'vitest';
import { reducirEstado, ESTADO_INICIAL } from './store';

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
});
