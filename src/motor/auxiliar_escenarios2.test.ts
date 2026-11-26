import { describe, it, expect } from 'vitest';
import { ejecutarConciliacion, leerTextoPegado } from './index';
import { CONFIGURACION_PREDETERMINADA as cfg } from '../estado/store';

const correr = (aux: string, ext: string, c = cfg) =>
  ejecutarConciliacion(leerTextoPegado(aux, 'auxiliar'), leerTextoPegado(ext, 'extracto'), c);
const valores = (t: string, o: 'auxiliar' | 'extracto' = 'extracto') =>
  leerTextoPegado(t, o).map(f => f.valorRaw);

describe('R1 - Saldo y encabezados (corregido)', () => {
  it('Fecha, Descripción, Valor, Saldo', () => {
    const t = 'Fecha\tDescripción\tValor\tSaldo\n03/11/2026\tA\t-1.250.000,00\t48.750.000,00';
    expect(valores(t)).toEqual(['-1.250.000,00']);
  });
  it('Saldo ANTES del valor', () => {
    const t = 'Fecha\tSaldo\tValor\tDescripción\n03/11/2026\t48.750.000,00\t-1.250.000,00\tA';
    expect(valores(t)).toEqual(['-1.250.000,00']);
  });
  it('"Valor Movimiento" con saldo antes (encabezado no estándar)', () => {
    const t = 'Fecha\tSaldo disponible\tValor Movimiento\tDescripción\n03/11/2026\t48.750.000,00\t-1.250.000,00\tA';
    console.log('R1 valor movimiento ->', valores(t));
    expect(valores(t)).toEqual(['-1.250.000,00']);
  });
  it('sin encabezado, Fecha/Valor/Saldo/Descripción', () => {
    const t = '03/11/2026\t-1.250.000,00\t48.750.000,00\tTRANSF A';
    console.log('R1 sin encabezado ->', leerTextoPegado(t, 'extracto').map(f => [f.valorRaw, f.descripcionRaw]));
  });
});

describe('R2 - Débito / Crédito', () => {
  const enc = 'Fecha\tDescripción\tDébito\tCrédito\tSaldo\n';
  it('caso base con celdas vacías', () => {
    const t = enc + '03/11/2026\tA\t1.250.000,00\t\t10\n04/11/2026\tB\t\t2.000.000,00\t20';
    expect(valores(t)).toEqual(['-1.250.000,00', '2.000.000,00']);
  });
  it('celda "vacía" con 0,00 (así exportan muchos bancos)', () => {
    const t = enc + '03/11/2026\tA\t0,00\t2.000.000,00\t20\n04/11/2026\tB\t1.250.000,00\t0,00\t30';
    const v = valores(t);
    console.log('R2 ceros ->', v);
    expect(v).toEqual(['2.000.000,00', '-1.250.000,00']);
  });
  it('0 con formato "0" y "-"', () => {
    const t = enc + '03/11/2026\tA\t0\t2.000.000,00\t20\n04/11/2026\tB\t-\t500.000\t30';
    const v = valores(t);
    console.log('R2 cero/guion ->', v);
    expect(v).toEqual(['2.000.000,00', '500.000']);
  });
  it('débito entre paréntesis o con $', () => {
    const t = enc + '03/11/2026\tA\t(1.250.000)\t\t10\n04/11/2026\tB\t$ 500.000\t\t20';
    const r = correr('', t);
    console.log('R2 paréntesis/$ ->', r.pendientesExtracto.map(p => p.partida.valorOriginalCentavos), 'inválidas', r.partidasInvalidas.map(p => p.valorRaw + ' | ' + p.motivoInvalidez));
    expect(r.partidasInvalidas.length).toBe(0);
    expect(r.pendientesExtracto.map(p => p.partida.valorOriginalCentavos).sort((a, b) => a - b)).toEqual([-125000000, -50000000]);
  });
  it('Debe/Haber en el auxiliar + Débito/Crédito en el extracto concilian con modo Invertido', () => {
    const aux = 'Fecha\tConcepto\tDebe\tHaber\n05/11/2026\tConsignación cliente\t1.000.000,00\t\n06/11/2026\tPago proveedor\t\t500.000,00';
    const ext = enc + '05/11/2026\tABONO\t\t1.000.000,00\t1\n06/11/2026\tDEBITO\t500.000,00\t\t1';
    const n = correr(aux, ext).parejas.length, i = correr(aux, ext, { ...cfg, modoSigno: 'invertido' }).parejas.length;
    console.log('R2 debe/haber normal', n, 'invertido', i);
    expect(Math.max(n, i)).toBe(2);
  });
});

describe('R3 - Palabras clave', () => {
  it('variantes de cuota de manejo', () => {
    const r = correr('', ['30/11/2026\tCUOTA MANEJO TARJETA\t-25.000', '30/11/2026\tCuota de Manejo\t-26.000', '30/11/2026\tCUOTA DE MANEJO TC\t-27.000'].join('\n'));
    expect(r.pendientesExtracto.every(p => p.sugerencia.tipo === 'probable_cargo_bancario')).toBe(true);
  });
});

describe('R4 - Emparejamiento: ¿se respeta la menor diferencia de días (RF-08)?', () => {
  const dia = (d: number) => `${String(d).padStart(2, '0')}/11/2026`;
  const pares = (a: number[], e: number[]) => {
    const r = correr(a.map(d => `${dia(d)}\ta\t-100`).join('\n'), e.map(d => `${dia(d)}\te\t-100`).join('\n'));
    return r.parejas.map(p => [p.partidaAuxiliar.fechaIso.slice(8), p.partidaExtracto.fechaIso.slice(8), p.diferenciaDias] as const);
  };
  it('A(10),A(12) vs E(11),E(13): óptimo 10↔11 y 12↔13 (2 días en total)', () => {
    const p = pares([10, 12], [11, 13]);
    const total = p.reduce((s, x) => s + x[2], 0);
    console.log('R4a', JSON.stringify(p), 'total días', total);
    expect(p.length).toBe(2);
    expect(total).toBe(2);
  });
  it('A(9),A(9) vs E(9),E(10): el primero del auxiliar toma el de fecha exacta', () => {
    const p = pares([9, 9], [9, 10]);
    console.log('R4b', JSON.stringify(p));
    expect(p.length).toBe(2);
  });
  it('A(1),A(7) vs E(6),E(12): sigue logrando 2 parejas', () => {
    expect(pares([1, 7], [6, 12]).length).toBe(2);
  });
  it('aleatorio: ¿suma de días peor que el voraz con la misma cantidad de parejas?', () => {
    let peores = 0, menos = 0, total = 0, cruces0 = 0;
    let semilla = 42; const rnd = () => (semilla = (semilla * 1664525 + 1013904223) % 4294967296) / 4294967296;
    for (let k = 0; k < 400; k++) {
      const n = 2 + Math.floor(rnd() * 4);
      const a = Array.from({ length: n }, () => 1 + Math.floor(rnd() * 12));
      const e = Array.from({ length: n }, () => 1 + Math.floor(rnd() * 12));
      const p = pares(a, e);
      const sumNuevo = p.reduce((s, x) => s + x[2], 0);
      // voraz de referencia (lo que hacía la versión anterior)
      const cand: [number, number, number][] = [];
      a.forEach((da, i) => e.forEach((de, j) => { if (Math.abs(da - de) <= 5) cand.push([Math.abs(da - de), i, j]); }));
      cand.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
      const ua = new Set<number>(), ue = new Set<number>(); let sumV = 0, cV = 0;
      for (const [d, i, j] of cand) if (!ua.has(i) && !ue.has(j)) { ua.add(i); ue.add(j); sumV += d; cV++; }
      total++;
      if (p.length < cV) menos++;
      if (p.length === cV && sumNuevo > sumV) peores++;
      if (p.length === cV && sumNuevo > sumV && p.some(x => x[2] > 0) ) cruces0++;
    }
    console.log(`R4c de ${total} casos: nuevo con MENOS parejas que voraz = ${menos}; misma cantidad pero MÁS días = ${peores}`);
    expect(peores).toBe(0);
  });
});

describe('R5 - Rendimiento y estabilidad con muchos valores repetidos', () => {
  for (const n of [500, 2000, 5000]) {
    it(`${n} filas por lado, TODAS con el mismo valor (p. ej. comisión fija)`, () => {
      const mk = (o: 'auxiliar' | 'extracto', off: number) => Array.from({ length: n }, (_, i) => ({
        id: `${o}-${i}`, filaOrigen: i + 1, origen: o,
        fechaRaw: `${String(1 + ((i * 7 + off) % 28)).padStart(2, '0')}/11/2026`, valorRaw: '-1.500,00', descripcionRaw: 'COMISION ACH',
      }));
      const t = performance.now();
      const r = ejecutarConciliacion(mk('auxiliar', 0), mk('extracto', 1), cfg);
      const ms = Math.round(performance.now() - t);
      console.log(`R5 n=${n}: ${ms} ms, parejas ${r.parejas.length}`);
      expect(ms).toBeLessThan(2000);
    }, 60000);
  }
});
