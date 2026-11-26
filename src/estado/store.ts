import {
  ConfiguracionConciliacion,
  OrigenPartida,
  PartidaRaw,
  ResultadoConciliacion,
} from '../motor/tipos';
import { ejecutarConciliacion } from '../motor/conciliador';
import { leerTextoPegado, MapeoColumnas } from '../motor/lector';

export type PantallaActiva = 'conciliacion' | 'no_emparejados' | 'ajustes';

export interface EstadoAplicacion {
  readonly pantallaActiva: PantallaActiva;
  readonly partidasAuxiliarRaw: readonly PartidaRaw[];
  readonly partidasExtractoRaw: readonly PartidaRaw[];
  readonly configuracion: ConfiguracionConciliacion;
  readonly resultado: ResultadoConciliacion | undefined;
  readonly estaAnalizando: boolean;
  readonly partidaSeleccionadaId: string | undefined;
}

export const CONFIGURACION_PREDETERMINADA: ConfiguracionConciliacion = {
  modoSigno: 'normal',
  toleranciaDias: 5,
  palabrasClaveCargos: [
    'gmf',
    '4x1000',
    '4 x 1000',
    'comision',
    'cuota de manejo',
    'iva comision',
    'cargo bancario',
    'gravamen',
  ],
  formatoNumero: 'es-CO',
  formatoFecha: 'DD/MM/AAAA',
};

const CLAVE_STORAGE_CONFIGURACION = 'conciliadora_configuracion_v1';

export function cargarConfiguracionGuardada(): ConfiguracionConciliacion {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return CONFIGURACION_PREDETERMINADA;
    }
    const raw = window.localStorage.getItem(CLAVE_STORAGE_CONFIGURACION);
    if (!raw) {
      return CONFIGURACION_PREDETERMINADA;
    }
    const parseado = JSON.parse(raw) as unknown;
    return fusionarConfiguracion(parseado);
  } catch {
    return CONFIGURACION_PREDETERMINADA;
  }
}

export function fusionarConfiguracion(entrada: unknown): ConfiguracionConciliacion {
  const parseado =
    entrada && typeof entrada === 'object' ? (entrada as Partial<ConfiguracionConciliacion>) : {};

  const toleranciaNumerica = Number(parseado.toleranciaDias);
  const toleranciaDias = Number.isFinite(toleranciaNumerica)
    ? Math.min(60, Math.max(0, Math.trunc(toleranciaNumerica)))
    : CONFIGURACION_PREDETERMINADA.toleranciaDias;

  return {
    modoSigno: parseado.modoSigno === 'invertido' ? 'invertido' : CONFIGURACION_PREDETERMINADA.modoSigno,
    toleranciaDias,
    palabrasClaveCargos: Array.isArray(parseado.palabrasClaveCargos)
      ? parseado.palabrasClaveCargos.filter((p): p is string => typeof p === 'string')
      : CONFIGURACION_PREDETERMINADA.palabrasClaveCargos,
    formatoNumero: esFormatoNumero(parseado.formatoNumero)
      ? parseado.formatoNumero
      : CONFIGURACION_PREDETERMINADA.formatoNumero,
    formatoFecha: esFormatoFecha(parseado.formatoFecha)
      ? parseado.formatoFecha
      : CONFIGURACION_PREDETERMINADA.formatoFecha,
  };
}

function esFormatoNumero(valor: unknown): valor is ConfiguracionConciliacion['formatoNumero'] {
  return valor === 'es-CO' || valor === 'en-US' || valor === 'auto';
}

function esFormatoFecha(valor: unknown): valor is ConfiguracionConciliacion['formatoFecha'] {
  return valor === 'DD/MM/AAAA' || valor === 'MM/DD/AAAA' || valor === 'AAAA-MM-DD' || valor === 'auto';
}

export function guardarConfiguracion(configuracion: ConfiguracionConciliacion): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(CLAVE_STORAGE_CONFIGURACION, JSON.stringify(configuracion));
    }
  } catch {
    // Si localStorage no está disponible, no bloquear la aplicación
  }
}

export const ESTADO_INICIAL: EstadoAplicacion = {
  pantallaActiva: 'conciliacion',
  partidasAuxiliarRaw: [],
  partidasExtractoRaw: [],
  configuracion: CONFIGURACION_PREDETERMINADA,
  resultado: undefined,
  estaAnalizando: false,
  partidaSeleccionadaId: undefined,
};

export type AccionEstado =
  | { type: 'CAMBIAR_PANTALLA'; payload: PantallaActiva }
  | { type: 'SELECCIONAR_PARTIDA'; payload: string | undefined }
  | { type: 'PEGAR_DATOS'; payload: { origen: OrigenPartida; texto: string; mapeo?: MapeoColumnas } }
  | { type: 'ACTUALIZAR_PARTIDAS_RAW'; payload: { origen: OrigenPartida; partidas: PartidaRaw[] } }
  | { type: 'LIMPIAR_LISTA'; payload: OrigenPartida }
  | { type: 'LIMPIAR_TODO' }
  | { type: 'ACTUALIZAR_CONFIGURACION'; payload: Partial<ConfiguracionConciliacion> }
  | { type: 'IMPORTAR_CONFIGURACION'; payload: unknown }
  | { type: 'ANALIZAR' }
  | { type: 'ESTABLECER_RESULTADO'; payload: ResultadoConciliacion };

export function reducirEstado(estado: EstadoAplicacion, accion: AccionEstado): EstadoAplicacion {
  switch (accion.type) {
    case 'CAMBIAR_PANTALLA':
      return { ...estado, pantallaActiva: accion.payload };

    case 'SELECCIONAR_PARTIDA':
      return { ...estado, partidaSeleccionadaId: accion.payload };

    case 'PEGAR_DATOS': {
      const nuevasPartidas = leerTextoPegado(
        accion.payload.texto,
        accion.payload.origen,
        accion.payload.mapeo
      );
      if (accion.payload.origen === 'auxiliar') {
        return {
          ...estado,
          partidasAuxiliarRaw: nuevasPartidas,
          resultado: undefined,
          partidaSeleccionadaId: undefined,
        };
      }
      return {
        ...estado,
        partidasExtractoRaw: nuevasPartidas,
        resultado: undefined,
        partidaSeleccionadaId: undefined,
      };
    }

    case 'ACTUALIZAR_PARTIDAS_RAW': {
      if (accion.payload.origen === 'auxiliar') {
        return { ...estado, partidasAuxiliarRaw: accion.payload.partidas, resultado: undefined };
      }
      return { ...estado, partidasExtractoRaw: accion.payload.partidas, resultado: undefined };
    }

    case 'LIMPIAR_LISTA': {
      if (accion.payload === 'auxiliar') {
        return { ...estado, partidasAuxiliarRaw: [], resultado: undefined, partidaSeleccionadaId: undefined };
      }
      return { ...estado, partidasExtractoRaw: [], resultado: undefined, partidaSeleccionadaId: undefined };
    }

    case 'LIMPIAR_TODO': {
      return {
        ...estado,
        partidasAuxiliarRaw: [],
        partidasExtractoRaw: [],
        resultado: undefined,
        partidaSeleccionadaId: undefined,
      };
    }

    case 'ACTUALIZAR_CONFIGURACION': {
      const nuevaConfig = { ...estado.configuracion, ...accion.payload };
      guardarConfiguracion(nuevaConfig);
      return { ...estado, configuracion: nuevaConfig, resultado: undefined };
    }

    case 'IMPORTAR_CONFIGURACION': {
      const configuracion = fusionarConfiguracion(accion.payload);
      guardarConfiguracion(configuracion);
      return { ...estado, configuracion, resultado: undefined };
    }

    case 'ANALIZAR': {
      const resultado = ejecutarConciliacion(
        estado.partidasAuxiliarRaw,
        estado.partidasExtractoRaw,
        estado.configuracion
      );
      return {
        ...estado,
        resultado,
        partidaSeleccionadaId: undefined,
      };
    }

    case 'ESTABLECER_RESULTADO':
      return { ...estado, resultado: accion.payload };

    default:
      return estado;
  }
}
