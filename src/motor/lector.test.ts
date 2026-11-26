import { describe, it, expect } from 'vitest';
import { leerTextoPegado, detectarDelimitador } from './lector';

describe('Lector de Datos Pegados (RF-02)', () => {
  it('debe detectar delimitador por tabulaciones (Excel)', () => {
    const texto = "25/11/2026\t500000\tPago factura\n26/11/2026\t150000\tAbono";
    expect(detectarDelimitador(texto)).toBe('\t');
  });

  it('debe parsear filas tabuladas con auto-detección de columnas', () => {
    const texto = "Fecha\tValor\tDescripción\n25/11/2026\t500.000\tPago nómina\n26/11/2026\t-120.000\tRetención";
    const partidas = leerTextoPegado(texto, 'auxiliar');

    expect(partidas).toHaveLength(2);
    expect(partidas[0]?.fechaRaw).toBe('25/11/2026');
    expect(partidas[0]?.valorRaw).toBe('500.000');
    expect(partidas[0]?.descripcionRaw).toBe('Pago nómina');
    expect(partidas[0]?.origen).toBe('auxiliar');

    expect(partidas[1]?.fechaRaw).toBe('26/11/2026');
    expect(partidas[1]?.valorRaw).toBe('-120.000');
  });

  it('debe respetar el mapeo manual de columnas', () => {
    // Columnas: Descripción, Fecha, Valor
    const texto = "Pago cliente\t20/11/2026\t450000\nCompra insumos\t21/11/2026\t300000";
    const partidas = leerTextoPegado(texto, 'extracto', {
      indiceColumnaFecha: 1,
      indiceColumnaValor: 2,
      indiceColumnaDescripcion: 0,
      tieneEncabezado: false,
    });

    expect(partidas).toHaveLength(2);
    expect(partidas[0]?.descripcionRaw).toBe('Pago cliente');
    expect(partidas[0]?.fechaRaw).toBe('20/11/2026');
    expect(partidas[0]?.valorRaw).toBe('450000');
    expect(partidas[0]?.origen).toBe('extracto');
  });

  it('debe ignorar líneas vacías y no lanzar excepción ante texto corrupto', () => {
    const texto = "\n\n   \n25/11/2026\t1000\tOk\n\n";
    const partidas = leerTextoPegado(texto, 'auxiliar');
    expect(partidas).toHaveLength(1);
  });

  it('no debe confundir una primera fila de datos con un encabezado aunque contenga palabras como DEBITO o CREDITO', () => {
    const texto = "01/10/2026\t2.400.000,00\tDEBITO PAGO OMEGA SAS\n01/10/2026\t9.600,00\tGMF 4X1000";
    const partidas = leerTextoPegado(texto, 'extracto');
    expect(partidas).toHaveLength(2);
    expect(partidas[0]?.fechaRaw).toBe('01/10/2026');
    expect(partidas[0]?.valorRaw).toBe('2.400.000,00');
    expect(partidas[0]?.descripcionRaw).toBe('DEBITO PAGO OMEGA SAS');
  });

  it('debe respetar comillas en CSV para valores es-CO con coma decimal', () => {
    const texto = 'Fecha,Valor,Descripción\n25/11/2026,"1.234,56",Pago factura';
    const partidas = leerTextoPegado(texto, 'auxiliar');
    expect(partidas).toHaveLength(1);
    expect(partidas[0]?.valorRaw).toBe('1.234,56');
    expect(partidas[0]?.descripcionRaw).toBe('Pago factura');
  });
});
