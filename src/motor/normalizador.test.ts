import { describe, it, expect } from 'vitest';
import { normalizarPartida, normalizarPartidas, parsearValorACentavos, parsearFechaADiasEpoch } from './normalizador';
import { PartidaRaw } from './tipos';

describe('Normalizador de Valores (parsearValorACentavos)', () => {
  it('debe interpretar números en formato colombiano/latino (es-CO: 1.234,56 -> 123456)', () => {
    const centavos = parsearValorACentavos('1.234,56', 'es-CO');
    expect(centavos).toBe(123456);
  });

  it('debe interpretar números en formato anglosajón (en-US: 1,234.56 -> 123456)', () => {
    const centavos = parsearValorACentavos('1,234.56', 'en-US');
    expect(centavos).toBe(123456);
  });

  it('debe cumplir el Caso de Aceptación 5: "1.234,56" y "1,234.56" producen el mismo valor según su formato', () => {
    const valorCO = parsearValorACentavos('1.234,56', 'es-CO');
    const valorUS = parsearValorACentavos('1,234.56', 'en-US');
    expect(valorCO).toBe(valorUS);
    expect(valorCO).toBe(123456);
  });

  it('debe interpretar enteros sin decimales correctamente', () => {
    expect(parsearValorACentavos('500000', 'es-CO')).toBe(50000000);
    expect(parsearValorACentavos('500.000', 'es-CO')).toBe(50000000);
  });

  it('en auto, "1.234" y "500.000" son miles colombianos, no 1,23 dólares', () => {
    expect(parsearValorACentavos('1.234', 'auto')).toBe(123400);
    expect(parsearValorACentavos('500.000', 'auto')).toBe(50000000);
    expect(parsearValorACentavos('1.50', 'auto')).toBe(150);
    expect(parsearValorACentavos('1.234,56', 'auto')).toBe(123456);
  });

  it('debe interpretar valores negativos con signo menos o paréntesis contables', () => {
    expect(parsearValorACentavos('-500.000,00', 'es-CO')).toBe(-50000000);
    expect(parsearValorACentavos('(500.000,00)', 'es-CO')).toBe(-50000000);
    expect(parsearValorACentavos('- 1500,50', 'es-CO')).toBe(-150050);
  });

  it('debe ignorar símbolos de moneda y espacios extra', () => {
    expect(parsearValorACentavos('$ 250.000,50 ', 'es-CO')).toBe(25000050);
    expect(parsearValorACentavos('COP 100.000', 'es-CO')).toBe(10000000);
  });

  it('debe retornar undefined ante cadenas vacías o no numéricas', () => {
    expect(parsearValorACentavos('', 'es-CO')).toBeUndefined();
    expect(parsearValorACentavos('ABC', 'es-CO')).toBeUndefined();
    expect(parsearValorACentavos('--', 'es-CO')).toBeUndefined();
  });
});

describe('Normalizador de Fechas (parsearFechaADiasEpoch)', () => {
  it('debe interpretar formato DD/MM/AAAA por defecto (S4)', () => {
    const resultado = parsearFechaADiasEpoch('25/11/2026', 'DD/MM/AAAA');
    expect(resultado).toBeDefined();
    expect(resultado?.fechaIso).toBe('2026-11-25');
    expect(resultado?.fechaTexto).toBe('25/11/2026');
  });

  it('debe calcular la diferencia de días correctamente entre dos fechas', () => {
    const fecha1 = parsearFechaADiasEpoch('20/11/2026', 'DD/MM/AAAA');
    const fecha2 = parsearFechaADiasEpoch('25/11/2026', 'DD/MM/AAAA');
    expect(fecha1).toBeDefined();
    expect(fecha2).toBeDefined();
    expect(fecha2!.diasEpoch - fecha1!.diasEpoch).toBe(5);
  });

  it('debe interpretar separadores alternativos como guiones o puntos (25-11-2026, 25.11.2026)', () => {
    const resGuiones = parsearFechaADiasEpoch('25-11-2026', 'DD/MM/AAAA');
    const resPuntos = parsearFechaADiasEpoch('25.11.2026', 'DD/MM/AAAA');
    expect(resGuiones?.fechaIso).toBe('2026-11-25');
    expect(resPuntos?.fechaIso).toBe('2026-11-25');
  });

  it('debe retornar undefined ante fechas inválidas como 32/01/2026 o texto arbitrario', () => {
    expect(parsearFechaADiasEpoch('32/01/2026', 'DD/MM/AAAA')).toBeUndefined();
    expect(parsearFechaADiasEpoch('invalido', 'DD/MM/AAAA')).toBeUndefined();
  });
});

describe('Normalización de Partidas y Modo Signo', () => {
  const partidaBase: PartidaRaw = {
    id: '1',
    filaOrigen: 1,
    origen: 'extracto',
    fechaRaw: '25/11/2026',
    valorRaw: '500.000',
    descripcionRaw: 'Abono cliente',
  };

  it('debe mantener el signo en modo Normal', () => {
    const normalizada = normalizarPartida(partidaBase, {
      modoSigno: 'normal',
      toleranciaDias: 5,
      palabrasClaveCargos: [],
      formatoNumero: 'es-CO',
      formatoFecha: 'DD/MM/AAAA',
    });

    expect(normalizada.esValida).toBe(true);
    if (normalizada.esValida) {
      expect(normalizada.partida.valorOriginalCentavos).toBe(50000000);
      expect(normalizada.partida.valorComparacionCentavos).toBe(50000000);
    }
  });

  it('debe cumplir el Caso de Aceptación 3: invertir signo del extracto en modo Invertido (-1 en extracto)', () => {
    const normalizada = normalizarPartida(partidaBase, {
      modoSigno: 'invertido',
      toleranciaDias: 5,
      palabrasClaveCargos: [],
      formatoNumero: 'es-CO',
      formatoFecha: 'DD/MM/AAAA',
    });

    expect(normalizada.esValida).toBe(true);
    if (normalizada.esValida) {
      expect(normalizada.partida.valorOriginalCentavos).toBe(50000000);
      expect(normalizada.partida.valorComparacionCentavos).toBe(-50000000);
    }
  });

  it('no debe invertir el auxiliar en modo Invertido', () => {
    const auxiliarRaw: PartidaRaw = {
      ...partidaBase,
      origen: 'auxiliar',
      valorRaw: '-500.000',
    };
    const normalizada = normalizarPartida(auxiliarRaw, {
      modoSigno: 'invertido',
      toleranciaDias: 5,
      palabrasClaveCargos: [],
      formatoNumero: 'es-CO',
      formatoFecha: 'DD/MM/AAAA',
    });

    expect(normalizada.esValida).toBe(true);
    if (normalizada.esValida) {
      expect(normalizada.partida.valorOriginalCentavos).toBe(-50000000);
      expect(normalizada.partida.valorComparacionCentavos).toBe(-50000000);
    }
  });

  it('debe clasificar filas corruptas como inválidas sin fallar (RF-04)', () => {
    const partidas: PartidaRaw[] = [
      partidaBase,
      {
        id: '2',
        filaOrigen: 2,
        origen: 'auxiliar',
        fechaRaw: 'fecha_mala',
        valorRaw: '50.000',
        descripcionRaw: 'Pago',
      },
      {
        id: '3',
        filaOrigen: 3,
        origen: 'auxiliar',
        fechaRaw: '25/11/2026',
        valorRaw: 'valor_invalido',
        descripcionRaw: 'Otro',
      },
    ];

    const config = {
      modoSigno: 'normal' as const,
      toleranciaDias: 5,
      palabrasClaveCargos: [],
      formatoNumero: 'es-CO' as const,
      formatoFecha: 'DD/MM/AAAA' as const,
    };

    const resultado = normalizarPartidas(partidas, config);
    expect(resultado.validas).toHaveLength(1);
    expect(resultado.invalidas).toHaveLength(2);
    expect(resultado.invalidas[0]?.motivoInvalidez).toContain('Fecha');
    expect(resultado.invalidas[1]?.motivoInvalidez).toContain('Valor');
  });
});
