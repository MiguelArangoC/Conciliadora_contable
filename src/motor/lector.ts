import { OrigenPartida, PartidaRaw } from './tipos';

export interface MapeoColumnas {
  readonly indiceColumnaFecha: number;
  readonly indiceColumnaValor: number;
  readonly indiceColumnaDescripcion: number;
  readonly indiceColumnaDebito?: number;
  readonly indiceColumnaCredito?: number;
  readonly tieneEncabezado?: boolean;
}

const PALABRAS_CLAVE_ENCABEZADO = [
  'fecha',
  'date',
  'dia',
  'valor',
  'monto',
  'importe',
  'debito',
  'credito',
  'saldo',
  'descripcion',
  'concepto',
  'detalle',
  'referencia',
];

/**
 * Lee texto pegado (TSV, CSV, etc.) y genera partidas crudas (RF-02).
 */
export function leerTextoPegado(
  texto: string,
  origen: OrigenPartida,
  mapeoManual?: MapeoColumnas
): PartidaRaw[] {
  if (!texto || typeof texto !== 'string') {
    return [];
  }

  return leerMatriz(textoAFilasMatriz(texto), origen, mapeoManual);
}

/**
 * Convierte texto TSV/CSV/pipe en una matriz de celdas, respetando comillas en CSV.
 */
export function textoAFilasMatriz(texto: string): string[][] {
  if (!texto || typeof texto !== 'string') {
    return [];
  }

  const lineas = texto
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lineas.length === 0) {
    return [];
  }

  const delimitador = detectarDelimitador(texto);
  return lineas.map((linea) => dividirLinea(linea, delimitador));
}

export function contarFilasDeDatos(
  totalFilas: number,
  tieneEncabezado: boolean | undefined
): number {
  return Math.max(0, totalFilas - (tieneEncabezado ? 1 : 0));
}

/**
 * Convierte una matriz de celdas (desde Excel, CSV o texto) en partidas crudas.
 */
export function leerMatriz(
  filasMatriz: readonly (readonly string[])[],
  origen: OrigenPartida,
  mapeoManual?: MapeoColumnas
): PartidaRaw[] {
  const filasLimpias = filasMatriz.filter(
    (fila) => fila.length > 0 && !fila.every((c) => c.trim().length === 0)
  );

  if (filasLimpias.length === 0) {
    return [];
  }

  const primeraFila = filasLimpias[0] ?? [];
  const tieneEncabezado =
    mapeoManual?.tieneEncabezado ?? detectarSiEsEncabezado(primeraFila);

  const filasDatos = tieneEncabezado ? filasLimpias.slice(1) : filasLimpias;
  const mapeoEfectivo = mapeoManual ?? inferirMapeoColumnas(filasLimpias, tieneEncabezado);

  const partidas: PartidaRaw[] = [];
  const compensacionFila = tieneEncabezado ? 2 : 1;

  for (let i = 0; i < filasDatos.length; i++) {
    const fila = filasDatos[i];
    if (!fila) continue;

    const fechaRaw = fila[mapeoEfectivo.indiceColumnaFecha]?.trim() ?? '';
    const valorRaw = calcularValorRaw(fila, mapeoEfectivo);
    const descripcionRaw = fila[mapeoEfectivo.indiceColumnaDescripcion]?.trim() ?? '';

    partidas.push({
      id: `${origen}-${i + 1}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 5)}`,
      filaOrigen: i + compensacionFila,
      origen,
      fechaRaw,
      valorRaw,
      descripcionRaw,
    });
  }

  return partidas;
}

export function detectarDelimitador(texto: string): string {
  const conteoTab = (texto.match(/\t/g) || []).length;
  const conteoPuntoYComa = (texto.match(/;/g) || []).length;
  const conteoComa = (texto.match(/,/g) || []).length;
  const conteoPipe = (texto.match(/\|/g) || []).length;

  if (conteoTab >= conteoPuntoYComa && conteoTab >= conteoComa && conteoTab > 0) {
    return '\t';
  }
  if (conteoPuntoYComa >= conteoComa && conteoPuntoYComa > 0) {
    return ';';
  }
  if (conteoPipe > conteoComa && conteoPipe > 0) {
    return '|';
  }
  if (conteoComa > 0) {
    return ',';
  }
  return '\t';
}

function dividirLinea(linea: string, delimitador: string): string[] {
  // Manejo de comillas en CSV básico
  if (delimitador === ',') {
    const celdas: string[] = [];
    let celdaActual = '';
    let dentroComillas = false;

    for (let i = 0; i < linea.length; i++) {
      const char = linea[i];
      if (char === '"') {
        dentroComillas = !dentroComillas;
      } else if (char === ',' && !dentroComillas) {
        celdas.push(celdaActual);
        celdaActual = '';
      } else {
        celdaActual += char;
      }
    }
    celdas.push(celdaActual);
    return celdas;
  }

  return linea.split(delimitador);
}

export function detectarSiEsEncabezado(celdas: readonly string[]): boolean {
  // Si alguna celda ya es una fecha o un número válido, es una fila de datos, nunca un encabezado
  if (celdas.some((c) => pareceFecha(c.trim()) || pareceNumero(c.trim()))) {
    return false;
  }

  for (const celda of celdas) {
    const limpia = celda.trim().toLowerCase();
    for (const palabra of PALABRAS_CLAVE_ENCABEZADO) {
      if (limpia.includes(palabra)) {
        return true;
      }
    }
  }
  return false;
}

export function inferirMapeoColumnas(
  filas: readonly (readonly string[])[],
  tieneEncabezado = false
): MapeoColumnas {
  const encabezados = tieneEncabezado ? filas[0] ?? [] : [];
  const normalizados = encabezados.map(normalizarEncabezado);
  const buscarIndice = (predicado: (encabezado: string) => boolean) =>
    normalizados.findIndex(predicado);
  const indiceFechaEncabezado = buscarIndice((h) => /fecha|date|dia/.test(h));
  const indiceDescripcionEncabezado = buscarIndice((h) => /descripcion|concepto|detalle|referencia/.test(h));
  const indiceDebito = buscarIndice((h) => /^(valor|monto|importe)?(debito|debitos|debe|debit)(cop|pesos|valor)?$/.test(h));
  const indiceCredito = buscarIndice((h) => /^(valor|monto|importe)?(credito|creditos|haber|credit)(cop|pesos|valor)?$/.test(h));
  // Prefijo valor|monto|importe, pero sin tomar columnas de saldo/acumulado ni de débito/crédito.
  const indiceValor = buscarIndice(
    (h) => /^(valor|monto|importe)/.test(h) && !/saldo|acumul|debit|credit|debe|haber/.test(h)
  );
  const totalColumnas = Math.max(...filas.slice(0, 10).map((f) => f.length), 3);

  let colFecha = indiceFechaEncabezado >= 0 ? indiceFechaEncabezado : 0;
  let colValor = indiceValor >= 0 ? indiceValor : -1;
  let colDescripcion = indiceDescripcionEncabezado >= 0 ? indiceDescripcionEncabezado : 2;

  // Analizar primeras filas para detectar qué columna parece fecha y cuál valor
  for (let c = 0; c < totalColumnas; c++) {
    const valoresCelda = filas.slice(0, 5).map((f) => f[c]?.trim() ?? '');
    if (indiceFechaEncabezado < 0 && valoresCelda.some((v) => pareceFecha(v))) {
      colFecha = c;
    } else if (colValor < 0 && c !== indiceDebito && c !== indiceCredito && valoresCelda.some((v) => pareceNumero(v))) {
      colValor = c;
    }
  }

  if (colValor < 0) colValor = 1;

  // La descripción es una columna diferente a fecha y valor
  for (let c = 0; c < totalColumnas; c++) {
    if (c !== colFecha && c !== colValor && c !== indiceDebito && c !== indiceCredito && !normalizados[c]?.includes('saldo')) {
      colDescripcion = c;
      break;
    }
  }

  return {
    indiceColumnaFecha: colFecha,
    indiceColumnaValor: colValor,
    indiceColumnaDescripcion: colDescripcion,
    ...(indiceDebito >= 0 ? { indiceColumnaDebito: indiceDebito } : {}),
    ...(indiceCredito >= 0 ? { indiceColumnaCredito: indiceCredito } : {}),
  };
}

function normalizarEncabezado(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
}

function calcularValorRaw(fila: readonly string[], mapeo: MapeoColumnas): string {
  if (mapeo.indiceColumnaDebito === undefined && mapeo.indiceColumnaCredito === undefined) {
    return fila[mapeo.indiceColumnaValor]?.trim() ?? '';
  }
  const debito = fila[mapeo.indiceColumnaDebito ?? -1]?.trim() ?? '';
  const credito = fila[mapeo.indiceColumnaCredito ?? -1]?.trim() ?? '';
  if (!esCeldaVaciaOCero(debito)) return debito.startsWith('-') ? debito : `-${debito}`;
  return credito;
}

/** Celda vacía, guion o cero ("0", "0,00", "0.00"): así exportan los bancos la columna sin movimiento. */
function esCeldaVaciaOCero(texto: string): boolean {
  return /^[\s\-–—]*$/.test(texto) || /^[+-]?\$?\s*0+([.,]0+)?$/.test(texto);
}

function pareceFecha(texto: string): boolean {
  return /^\d{1,4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,4}$/.test(texto);
}

function pareceNumero(texto: string): boolean {
  return /^[-+]?\$?\s*\(?\d[\d.,]*\)?$/.test(texto);
}
