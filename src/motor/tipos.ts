/**
 * Tipos y contratos fundamentales del motor de conciliación contable.
 *
 * Cumplimiento Uncle Bob:
 * - Nombres claros y expresivos.
 * - Separación entre estructuras de datos (inmutables) y funciones de comportamiento.
 * - Sin uso de null (se usa undefined o tipos discriminados).
 * - Manejo monetario en enteros exactos (centavos) para evitar imprecisión de punto flotante.
 */

export type OrigenPartida = 'auxiliar' | 'extracto';

export type ModoSigno = 'normal' | 'invertido';

export type FormatoNumero = 'es-CO' | 'en-US' | 'auto';

export type FormatoFecha = 'DD/MM/AAAA' | 'MM/DD/AAAA' | 'AAAA-MM-DD' | 'auto';

/**
 * Representa una partida cruda leída de texto pegado, CSV o tabla.
 */
export interface PartidaRaw {
  readonly id: string;
  readonly filaOrigen: number;
  readonly origen: OrigenPartida;
  readonly fechaRaw: string;
  readonly valorRaw: string;
  readonly descripcionRaw: string;
}

/**
 * Representa una partida válida y normalizada para comparación.
 */
export interface PartidaValida {
  readonly id: string;
  readonly filaOrigen: number;
  readonly origen: OrigenPartida;
  /** Día en tiempo epoch (número de días desde 1970-01-01) para cálculo de distancia exacto */
  readonly diasEpoch: number;
  readonly fechaIso: string;
  readonly fechaTexto: string;
  /** Valor monetario entero en centavos tal como ingresó */
  readonly valorOriginalCentavos: number;
  /** Valor monetario entero con el signo ajustado para la comparación */
  readonly valorComparacionCentavos: number;
  readonly descripcion: string;
}

/**
 * Representa una partida que no pudo ser procesada por datos inválidos.
 */
export interface PartidaInvalida {
  readonly id: string;
  readonly filaOrigen: number;
  readonly origen: OrigenPartida;
  readonly fechaRaw: string;
  readonly valorRaw: string;
  readonly descripcionRaw: string;
  readonly motivoInvalidez: string;
}

/**
 * Pareja de partidas conciliadas 1 a 1.
 */
export interface ParejaConciliada {
  readonly id: string;
  readonly partidaAuxiliar: PartidaValida;
  readonly partidaExtracto: PartidaValida;
  readonly diferenciaDias: number;
  readonly valorCentavos: number;
}

export type TipoSugerencia =
  | 'probable_cargo_bancario'
  | 'fuera_de_tolerancia'
  | 'combinacion_uno_a_varios'
  | 'sin_sugerencia';

export interface Sugerencia {
  readonly tipo: TipoSugerencia;
  readonly descripcion: string;
  readonly partidasRelacionadasIds?: readonly string[];
}

/**
 * Partida no emparejada con su respectiva sugerencia analítica.
 */
export interface PartidaPendiente {
  readonly partida: PartidaValida;
  readonly sugerencia: Sugerencia;
}

export interface ResumenLado {
  readonly cantidadTotal: number;
  readonly cantidadConciliada: number;
  readonly cantidadPendiente: number;
  readonly totalValorCentavos: number;
  readonly totalConciliadoCentavos: number;
  readonly totalPendienteCentavos: number;
}

export interface ResumenConciliacion {
  readonly auxiliar: ResumenLado;
  readonly extracto: ResumenLado;
  readonly porcentajeConciliado: number;
  readonly diferenciaNetaCentavos: number;
  /** True si (totalAuxiliar - totalExtracto) coincide exactamente con (pendientesAuxiliar - pendientesExtracto) */
  readonly cuadreVerificado: boolean;
}

export interface ConfiguracionConciliacion {
  readonly modoSigno: ModoSigno;
  readonly toleranciaDias: number;
  readonly palabrasClaveCargos: readonly string[];
  readonly formatoNumero: FormatoNumero;
  readonly formatoFecha: FormatoFecha;
}

export interface ResultadoConciliacion {
  readonly parejas: readonly ParejaConciliada[];
  readonly pendientesAuxiliar: readonly PartidaPendiente[];
  readonly pendientesExtracto: readonly PartidaPendiente[];
  readonly partidasInvalidas: readonly PartidaInvalida[];
  readonly resumen: ResumenConciliacion;
}
