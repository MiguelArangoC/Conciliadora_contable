// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import ExcelJS from 'exceljs';
import { DialogoPegar } from './Conciliacion/DialogoPegar';
import { DialogoCargarArchivo } from './Conciliacion/DialogoCargarArchivo';
import { leerTextoPegado, leerMatriz, MapeoColumnas } from '../motor';

afterEach(cleanup);

const EXTRACTO_SALDO = 'Fecha\tDescripción\tValor\tSaldo\n03/11/2026\tTRANSF ALPHA\t-1.250.000,00\t48.750.000,00\n04/11/2026\tTRANSF BETA\t-3.480.500,00\t45.269.500,00';
const EXTRACTO_DC = 'Fecha\tDescripción\tDébito\tCrédito\tSaldo\n03/11/2026\tTRANSF ALPHA\t1.250.000,00\t0,00\t10\n04/11/2026\tCONSIGNACION\t0,00\t2.000.000,00\t20';
const SIN_ENCABEZADO = '03/11/2026\t-1.250.000,00\tTRANSF ALPHA\n04/11/2026\t-3.480.500,00\tTRANSF BETA';

function abrirPegar(texto: string) {
  const onGuardar = vi.fn(); const onCerrar = vi.fn();
  render(<DialogoPegar origen="extracto" onCerrar={onCerrar} onGuardar={onGuardar} />);
  fireEvent.change(document.querySelector('textarea')!, { target: { value: texto } });
  return { onGuardar };
}
const valoresGuardados = (texto: string, mapeo?: MapeoColumnas) => leerTextoPegado(texto, 'extracto', mapeo).map(f => f.valorRaw);
const columnasElegidas = () => document.body.textContent!.match(/Columnas elegidas:[^\n]*?descripción \d+/)?.[0] ?? '(no se muestra)';
const clickGuardar = () => fireEvent.click(screen.getByRole('button', { name: /^Cargar \d+ partidas/ }));
const selectDe = (etiqueta: string) => (screen.getByText(etiqueta).closest('label')!.querySelector('select')) as HTMLSelectElement;

describe('Diálogo PEGAR', () => {
  it('sin tocar nada: extracto con Saldo -> usa Valor (col 3), no Saldo', () => {
    const { onGuardar } = abrirPegar(EXTRACTO_SALDO);
    console.log('D1', columnasElegidas());
    clickGuardar();
    const [texto, mapeo] = onGuardar.mock.calls[0]!;
    expect(valoresGuardados(texto, mapeo)).toEqual(['-1.250.000,00', '-3.480.500,00']);
  });

  it('abrir "Ajustar columnas manualmente" conserva lo detectado', () => {
    const { onGuardar } = abrirPegar(EXTRACTO_SALDO);
    fireEvent.click(screen.getByText('Ajustar columnas manualmente'));
    console.log('D2 selectores: fecha', selectDe('Col. Fecha:').value, 'valor', selectDe('Col. Valor:').value, 'desc', selectDe('Col. Descripción:').value, '| tiene título', (screen.getByLabelText(/Tiene título/) as HTMLInputElement).checked);
    clickGuardar();
    const [texto, mapeo] = onGuardar.mock.calls[0]!;
    expect(valoresGuardados(texto, mapeo)).toEqual(['-1.250.000,00', '-3.480.500,00']);
  });

  it('SIN encabezado: abrir el mapeo manual no debe perder la primera fila ni activar "tiene título"', () => {
    const { onGuardar } = abrirPegar(SIN_ENCABEZADO);
    fireEvent.click(screen.getByText('Ajustar columnas manualmente'));
    expect((screen.getByLabelText(/Tiene título/) as HTMLInputElement).checked).toBe(false);
    clickGuardar();
    const [texto, mapeo] = onGuardar.mock.calls[0]!;
    expect(leerTextoPegado(texto, 'extracto', mapeo)).toHaveLength(2);
  });

  it('cambiar "Col. Valor" a mano se respeta (usa Saldo si el usuario lo pide)', () => {
    const { onGuardar } = abrirPegar(EXTRACTO_SALDO);
    fireEvent.click(screen.getByText('Ajustar columnas manualmente'));
    fireEvent.change(selectDe('Col. Valor:'), { target: { value: '3' } });
    clickGuardar();
    const [texto, mapeo] = onGuardar.mock.calls[0]!;
    expect(valoresGuardados(texto, mapeo)).toEqual(['48.750.000,00', '45.269.500,00']);
  });

  it('Débito/Crédito detectado automáticamente, con 0,00 en la celda sin movimiento', () => {
    const { onGuardar } = abrirPegar(EXTRACTO_DC);
    console.log('D5', columnasElegidas());
    clickGuardar();
    const [texto, mapeo] = onGuardar.mock.calls[0]!;
    expect(valoresGuardados(texto, mapeo)).toEqual(['-1.250.000,00', '2.000.000,00']);
  });

  it('Débito/Crédito: abrir manual y cambiar Col. Valor desactiva Débito/Crédito', () => {
    const { onGuardar } = abrirPegar(EXTRACTO_DC);
    fireEvent.click(screen.getByText('Ajustar columnas manualmente'));
    console.log('D6 selector Col. Valor muestra índice', selectDe('Col. Valor:').value, '(4 = Saldo) mientras se usa Débito/Crédito');
    fireEvent.change(selectDe('Col. Valor:'), { target: { value: '2' } });
    console.log('D6 tras cambiar valor a col 3 ->', columnasElegidas());
    clickGuardar();
    const [texto, mapeo] = onGuardar.mock.calls[0]!;
    expect(valoresGuardados(texto, mapeo)).toEqual(['1.250.000,00', '0,00']);
  });

  it('Débito/Crédito: cambiar solo la columna de DESCRIPCIÓN no debe romper Débito/Crédito', () => {
    const { onGuardar } = abrirPegar(EXTRACTO_DC);
    fireEvent.click(screen.getByText('Ajustar columnas manualmente'));
    fireEvent.change(selectDe('Col. Descripción:'), { target: { value: '1' } });
    clickGuardar();
    const [texto, mapeo] = onGuardar.mock.calls[0]!;
    expect(valoresGuardados(texto, mapeo)).toEqual(['-1.250.000,00', '2.000.000,00']);
  });

  it('cerrar y reabrir el mapeo manual vuelve a partir de lo detectado (no arrastra ediciones viejas)', () => {
    abrirPegar(EXTRACTO_DC);
    fireEvent.click(screen.getByText('Ajustar columnas manualmente'));
    fireEvent.change(selectDe('Col. Valor:'), { target: { value: '2' } });
    fireEvent.click(screen.getByText('Ocultar mapeo de columnas'));
    fireEvent.click(screen.getByText('Ajustar columnas manualmente'));
    console.log('D8 reabierto ->', columnasElegidas());
    expect(columnasElegidas()).toMatch(/débito 3, crédito 4/);
  });

  it('etiqueta del botón vs filas realmente cargadas (hay encabezado)', () => {
    const { onGuardar } = abrirPegar(EXTRACTO_SALDO);
    expect(screen.getByRole('button', { name: /^Cargar \d+ partidas/ }).textContent).toContain(
      'Cargar 2 partidas'
    );
    clickGuardar();
    const [texto, mapeo] = onGuardar.mock.calls[0]!;
    expect(leerTextoPegado(texto, 'extracto', mapeo)).toHaveLength(2);
  });

  it('cambiar el texto pegado con el panel manual abierto: se cierra y se re-detecta (no usa mapeo viejo)', () => {
    const { onGuardar } = abrirPegar(EXTRACTO_SALDO);
    fireEvent.click(screen.getByText('Ajustar columnas manualmente'));
    fireEvent.change(document.querySelector('textarea')!, { target: { value: SIN_ENCABEZADO } });
    expect(screen.queryByLabelText(/Tiene título/)).toBeNull();
    clickGuardar();
    const [texto, mapeo] = onGuardar.mock.calls[0]!;
    expect(leerTextoPegado(texto, 'extracto', mapeo)).toHaveLength(2);
  });
});

async function xlsxFile(hojas: { nombre: string; filas: any[][] }[]) {
  const wb = new ExcelJS.Workbook();
  for (const h of hojas) { const ws = wb.addWorksheet(h.nombre); h.filas.forEach(f => ws.addRow(f)); }
  const buf = await wb.xlsx.writeBuffer();
  return new File([buf as ArrayBuffer], 'extracto.xlsx');
}
const d = (dia: number) => new Date(Date.UTC(2026, 10, dia));

describe('Diálogo CARGAR ARCHIVO', () => {
  it('xlsx con Saldo y dos hojas de distinto formato: el mapeo manual de la 2.ª hoja debe ser el de la 2.ª hoja', async () => {
    const onCargar = vi.fn();
    render(<DialogoCargarArchivo origen="extracto" formatoNumero="es-CO" onCerrar={() => {}} onCargar={onCargar} />);
    const archivo = await xlsxFile([
      { nombre: 'Octubre', filas: [['Fecha', 'Descripción', 'Valor', 'Saldo'], [d(3), 'A', -1250000, 48750000]] },
      { nombre: 'Noviembre', filas: [['Fecha', 'Descripción', 'Débito', 'Crédito'], [d(3), 'B', 1250000, 0], [d(4), 'C', 0, 2000000]] },
    ]);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [archivo] } });
    await waitFor(() => screen.getByText(/filas detectadas/));
    fireEvent.change(screen.getByText('Hoja:').closest('label')!.querySelector('select')!, { target: { value: '1' } });
    console.log('F1 hoja 2 (auto)', columnasElegidas());
    fireEvent.click(screen.getByText('Ajustar columnas manualmente'));
    console.log('F1 hoja 2 (manual abierto)', columnasElegidas());
    expect(columnasElegidas()).toMatch(/débito 3, crédito 4/);
  });

  it('xlsx simple: cargar sin tocar nada concilia con Valor, no Saldo', async () => {
    const onCargar = vi.fn();
    render(<DialogoCargarArchivo origen="extracto" formatoNumero="es-CO" onCerrar={() => {}} onCargar={onCargar} />);
    const archivo = await xlsxFile([{ nombre: 'H', filas: [['Fecha', 'Descripción', 'Valor', 'Saldo'], [d(3), 'A', -1250000, 48750000]] }]);
    fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [archivo] } });
    await waitFor(() => screen.getByText(/filas detectadas/));
    fireEvent.click(screen.getByRole('button', { name: /^Cargar \d+ filas/ }));
    const [filas, mapeo] = onCargar.mock.calls[0]!;
    expect(leerMatriz(filas, 'extracto', mapeo).map(f => f.valorRaw)).toEqual(['-1250000']);
  });
});
