import { describe, it, expect } from 'vitest';
import { ejecutarConciliacion } from './conciliador';
import { ConfiguracionConciliacion, PartidaRaw } from './tipos';

const CONFIG_BASE: ConfiguracionConciliacion = {
  modoSigno: 'normal',
  toleranciaDias: 5,
  palabrasClaveCargos: ['gmf', '4x1000', 'comision', 'cuota de manejo'],
  formatoNumero: 'es-CO',
  formatoFecha: 'DD/MM/AAAA',
};

describe('Casos de Aceptación Clave de la Arquitectura (Sección 7)', () => {
  it('Caso 1: Tres valores iguales en cada lista con fechas distintas se emparejan a la fecha más cercana sin reusar', () => {
    const aux: PartidaRaw[] = [
      { id: 'A1', filaOrigen: 1, origen: 'auxiliar', fechaRaw: '10/11/2026', valorRaw: '100.000', descripcionRaw: 'Cobro 1' },
      { id: 'A2', filaOrigen: 2, origen: 'auxiliar', fechaRaw: '20/11/2026', valorRaw: '100.000', descripcionRaw: 'Cobro 2' },
      { id: 'A3', filaOrigen: 3, origen: 'auxiliar', fechaRaw: '30/11/2026', valorRaw: '100.000', descripcionRaw: 'Cobro 3' },
    ];

    const ext: PartidaRaw[] = [
      { id: 'E1', filaOrigen: 1, origen: 'extracto', fechaRaw: '11/11/2026', valorRaw: '100.000', descripcionRaw: 'Recaudo 1' },
      { id: 'E2', filaOrigen: 2, origen: 'extracto', fechaRaw: '19/11/2026', valorRaw: '100.000', descripcionRaw: 'Recaudo 2' },
      { id: 'E3', filaOrigen: 3, origen: 'extracto', fechaRaw: '02/12/2026', valorRaw: '100.000', descripcionRaw: 'Recaudo 3' },
    ];

    const resultado = ejecutarConciliacion(aux, ext, CONFIG_BASE);

    expect(resultado.parejas).toHaveLength(3);
    expect(resultado.pendientesAuxiliar).toHaveLength(0);
    expect(resultado.pendientesExtracto).toHaveLength(0);

    const parejasMap = new Map(resultado.parejas.map(p => [p.partidaAuxiliar.id, p.partidaExtracto.id]));
    expect(parejasMap.get('A1')).toBe('E1');
    expect(parejasMap.get('A2')).toBe('E2');
    expect(parejasMap.get('A3')).toBe('E3');
    expect(resultado.resumen.cuadreVerificado).toBe(true);
  });

  it('Caso 2: Tres valores iguales en el auxiliar y dos en el extracto dejan 2 parejas y 1 pendiente', () => {
    const aux: PartidaRaw[] = [
      { id: 'A1', filaOrigen: 1, origen: 'auxiliar', fechaRaw: '10/11/2026', valorRaw: '250.000', descripcionRaw: 'Pago 1' },
      { id: 'A2', filaOrigen: 2, origen: 'auxiliar', fechaRaw: '12/11/2026', valorRaw: '250.000', descripcionRaw: 'Pago 2' },
      { id: 'A3', filaOrigen: 3, origen: 'auxiliar', fechaRaw: '14/11/2026', valorRaw: '250.000', descripcionRaw: 'Pago 3' },
    ];

    const ext: PartidaRaw[] = [
      { id: 'E1', filaOrigen: 1, origen: 'extracto', fechaRaw: '10/11/2026', valorRaw: '250.000', descripcionRaw: 'Debito 1' },
      { id: 'E2', filaOrigen: 2, origen: 'extracto', fechaRaw: '12/11/2026', valorRaw: '250.000', descripcionRaw: 'Debito 2' },
    ];

    const resultado = ejecutarConciliacion(aux, ext, CONFIG_BASE);

    expect(resultado.parejas).toHaveLength(2);
    expect(resultado.pendientesAuxiliar).toHaveLength(1);
    expect(resultado.pendientesExtracto).toHaveLength(0);
    expect(resultado.pendientesAuxiliar[0]?.partida.id).toBe('A3');
    expect(resultado.resumen.cuadreVerificado).toBe(true);
  });

  it('Caso 3: Modo Invertido: un pago de -500.000 en libros y +500.000 en extracto se concilian', () => {
    const aux: PartidaRaw[] = [
      { id: 'A1', filaOrigen: 1, origen: 'auxiliar', fechaRaw: '15/11/2026', valorRaw: '-500.000', descripcionRaw: 'Pago proveedor' },
    ];

    const ext: PartidaRaw[] = [
      { id: 'E1', filaOrigen: 1, origen: 'extracto', fechaRaw: '16/11/2026', valorRaw: '500.000', descripcionRaw: 'Debito bancario' },
    ];

    const configInvertida: ConfiguracionConciliacion = {
      ...CONFIG_BASE,
      modoSigno: 'invertido',
    };

    const resultado = ejecutarConciliacion(aux, ext, configInvertida);

    expect(resultado.parejas).toHaveLength(1);
    expect(resultado.parejas[0]?.partidaAuxiliar.id).toBe('A1');
    expect(resultado.parejas[0]?.partidaExtracto.id).toBe('E1');
    expect(resultado.pendientesAuxiliar).toHaveLength(0);
    expect(resultado.pendientesExtracto).toHaveLength(0);
  });

  it('Caso 4: Un cargo de 4x1000 sin pareja en libros aparece como "probable cargo bancario"', () => {
    const aux: PartidaRaw[] = [];
    const ext: PartidaRaw[] = [
      { id: 'E1', filaOrigen: 1, origen: 'extracto', fechaRaw: '20/11/2026', valorRaw: '-12.450', descripcionRaw: 'IMPUESTO GOBIERNO 4X1000 NOVIEMBRE' },
    ];

    const resultado = ejecutarConciliacion(aux, ext, CONFIG_BASE);

    expect(resultado.parejas).toHaveLength(0);
    expect(resultado.pendientesExtracto).toHaveLength(1);
    expect(resultado.pendientesExtracto[0]?.sugerencia.tipo).toBe('probable_cargo_bancario');
    expect(resultado.resumen.cuadreVerificado).toBe(true);
  });

  it('Caso 5: El texto "1.234,56" y "1,234.56" producen el mismo valor tras elegir el formato correspondiente', () => {
    const aux: PartidaRaw[] = [
      { id: 'A1', filaOrigen: 1, origen: 'auxiliar', fechaRaw: '20/11/2026', valorRaw: '1.234,56', descripcionRaw: 'Item CO' },
    ];
    const ext: PartidaRaw[] = [
      { id: 'E1', filaOrigen: 1, origen: 'extracto', fechaRaw: '20/11/2026', valorRaw: '1,234.56', descripcionRaw: 'Item US' },
    ];

    // Con auto-detección o formato adecuado para cada lado
    const configAuto: ConfiguracionConciliacion = {
      ...CONFIG_BASE,
      formatoNumero: 'auto',
    };

    const resultado = ejecutarConciliacion(aux, ext, configAuto);

    expect(resultado.parejas).toHaveLength(1);
    expect(resultado.parejas[0]?.valorCentavos).toBe(123456);
  });
});

describe('Requisito No Funcional RNF-02: Rendimiento con 5.000 filas por lista (< 2 segundos)', () => {
  it('debe procesar 5.000 filas por lado en menos de 2.000 ms', () => {
    const TOTAL_FILAS = 5000;
    const aux: PartidaRaw[] = [];
    const ext: PartidaRaw[] = [];

    // Generar 5000 filas con grupos de valores repetidos y fechas variadas
    for (let i = 1; i <= TOTAL_FILAS; i++) {
      const valorBase = (i % 500) * 1000 + 500;
      const dia = ((i % 28) + 1).toString().padStart(2, '0');
      aux.push({
        id: `A${i}`,
        filaOrigen: i,
        origen: 'auxiliar',
        fechaRaw: `${dia}/11/2026`,
        valorRaw: `${valorBase}`,
        descripcionRaw: `Factura ${i}`,
      });

      // El extracto coincide en un 80% y el 20% difiere
      const valorExt = i % 5 === 0 ? valorBase + 1 : valorBase;
      ext.push({
        id: `E${i}`,
        filaOrigen: i,
        origen: 'extracto',
        fechaRaw: `${dia}/11/2026`,
        valorRaw: `${valorExt}`,
        descripcionRaw: `Movimiento bancario ${i}`,
      });
    }

    const inicio = performance.now();
    const resultado = ejecutarConciliacion(aux, ext, CONFIG_BASE);
    const duracionMs = performance.now() - inicio;

    expect(resultado.parejas.length).toBeGreaterThan(3500);
    expect(resultado.resumen.cuadreVerificado).toBe(true);
    expect(duracionMs).toBeLessThan(2000); // RNF-02
  });
});
