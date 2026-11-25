import { describe, it, expect } from 'vitest';
import { emparejarPartidas } from './emparejador';
import { PartidaValida } from './tipos';

function crearPartida(
  id: string,
  fila: number,
  origen: 'auxiliar' | 'extracto',
  diasEpoch: number,
  valorCentavos: number
): PartidaValida {
  return {
    id,
    filaOrigen: fila,
    origen,
    diasEpoch,
    fechaIso: '2026-11-25',
    fechaTexto: '25/11/2026',
    valorOriginalCentavos: valorCentavos,
    valorComparacionCentavos: valorCentavos,
    descripcion: `Item ${id}`,
  };
}

describe('Motor de Emparejamiento (emparejarPartidas)', () => {
  it('debe emparejar partidas con valor exacto y fecha dentro de tolerancia', () => {
    const aux = [crearPartida('A1', 1, 'auxiliar', 100, 5000000)];
    const ext = [crearPartida('E1', 1, 'extracto', 102, 5000000)];

    const resultado = emparejarPartidas({
      partidasAuxiliar: aux,
      partidasExtracto: ext,
      toleranciaDias: 5,
    });

    expect(resultado.parejas).toHaveLength(1);
    expect(resultado.parejas[0]?.partidaAuxiliar.id).toBe('A1');
    expect(resultado.parejas[0]?.partidaExtracto.id).toBe('E1');
    expect(resultado.parejas[0]?.diferenciaDias).toBe(2);
    expect(resultado.pendientesAuxiliar).toHaveLength(0);
    expect(resultado.pendientesExtracto).toHaveLength(0);
  });

  it('no debe emparejar si la diferencia de días excede la tolerancia', () => {
    const aux = [crearPartida('A1', 1, 'auxiliar', 100, 5000000)];
    const ext = [crearPartida('E1', 1, 'extracto', 108, 5000000)];

    const resultado = emparejarPartidas({
      partidasAuxiliar: aux,
      partidasExtracto: ext,
      toleranciaDias: 5,
    });

    expect(resultado.parejas).toHaveLength(0);
    expect(resultado.pendientesAuxiliar).toHaveLength(1);
    expect(resultado.pendientesExtracto).toHaveLength(1);
  });

  it('tolerancia 0 debe exigir coincidencia exacta de fecha', () => {
    const aux = [crearPartida('A1', 1, 'auxiliar', 100, 5000000)];
    const ext1 = [crearPartida('E1', 1, 'extracto', 101, 5000000)];
    const extExacta = [crearPartida('E2', 2, 'extracto', 100, 5000000)];

    expect(
      emparejarPartidas({ partidasAuxiliar: aux, partidasExtracto: ext1, toleranciaDias: 0 })
        .parejas
    ).toHaveLength(0);
    expect(
      emparejarPartidas({ partidasAuxiliar: aux, partidasExtracto: extExacta, toleranciaDias: 0 })
        .parejas
    ).toHaveLength(1);
  });

  it('debe cumplir Caso de Aceptación 1: Tres valores iguales con fechas distintas se emparejan a la fecha más cercana sin reusar', () => {
    const aux = [
      crearPartida('A1', 1, 'auxiliar', 10, 100000),
      crearPartida('A2', 2, 'auxiliar', 20, 100000),
      crearPartida('A3', 3, 'auxiliar', 30, 100000),
    ];
    const ext = [
      crearPartida('E1', 1, 'extracto', 11, 100000),
      crearPartida('E2', 2, 'extracto', 19, 100000),
      crearPartida('E3', 3, 'extracto', 32, 100000),
    ];

    const resultado = emparejarPartidas({
      partidasAuxiliar: aux,
      partidasExtracto: ext,
      toleranciaDias: 5,
    });

    expect(resultado.parejas).toHaveLength(3);
    const pares = resultado.parejas.map((pareja) => `${pareja.partidaAuxiliar.id}->${pareja.partidaExtracto.id}`);
    expect(pares).toContain('A1->E1');
    expect(pares).toContain('A2->E2');
    expect(pares).toContain('A3->E3');
    expect(resultado.pendientesAuxiliar).toHaveLength(0);
    expect(resultado.pendientesExtracto).toHaveLength(0);
  });

  it('debe cumplir Caso de Aceptación 2: Tres valores iguales en auxiliar y dos en extracto dejan 2 parejas y 1 pendiente', () => {
    const aux = [
      crearPartida('A1', 1, 'auxiliar', 10, 200000),
      crearPartida('A2', 2, 'auxiliar', 12, 200000),
      crearPartida('A3', 3, 'auxiliar', 14, 200000),
    ];
    const ext = [
      crearPartida('E1', 1, 'extracto', 10, 200000),
      crearPartida('E2', 2, 'extracto', 12, 200000),
    ];

    const resultado = emparejarPartidas({
      partidasAuxiliar: aux,
      partidasExtracto: ext,
      toleranciaDias: 5,
    });

    expect(resultado.parejas).toHaveLength(2);
    expect(resultado.pendientesAuxiliar).toHaveLength(1);
    expect(resultado.pendientesExtracto).toHaveLength(0);
    expect(resultado.pendientesAuxiliar[0]?.id).toBe('A3');
  });

  it('debe resolver desempates de forma determinista por orden de aparición original', () => {
    const aux = [
      crearPartida('A1', 1, 'auxiliar', 11, 50000),
      crearPartida('A2', 2, 'auxiliar', 9, 50000),
    ];
    const ext = [crearPartida('E1', 1, 'extracto', 10, 50000)];

    const resultado = emparejarPartidas({
      partidasAuxiliar: aux,
      partidasExtracto: ext,
      toleranciaDias: 5,
    });

    expect(resultado.parejas).toHaveLength(1);
    expect(resultado.parejas[0]?.partidaAuxiliar.id).toBe('A1');
    expect(resultado.pendientesAuxiliar[0]?.id).toBe('A2');
  });
});
