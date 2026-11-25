import { OrigenPartida, PartidaRaw } from './tipos';

export interface MapeoColumnas {
  readonly indiceColumnaFecha: number;
  readonly indiceColumnaValor: number;
  readonly indiceColumnaDescripcion: number;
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

  const lineas = texto
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lineas.length === 0) {
    return [];
  }

  const delimitador = detectarDelimitador(texto);
  const filasMatriz = lineas.map((linea) => dividirLinea(linea, delimitador));

  return leerMatriz(filasMatriz, origen, mapeoManual);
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
  const mapeoEfectivo = mapeoManual ?? inferirMapeoColumnas(filasDatos);

  const partidas: PartidaRaw[] = [];
  const compensacionFila = tieneEncabezado ? 2 : 1;

  for (let i = 0; i < filasDatos.length; i++) {
    const fila = filasDatos[i];
    if (!fila) continue;

    const fechaRaw = fila[mapeoEfectivo.indiceColumnaFecha]?.trim() ?? '';
    const valorRaw = fila[mapeoEfectivo.indiceColumnaValor]?.trim() ?? '';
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

function detectarSiEsEncabezado(celdas: readonly string[]): boolean {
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

function inferirMapeoColumnas(filas: readonly (readonly string[])[]): MapeoColumnas {
  const totalColumnas = Math.max(...filas.slice(0, 10).map((f) => f.length), 3);

  let colFecha = 0;
  let colValor = 1;
  let colDescripcion = 2;

  // Analizar primeras filas para detectar qué columna parece fecha y cuál valor
  for (let c = 0; c < totalColumnas; c++) {
    const valoresCelda = filas.slice(0, 5).map((f) => f[c]?.trim() ?? '');
    if (valoresCelda.some((v) => pareceFecha(v))) {
      colFecha = c;
    } else if (valoresCelda.some((v) => pareceNumero(v))) {
      colValor = c;
    }
  }

  // La descripción es una columna diferente a fecha y valor
  for (let c = 0; c < totalColumnas; c++) {
    if (c !== colFecha && c !== colValor) {
      colDescripcion = c;
      break;
    }
  }

  return {
    indiceColumnaFecha: colFecha,
    indiceColumnaValor: colValor,
    indiceColumnaDescripcion: colDescripcion,
  };
}

function pareceFecha(texto: string): boolean {
  return /^\d{1,4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,4}$/.test(texto);
}

function pareceNumero(texto: string): boolean {
  return /^[-+]?\$?\s*\(?\d[\d.,]*\)?$/.test(texto);
}
