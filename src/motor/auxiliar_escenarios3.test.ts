import { describe, it, expect } from 'vitest';
import { ejecutarConciliacion, leerTextoPegado } from './index';
import { CONFIGURACION_PREDETERMINADA as cfg } from '../estado/store';

const mk = (o: 'auxiliar' | 'extracto', n: number, dia: (i: number) => number, valor = '-1.500,00') =>
  Array.from({ length: n }, (_, i) => ({
    id: `${o}-${i}`, filaOrigen: i + 1, origen: o,
    fechaRaw: `${String(dia(i)).padStart(2, '0')}/11/2026`, valorRaw: valor, descripcionRaw: 'COMISION ACH',
  }));
const medir = (a: any[], e: any[]) => { const t = performance.now(); const r = ejecutarConciliacion(a, e, cfg); return { ms: Math.round(performance.now() - t), p: r.parejas.length }; };

describe('P1 - Rendimiento repetido (variación de la máquina)', () => {
  it('5.000 mismo valor, 28 días, 5 corridas', () => {
    const ms: number[] = [];
    for (let k = 0; k < 5; k++) ms.push(medir(mk('auxiliar', 5000, i => 1 + ((i * 7) % 28)), mk('extracto', 5000, i => 1 + ((i * 7 + 1) % 28))).ms);
    expect(Math.max(...ms)).toBeLessThan(2000);
  }, 120000);
});

describe('P2 - Variantes más duras', () => {
  it('5.000 mismo valor, MISMA fecha (25M pares candidatos)', () => {
    const r = medir(mk('auxiliar', 5000, () => 10), mk('extracto', 5000, () => 10));
    expect(r.p).toBe(5000);
    expect(r.ms).toBeLessThan(2000);
  }, 120000);
  it('5.000 mismo valor, sin ninguna pareja posible (fechas lejanas)', () => {
    const r = medir(mk('auxiliar', 5000, () => 1), mk('extracto', 5000, () => 28));
    expect(r.p).toBe(0);
    expect(r.ms).toBeLessThan(2000);
  }, 120000);
  it('5.000 aux vs 2.500 extracto, mismo valor (muchos sin pareja -> fase 2 trabaja)', () => {
    const r = medir(mk('auxiliar', 5000, i => 1 + ((i * 7) % 28)), mk('extracto', 2500, i => 1 + ((i * 7 + 1) % 28)));
    expect(r.p).toBe(2500);
    expect(r.ms).toBeLessThan(2000);
  }, 120000);
  it('realista: 5.000 filas, ~200 valores distintos', () => {
    const f = (o: 'auxiliar' | 'extracto', off: number) => Array.from({ length: 5000 }, (_, i) => ({
      id: `${o}-${i}`, filaOrigen: i + 1, origen: o, fechaRaw: `${String(1 + ((i + off) % 28)).padStart(2, '0')}/11/2026`,
      valorRaw: `-${1000 + (i % 200) * 10},00`, descripcionRaw: 'mov',
    }));
    const r = medir(f('auxiliar', 0), f('extracto', 1));
    console.log('P2d realista', r);
    expect(r.ms).toBeLessThan(2000);
  });
});

describe('H - Encabezados con el regex nuevo (prefijo valor|monto|importe)', () => {
  const casos: [string, string[], string][] = [
    ['Valor Movimiento tras Saldo', ['Fecha', 'Saldo disponible', 'Valor Movimiento', 'Descripción'], 'valor'],
    ['Importe COP', ['Fecha', 'Descripción', 'Importe COP', 'Saldo'], 'valor'],
    ['Valor Saldo (columna de saldo con la palabra valor)', ['Fecha', 'Descripción', 'Valor Saldo', 'Valor'], 'segunda'],
    ['Monto Total + Monto', ['Fecha', 'Descripción', 'Monto Total acumulado', 'Monto'], 'segunda'],
    ['Valor Débito / Valor Crédito', ['Fecha', 'Descripción', 'Valor Débito', 'Valor Crédito'], 'debcred'],
  ];
  for (const [nombre, h, esperado] of casos) {
    it(nombre, () => {
      const fila = ['03/11/2026', '', '', ''];
      const cols = h.map((x, i) => (i === 0 ? '03/11/2026' : x.startsWith('Desc') ? 'TRANSF' : /sald|total|acumul/i.test(x) ? '48.750.000,00' : /d.bito/i.test(x) ? '1.250.000,00' : /cr.dito/i.test(x) ? '' : '-1.250.000,00'));
      void fila;
      const t = h.join('\t') + '\n' + cols.join('\t');
      const f = leerTextoPegado(t, 'extracto')[0];
      console.log('H', nombre, '->', f?.valorRaw);
      if (esperado === 'debcred') expect(f?.valorRaw).toBe('-1.250.000,00');
      else expect(f?.valorRaw).toBe('-1.250.000,00');
    });
  }
});
