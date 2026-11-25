import ExcelJS from 'exceljs';
import {
  ParejaConciliada,
  PartidaInvalida,
  PartidaPendiente,
  ResultadoConciliacion,
  ResumenConciliacion,
} from '../motor/tipos';
import { formatearCentavosACOP } from './formato';

/**
 * Genera y descarga un archivo CSV compatible con Excel (con BOM UTF-8 y separador adecuado).
 */
export function exportarPendientesACSV(
  pendientes: readonly PartidaPendiente[],
  nombreArchivo = 'partidas_no_emparejadas.csv'
): void {
  const encabezados = [
    'Fila',
    'Origen',
    'Fecha',
    'Valor_COP',
    'Valor_Centavos',
    'Descripción',
    'Tipo_Sugerencia',
    'Detalle_Sugerencia',
  ];
  const filas = pendientes.map((p) => [
    formatearEtiquetaFila(p.partida.origen, p.partida.filaOrigen),
    p.partida.origen === 'auxiliar' ? 'Auxiliar Contable' : 'Extracto Bancario',
    p.partida.fechaTexto,
    formatearCentavosACOP(p.partida.valorComparacionCentavos),
    p.partida.valorComparacionCentavos.toString(),
    escaparCSV(p.partida.descripcion),
    escaparCSV(p.sugerencia.tipo),
    escaparCSV(p.sugerencia.descripcion),
  ]);

  const contenido =
    '\uFEFF' + [encabezados.join(';'), ...filas.map((f) => f.join(';'))].join('\r\n');
  descargarBlob(new Blob([contenido], { type: 'text/csv;charset=utf-8;' }), nombreArchivo);
}

/**
 * Genera y descarga un informe completo en Excel (.xlsx) con:
 * - Hoja 1: No Emparejados (pendientes filtrados con sugerencias)
 * - Hoja 2: Resumen de Cuadre (incluyendo % conciliado por lado)
 * - Hoja 3: Parejas Conciliadas (trazabilidad RNF-05: cruces y diferencia de días)
 * - Hoja 4: Filas Excluidas (aviso de carga RF-04)
 */
export async function exportarPendientesAXLSX(
  pendientes: readonly PartidaPendiente[],
  resultado?: ResultadoConciliacion,
  nombreArchivo = 'informe_conciliacion.xlsx'
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Conciliadora Contable';
  workbook.created = new Date();

  agregarHojaPendientes(workbook, pendientes);

  if (resultado) {
    agregarHojaResumen(workbook, resultado.resumen, resultado.partidasInvalidas.length);
    agregarHojaParejas(workbook, resultado.parejas);
    agregarHojaExcluidas(workbook, resultado.partidasInvalidas);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  descargarBlob(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    nombreArchivo
  );
}

function agregarHojaPendientes(
  workbook: ExcelJS.Workbook,
  pendientes: readonly PartidaPendiente[]
): void {
  const sheet = workbook.addWorksheet('No Emparejados');
  sheet.columns = [
    { header: 'Fila', key: 'fila', width: 10 },
    { header: 'Origen', key: 'origen', width: 20 },
    { header: 'Fecha', key: 'fecha', width: 14 },
    { header: 'Valor (COP)', key: 'valor', width: 18 },
    { header: 'Descripción', key: 'descripcion', width: 35 },
    { header: 'Tipo de Sugerencia', key: 'tipoSugerencia', width: 26 },
    { header: 'Detalle de Sugerencia', key: 'detalleSugerencia', width: 48 },
  ];

  for (const p of pendientes) {
    sheet.addRow({
      fila: formatearEtiquetaFila(p.partida.origen, p.partida.filaOrigen),
      origen: p.partida.origen === 'auxiliar' ? 'Auxiliar Contable' : 'Extracto Bancario',
      fecha: p.partida.fechaTexto,
      valor: p.partida.valorComparacionCentavos / 100,
      descripcion: p.partida.descripcion,
      tipoSugerencia: p.sugerencia.tipo,
      detalleSugerencia: p.sugerencia.descripcion,
    });
  }

  estilizarEncabezado(sheet);
}

function agregarHojaResumen(
  workbook: ExcelJS.Workbook,
  resumen: ResumenConciliacion,
  cantidadExcluidas: number
): void {
  const sheet = workbook.addWorksheet('Resumen de Cuadre');
  sheet.columns = [
    { header: 'Métrica', key: 'metrica', width: 34 },
    { header: 'Auxiliar Contable (Libro)', key: 'auxiliar', width: 26 },
    { header: 'Extracto Bancario', key: 'extracto', width: 26 },
  ];

  const pctAux =
    resumen.auxiliar.cantidadTotal > 0
      ? Math.round((resumen.auxiliar.cantidadConciliada / resumen.auxiliar.cantidadTotal) * 10000) /
        100
      : 0;
  const pctExt =
    resumen.extracto.cantidadTotal > 0
      ? Math.round((resumen.extracto.cantidadConciliada / resumen.extracto.cantidadTotal) * 10000) /
        100
      : 0;

  sheet.addRow({
    metrica: 'Cantidad Filas Válidas',
    auxiliar: resumen.auxiliar.cantidadTotal,
    extracto: resumen.extracto.cantidadTotal,
  });
  sheet.addRow({
    metrica: 'Cantidad Conciliadas',
    auxiliar: resumen.auxiliar.cantidadConciliada,
    extracto: resumen.extracto.cantidadConciliada,
  });
  sheet.addRow({
    metrica: 'Cantidad Pendientes',
    auxiliar: resumen.auxiliar.cantidadPendiente,
    extracto: resumen.extracto.cantidadPendiente,
  });
  sheet.addRow({
    metrica: '% Conciliado (por cantidad)',
    auxiliar: `${pctAux.toFixed(2)} %`,
    extracto: `${pctExt.toFixed(2)} %`,
  });
  sheet.addRow({
    metrica: 'Total Valor (COP)',
    auxiliar: resumen.auxiliar.totalValorCentavos / 100,
    extracto: resumen.extracto.totalValorCentavos / 100,
  });
  sheet.addRow({
    metrica: 'Total Conciliado (COP)',
    auxiliar: resumen.auxiliar.totalConciliadoCentavos / 100,
    extracto: resumen.extracto.totalConciliadoCentavos / 100,
  });
  sheet.addRow({
    metrica: 'Total Pendiente (COP)',
    auxiliar: resumen.auxiliar.totalPendienteCentavos / 100,
    extracto: resumen.extracto.totalPendienteCentavos / 100,
  });
  sheet.addRow({
    metrica: 'Diferencia Neta (Libro - Extracto)',
    auxiliar: resumen.diferenciaNetaCentavos / 100,
    extracto: '',
  });
  sheet.addRow({
    metrica: 'Cuadre Contable Verificado',
    auxiliar: resumen.cuadreVerificado ? 'SÍ (CUADRADO)' : 'NO (DESCUADRADO)',
    extracto: '',
  });
  sheet.addRow({
    metrica: 'Filas Excluidas (Aviso de carga)',
    auxiliar: cantidadExcluidas,
    extracto: '',
  });

  estilizarEncabezado(sheet);
}

function agregarHojaParejas(
  workbook: ExcelJS.Workbook,
  parejas: readonly ParejaConciliada[]
): void {
  const sheet = workbook.addWorksheet('Parejas Conciliadas');
  sheet.columns = [
    { header: 'Fila Libro', key: 'filaLibro', width: 12 },
    { header: 'Fecha Libro', key: 'fechaLibro', width: 14 },
    { header: 'Descripción Libro', key: 'descLibro', width: 32 },
    { header: 'Fila Extracto', key: 'filaExtracto', width: 14 },
    { header: 'Fecha Extracto', key: 'fechaExtracto', width: 14 },
    { header: 'Descripción Extracto', key: 'descExtracto', width: 32 },
    { header: 'Valor (COP)', key: 'valor', width: 18 },
    { header: 'Dif. Días', key: 'diferenciaDias', width: 12 },
  ];

  for (const pareja of parejas) {
    sheet.addRow({
      filaLibro: formatearEtiquetaFila('auxiliar', pareja.partidaAuxiliar.filaOrigen),
      fechaLibro: pareja.partidaAuxiliar.fechaTexto,
      descLibro: pareja.partidaAuxiliar.descripcion,
      filaExtracto: formatearEtiquetaFila('extracto', pareja.partidaExtracto.filaOrigen),
      fechaExtracto: pareja.partidaExtracto.fechaTexto,
      descExtracto: pareja.partidaExtracto.descripcion,
      valor: pareja.valorCentavos / 100,
      diferenciaDias: pareja.diferenciaDias,
    });
  }

  estilizarEncabezado(sheet);
}

function agregarHojaExcluidas(
  workbook: ExcelJS.Workbook,
  invalidas: readonly PartidaInvalida[]
): void {
  const sheet = workbook.addWorksheet('Filas Excluidas');
  sheet.columns = [
    { header: 'Fila', key: 'fila', width: 10 },
    { header: 'Origen', key: 'origen', width: 20 },
    { header: 'Fecha Original', key: 'fechaRaw', width: 16 },
    { header: 'Valor Original', key: 'valorRaw', width: 18 },
    { header: 'Descripción', key: 'descripcionRaw', width: 32 },
    { header: 'Motivo de Exclusión', key: 'motivo', width: 42 },
  ];

  for (const inv of invalidas) {
    sheet.addRow({
      fila: formatearEtiquetaFila(inv.origen, inv.filaOrigen),
      origen: inv.origen === 'auxiliar' ? 'Auxiliar Contable' : 'Extracto Bancario',
      fechaRaw: inv.fechaRaw,
      valorRaw: inv.valorRaw,
      descripcionRaw: inv.descripcionRaw,
      motivo: inv.motivoInvalidez,
    });
  }

  estilizarEncabezado(sheet);
}

function estilizarEncabezado(sheet: ExcelJS.Worksheet): void {
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE2E8F0' },
  };
}

function formatearEtiquetaFila(origen: 'auxiliar' | 'extracto', filaOrigen: number): string {
  return `${origen === 'auxiliar' ? 'L' : 'E'}${String(filaOrigen).padStart(2, '0')}`;
}

function escaparCSV(valor: string): string {
  if (!valor) return '""';
  const escapado = valor.replace(/"/g, '""');
  return `"${escapado}"`;
}

function descargarBlob(blob: Blob, nombreArchivo: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
