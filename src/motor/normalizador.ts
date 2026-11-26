import {
  ConfiguracionConciliacion,
  FormatoFecha,
  FormatoNumero,
  PartidaInvalida,
  PartidaRaw,
  PartidaValida,
} from './tipos';

export type ResultadoNormalizacionIndividual =
  | { readonly esValida: true; readonly partida: PartidaValida }
  | { readonly esValida: false; readonly partidaInvalida: PartidaInvalida };

export interface ResultadoNormalizacionLote {
  readonly validas: readonly PartidaValida[];
  readonly invalidas: readonly PartidaInvalida[];
}

interface FechaParseada {
  readonly diasEpoch: number;
  readonly fechaIso: string;
  readonly fechaTexto: string;
}

const MILISEGUNDOS_POR_DIA = 86_400_000;

/**
 * Convierte un texto numérico a un entero exacto en centavos.
 * Soporta formato es-CO (1.234,56), en-US (1,234.56), valores negativos y paréntesis contables.
 */
export function parsearValorACentavos(
  valorTexto: string,
  formato: FormatoNumero
): number | undefined {
  if (!valorTexto || typeof valorTexto !== 'string') {
    return undefined;
  }

  const textoLimpio = limpiarTextoMonetario(valorTexto);
  if (textoLimpio.length === 0) {
    return undefined;
  }

  const esNegativo = detectarSiEsNegativo(textoLimpio);
  const textoSinSigno = removerIndicadoresDeSigno(textoLimpio);

  if (textoSinSigno.length === 0) {
    return undefined;
  }

  const { parteEntera, parteDecimal } = separarParteEnteraYDecimal(textoSinSigno, formato);

  if (!esCadenaSoloDigitos(parteEntera)) {
    return undefined;
  }

  if (parteDecimal.length > 0 && !esCadenaSoloDigitos(parteDecimal)) {
    return undefined;
  }

  const centavosEnteros = Number.parseInt(parteEntera || '0', 10) * 100;
  const dosDigitosDecimales = (parteDecimal + '00').slice(0, 2);
  const centavosDecimales = Number.parseInt(dosDigitosDecimales, 10);

  const totalCentavos = centavosEnteros + centavosDecimales;
  return esNegativo ? -totalCentavos : totalCentavos;
}

function limpiarTextoMonetario(texto: string): string {
  return texto
    .trim()
    .replace(/[$\s]|COP|cop/g, '');
}

function detectarSiEsNegativo(texto: string): boolean {
  const tieneMenos = texto.includes('-');
  const tieneParentesis = texto.startsWith('(') && texto.endsWith(')');
  return tieneMenos || tieneParentesis;
}

function removerIndicadoresDeSigno(texto: string): string {
  return texto.replace(/[-()]/g, '').trim();
}

function separarParteEnteraYDecimal(
  texto: string,
  formato: FormatoNumero
): { parteEntera: string; parteDecimal: string } {
  const formatoEfectivo = resolverFormatoNumero(texto, formato);

  if (formatoEfectivo === 'es-CO') {
    // Miles con punto, decimales con coma
    const partesComa = texto.split(',');
    if (partesComa.length > 2) {
      return { parteEntera: '', parteDecimal: '' };
    }
    const parteEntera = partesComa[0]?.replace(/\./g, '') ?? '';
    const parteDecimal = partesComa[1] ?? '';
    return { parteEntera, parteDecimal };
  }

  // en-US: Miles con coma, decimales con punto
  const partesPunto = texto.split('.');
  if (partesPunto.length > 2) {
    return { parteEntera: '', parteDecimal: '' };
  }
  const parteEntera = partesPunto[0]?.replace(/,/g, '') ?? '';
  const parteDecimal = partesPunto[1] ?? '';
  return { parteEntera, parteDecimal };
}

function resolverFormatoNumero(texto: string, formato: FormatoNumero): 'es-CO' | 'en-US' {
  if (formato !== 'auto') {
    return formato;
  }
  const tieneComa = texto.includes(',');
  const tienePunto = texto.includes('.');

  if (tieneComa && !tienePunto) {
    return 'es-CO';
  }
  if (tienePunto && !tieneComa) {
    return pareceSeparadorDeMilesPorPunto(texto) ? 'es-CO' : 'en-US';
  }
  if (tienePunto && tieneComa) {
    return texto.lastIndexOf(',') > texto.lastIndexOf('.') ? 'es-CO' : 'en-US';
  }
  return 'es-CO';
}

/** En Colombia, "1.234" y "500.000" son miles; el decimal anglosajón suele tener 1 o 2 dígitos ("1.5", "1.50"). */
function pareceSeparadorDeMilesPorPunto(texto: string): boolean {
  const grupos = texto.replace(/^[+-]/, '').split('.');
  if (grupos.length < 2) {
    return false;
  }
  const [primero, ...resto] = grupos;
  if (!primero || !/^\d{1,3}$/.test(primero)) {
    return false;
  }
  return resto.every((grupo) => /^\d{3}$/.test(grupo));
}

function esCadenaSoloDigitos(cadena: string): boolean {
  return /^\d+$/.test(cadena);
}

/**
 * Parsea una fecha en formato DD/MM/AAAA (o compatible) y calcula los días epoch.
 */
export function parsearFechaADiasEpoch(
  fechaTexto: string,
  formato: FormatoFecha = 'DD/MM/AAAA'
): FechaParseada | undefined {
  if (!fechaTexto || typeof fechaTexto !== 'string') {
    return undefined;
  }

  const textoLimpio = fechaTexto.trim();
  const componentes = extraerComponentesFecha(textoLimpio, formato);
  if (!componentes) {
    return undefined;
  }

  const { dia, mes, anio } = componentes;
  if (!esFechaValida(dia, mes, anio)) {
    return undefined;
  }

  const fechaUtc = Date.UTC(anio, mes - 1, dia);
  const diasEpoch = Math.floor(fechaUtc / MILISEGUNDOS_POR_DIA);

  const mesFormateado = mes.toString().padStart(2, '0');
  const diaFormateado = dia.toString().padStart(2, '0');

  return {
    diasEpoch,
    fechaIso: `${anio}-${mesFormateado}-${diaFormateado}`,
    fechaTexto: `${diaFormateado}/${mesFormateado}/${anio}`,
  };
}

function extraerComponentesFecha(
  texto: string,
  formato: FormatoFecha
): { dia: number; mes: number; anio: number } | undefined {
  const separadores = /[\/\-\.]/;
  const segmentos = texto.split(separadores);
  if (segmentos.length !== 3) {
    return undefined;
  }

  const parte1 = Number.parseInt(segmentos[0] ?? '', 10);
  const parte2 = Number.parseInt(segmentos[1] ?? '', 10);
  const parte3 = Number.parseInt(segmentos[2] ?? '', 10);

  if (Number.isNaN(parte1) || Number.isNaN(parte2) || Number.isNaN(parte3)) {
    return undefined;
  }

  if (segmentos[0]?.length === 4) {
    // Formato ISO: AAAA-MM-DD
    return { anio: parte1, mes: parte2, dia: parte3 };
  }

  if (formato === 'MM/DD/AAAA') {
    return { mes: parte1, dia: parte2, anio: normalizarAnio(parte3) };
  }

  // DD/MM/AAAA por defecto (S4)
  return { dia: parte1, mes: parte2, anio: normalizarAnio(parte3) };
}

function normalizarAnio(anio: number): number {
  if (anio < 100) {
    return 2000 + anio;
  }
  return anio;
}

function esFechaValida(dia: number, mes: number, anio: number): boolean {
  if (anio < 1900 || anio > 2100) {
    return false;
  }
  if (mes < 1 || mes > 12) {
    return false;
  }
  const diasEnMes = new Date(anio, mes, 0).getDate();
  return dia >= 1 && dia <= diasEnMes;
}

/**
 * Normaliza una partida individual aplicando validaciones y reglas de signo.
 */
export function normalizarPartida(
  raw: PartidaRaw,
  config: ConfiguracionConciliacion
): ResultadoNormalizacionIndividual {
  const valorCentavos = parsearValorACentavos(raw.valorRaw, config.formatoNumero);
  if (valorCentavos === undefined) {
    return {
      esValida: false,
      partidaInvalida: {
        ...raw,
        motivoInvalidez: `Valor numérico inválido: "${raw.valorRaw}"`,
      },
    };
  }

  const fechaParseada = parsearFechaADiasEpoch(raw.fechaRaw, config.formatoFecha);
  if (fechaParseada === undefined) {
    return {
      esValida: false,
      partidaInvalida: {
        ...raw,
        motivoInvalidez: `Fecha inválida o irreconocible: "${raw.fechaRaw}"`,
      },
    };
  }

  // Supuesto S1: En Invertido, se multiplica por -1 el valor del extracto antes de comparar.
  const debeInvertirSigno = config.modoSigno === 'invertido' && raw.origen === 'extracto';
  const valorComparacionCentavos = debeInvertirSigno ? -valorCentavos : valorCentavos;

  const partidaValida: PartidaValida = {
    id: raw.id,
    filaOrigen: raw.filaOrigen,
    origen: raw.origen,
    diasEpoch: fechaParseada.diasEpoch,
    fechaIso: fechaParseada.fechaIso,
    fechaTexto: fechaParseada.fechaTexto,
    valorOriginalCentavos: valorCentavos,
    valorComparacionCentavos,
    descripcion: raw.descripcionRaw.trim(),
  };

  return {
    esValida: true,
    partida: partidaValida,
  };
}

/**
 * Normaliza una lista completa de partidas crudas clasificando válidas e inválidas (RF-04).
 */
export function normalizarPartidas(
  partidasRaw: readonly PartidaRaw[],
  config: ConfiguracionConciliacion
): ResultadoNormalizacionLote {
  const validas: PartidaValida[] = [];
  const invalidas: PartidaInvalida[] = [];

  for (const raw of partidasRaw) {
    const resultado = normalizarPartida(raw, config);
    if (resultado.esValida) {
      validas.push(resultado.partida);
    } else {
      invalidas.push(resultado.partidaInvalida);
    }
  }

  return { validas, invalidas };
}
