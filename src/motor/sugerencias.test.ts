import { describe, it, expect } from 'vitest';
import { generarSugerenciasParaPendientes } from './sugerencias';
import { PartidaValida } from './tipos';

function crearPartida(
  id: string,
  fila: number,
  origen: 'auxiliar' | 'extracto',
  diasEpoch: number,
  valorCentavos: number,
  descripcion: string = ''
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
    descripcion,
  };
}

describe('Generador de Sugerencias para Pendientes', () => {
  const palabrasClaveCargos = ['gmf', '4x1000', 'comision', 'cuota de manejo'];

  it('debe cumplir Caso de Aceptación 4: Cargo bancario por palabra clave (GMF, 4x1000)', () => {
    const pendientesExtracto = [
      crearPartida('E1', 1, 'extracto', 100, -840000, 'GRAVAMEN MOVIMIENTO FINANCIERO 4X1000'),
    ];

    const resultado = generarSugerenciasParaPendientes({
      pendientesAuxiliar: [],
      pendientesExtracto,
      palabrasClaveCargos,
      toleranciaDias: 5,
    });

    expect(resultado.extracto).toHaveLength(1);
    expect(resultado.extracto[0]?.sugerencia.tipo).toBe('probable_cargo_bancario');
    expect(resultado.extracto[0]?.sugerencia.descripcion).toContain('palabra clave');
  });

  it('debe sugerir coincidencia fuera de tolerancia cuando existe el mismo valor con delta de días mayor', () => {
    const pendientesAuxiliar = [crearPartida('A1', 1, 'auxiliar', 100, 1500000, 'Factura 101')];
    const pendientesExtracto = [crearPartida('E1', 1, 'extracto', 120, 1500000, 'Consignacion')];

    const resultado = generarSugerenciasParaPendientes({
      pendientesAuxiliar,
      pendientesExtracto,
      palabrasClaveCargos,
      toleranciaDias: 5,
    });

    expect(resultado.auxiliar[0]?.sugerencia.tipo).toBe('fuera_de_tolerancia');
    expect(resultado.auxiliar[0]?.sugerencia.descripcion).toContain('20 días');
    expect(resultado.auxiliar[0]?.sugerencia.partidasRelacionadasIds).toContain('E1');

    expect(resultado.extracto[0]?.sugerencia.tipo).toBe('fuera_de_tolerancia');
    expect(resultado.extracto[0]?.sugerencia.partidasRelacionadasIds).toContain('A1');
  });

  it('debe sugerir combinación uno a varios de hasta 4 partidas cuya suma coincida (S2)', () => {
    const pendientesExtracto = [
      crearPartida('E1', 1, 'extracto', 100, 100000, 'Depósito múltiple'),
    ];
    const pendientesAuxiliar = [
      crearPartida('A1', 1, 'auxiliar', 102, 30000, 'Factura 1'),
      crearPartida('A2', 2, 'auxiliar', 103, 50000, 'Factura 2'),
      crearPartida('A3', 3, 'auxiliar', 104, 20000, 'Factura 3'),
    ];

    const resultado = generarSugerenciasParaPendientes({
      pendientesAuxiliar,
      pendientesExtracto,
      palabrasClaveCargos,
      toleranciaDias: 5,
    });

    expect(resultado.extracto[0]?.sugerencia.tipo).toBe('combinacion_uno_a_varios');
    expect(resultado.extracto[0]?.sugerencia.partidasRelacionadasIds).toEqual(['A1', 'A2', 'A3']);
    expect(resultado.extracto[0]?.sugerencia.descripcion).toContain('3 partidas');
  });

  it('debe clasificar como "sin_sugerencia" cuando no hay coincidencias ni palabras clave', () => {
    const pendientesAuxiliar = [crearPartida('A1', 1, 'auxiliar', 100, 9999999, 'Gasto unico')];

    const resultado = generarSugerenciasParaPendientes({
      pendientesAuxiliar,
      pendientesExtracto: [],
      palabrasClaveCargos,
      toleranciaDias: 5,
    });

    expect(resultado.auxiliar[0]?.sugerencia.tipo).toBe('sin_sugerencia');
  });
});
