import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { extraerHojasDeBufferExcel } from './lectorArchivo';
import { leerMatriz } from '../motor/lector';
import { ejecutarConciliacion } from '../motor/conciliador';
import { ConfiguracionConciliacion } from '../motor/tipos';

describe('Lector de Archivos Excel (.xlsx)', () => {
  it('debe leer fechas Date, números con decimales, negativos y texto desde un libro .xlsx real', async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Extracto');
    sheet.addRow(['Fecha', 'Valor', 'Descripción']);
    sheet.addRow([new Date(Date.UTC(2026, 9, 1)), 2400000, 'DEBITO PAGO OMEGA SAS']);
    sheet.addRow([new Date(Date.UTC(2026, 9, 16)), 87654.32, 'TRANSF A RHO']);
    sheet.addRow([new Date(Date.UTC(2026, 9, 15)), -4100000, 'CONSIGNACIÓN OMICRON']);

    const buffer = await workbook.xlsx.writeBuffer();
    const hojas = await extraerHojasDeBufferExcel(new Uint8Array(buffer), 'es-CO');

    expect(hojas).toHaveLength(1);
    expect(hojas[0]?.nombre).toBe('Extracto');

    const partidas = leerMatriz(hojas[0]!.filas, 'extracto');
    expect(partidas).toHaveLength(3);
    expect(partidas[0]?.fechaRaw).toBe('01/10/2026');
    expect(partidas[0]?.valorRaw).toBe('2400000');
    expect(partidas[1]?.valorRaw).toBe('87654,32');
    expect(partidas[2]?.valorRaw).toBe('-4100000');

    // Verificar que concilia correctamente contra un auxiliar
    const aux = leerMatriz(
      [
        ['01/10/2026', '-2.400.000,00', 'PAGO OMEGA'],
        ['16/10/2026', '-87.654,32', 'PAGO RHO'],
        ['15/10/2026', '4.100.000,00', 'RECAUDO OMICRON'],
      ],
      'auxiliar'
    );

    const config: ConfiguracionConciliacion = {
      modoSigno: 'invertido',
      toleranciaDias: 5,
      palabrasClaveCargos: ['gmf', '4x1000'],
      formatoNumero: 'es-CO',
      formatoFecha: 'DD/MM/AAAA',
    };

    const resultado = ejecutarConciliacion(aux, partidas, config);
    expect(resultado.parejas).toHaveLength(3);
    expect(resultado.resumen.cuadreVerificado).toBe(true);
  });
});
