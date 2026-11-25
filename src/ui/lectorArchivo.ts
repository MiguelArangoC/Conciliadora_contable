import ExcelJS from 'exceljs';
import { FormatoNumero } from '../motor/tipos';
import { detectarDelimitador } from '../motor/lector';

export interface HojaLeida {
  readonly nombre: string;
  readonly filas: readonly (readonly string[])[];
}

export interface ResultadoLecturaArchivo {
  readonly nombreArchivo: string;
  readonly hojas: readonly HojaLeida[];
}

/**
 * Lee un archivo (.xlsx, .csv, .tsv, .txt) y lo convierte en hojas de matrices de texto
 * listas para ser procesadas por el motor contable.
 */
export async function leerArchivoContable(
  archivo: File,
  formatoNumero: FormatoNumero
): Promise<ResultadoLecturaArchivo> {
  const nombreLower = archivo.name.toLowerCase();

  if (nombreLower.endsWith('.xlsx')) {
    const buffer = await archivo.arrayBuffer();
    const hojas = await extraerHojasDeBufferExcel(buffer, formatoNumero);
    return { nombreArchivo: archivo.name, hojas };
  }

  if (
    nombreLower.endsWith('.csv') ||
    nombreLower.endsWith('.tsv') ||
    nombreLower.endsWith('.txt')
  ) {
    const texto = await archivo.text();
    const filas = convertirTextoAMatriz(texto);
    return {
      nombreArchivo: archivo.name,
      hojas: [{ nombre: 'Datos', filas }],
    };
  }

  throw new Error(
    `Formato de archivo no soportado ("${archivo.name}"). Use archivos .xlsx, .csv, .tsv o .txt.`
  );
}

/**
 * Extrae las hojas y filas de un ArrayBuffer de Excel (.xlsx).
 * Exportado por separado para facilitar pruebas unitarias sin depender de DOM File.
 */
export async function extraerHojasDeBufferExcel(
  buffer: ArrayBuffer | Uint8Array,
  formatoNumero: FormatoNumero
): Promise<HojaLeida[]> {
  const workbook = new ExcelJS.Workbook();
  // @ts-expect-error ExcelJS acepta ArrayBuffer y Uint8Array en navegador y Node
  await workbook.xlsx.load(buffer);

  const hojas: HojaLeida[] = [];

  for (const worksheet of workbook.worksheets) {
    const filas: string[][] = [];
    const maxColumnas = worksheet.columnCount;

    worksheet.eachRow({ includeEmpty: false }, (row) => {
      const celdas: string[] = [];
      for (let col = 1; col <= maxColumnas; col++) {
        const celda = row.getCell(col);
        celdas.push(convertirCeldaATexto(celda.value, formatoNumero));
      }
      if (celdas.some((c) => c.trim().length > 0)) {
        filas.push(celdas);
      }
    });

    if (filas.length > 0) {
      hojas.push({ nombre: worksheet.name, filas });
    }
  }

  if (hojas.length === 0) {
    throw new Error('El archivo Excel no contiene hojas con datos.');
  }

  return hojas;
}

function convertirTextoAMatriz(texto: string): string[][] {
  const delimitador = detectarDelimitador(texto);
  return texto
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .map((linea) => linea.split(delimitador));
}

function convertirCeldaATexto(
  valor: ExcelJS.CellValue,
  formatoNumero: FormatoNumero
): string {
  if (valor === null || valor === undefined) {
    return '';
  }

  if (valor instanceof Date) {
    return formatearFechaUTC(valor);
  }

  if (typeof valor === 'number') {
    return formatearNumeroExcel(valor, formatoNumero);
  }

  if (typeof valor === 'string') {
    return valor.trim();
  }

  if (typeof valor === 'boolean') {
    return valor ? 'TRUE' : 'FALSE';
  }

  if (typeof valor === 'object') {
    if ('result' in valor && valor.result !== undefined) {
      return convertirCeldaATexto(valor.result as ExcelJS.CellValue, formatoNumero);
    }
    if ('richText' in valor && Array.isArray(valor.richText)) {
      return valor.richText.map((parte) => parte.text).join('').trim();
    }
    if ('text' in valor && typeof valor.text === 'string') {
      return valor.text.trim();
    }
  }

  return String(valor).trim();
}

function formatearFechaUTC(fecha: Date): string {
  const dia = String(fecha.getUTCDate()).padStart(2, '0');
  const mes = String(fecha.getUTCMonth() + 1).padStart(2, '0');
  const anio = fecha.getUTCFullYear();
  return `${dia}/${mes}/${anio}`;
}

function formatearNumeroExcel(numero: number, formatoNumero: FormatoNumero): string {
  const texto = numero.toString();
  if (formatoNumero === 'en-US') {
    return texto;
  }
  // Para es-CO o auto, usar coma decimal para evitar que el normalizador es-CO trate el punto como separador de miles
  return texto.replace('.', ',');
}
