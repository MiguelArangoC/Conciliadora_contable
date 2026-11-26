import {
  PartidaPendiente,
  PartidaValida,
  Sugerencia,
} from './tipos';
import { agruparPorValor, formatearEtiquetaFila } from './utilidades';

export interface ParametrosSugerencias {
  readonly pendientesAuxiliar: readonly PartidaValida[];
  readonly pendientesExtracto: readonly PartidaValida[];
  readonly palabrasClaveCargos: readonly string[];
  readonly toleranciaDias: number;
}

export interface ResultadoSugerencias {
  readonly auxiliar: readonly PartidaPendiente[];
  readonly extracto: readonly PartidaPendiente[];
}

interface ContextoEvaluacionDirecta {
  readonly partidas: readonly PartidaValida[];
  readonly indiceOpuestosPorValor: Map<number, PartidaValida[]>;
  readonly palabrasClaveCargos: readonly string[];
  readonly toleranciaDias: number;
  readonly sugerenciasPorId: Map<string, Sugerencia>;
}

interface ContextoCombinacion {
  readonly ladoObjetivo: readonly PartidaValida[];
  readonly ladoOpuestos: readonly PartidaValida[];
  readonly sugerenciasPorId: Map<string, Sugerencia>;
}

interface BusquedaSuma {
  readonly partidas: readonly PartidaValida[];
  readonly objetivoCentavos: number;
  readonly cantidadElementos: number;
}

const VENTANA_MAXIMA_DIAS_COMBINACION = 60;
const MAX_CANDIDATOS_COMBINACION = 16;

/**
 * Genera sugerencias ordenadas por prioridad para cada partida no emparejada (RF-13, RF-14).
 * Prioridad:
 * 1. Probable cargo bancario (S3)
 * 2. Coincidencia fuera de tolerancia
 * 3. Combinación uno a varios (hasta 4 partidas) (S2), propagada bidireccionalmente
 * 4. Sin sugerencia
 */
export function generarSugerenciasParaPendientes(
  parametros: ParametrosSugerencias
): ResultadoSugerencias {
  const {
    pendientesAuxiliar,
    pendientesExtracto,
    palabrasClaveCargos,
    toleranciaDias,
  } = parametros;

  const sugerenciasPorId = new Map<string, Sugerencia>();
  const indiceAuxiliarPorValor = agruparPorValor(pendientesAuxiliar);
  const indiceExtractoPorValor = agruparPorValor(pendientesExtracto);

  evaluarPrioridadesDirectas({
    partidas: pendientesAuxiliar,
    indiceOpuestosPorValor: indiceExtractoPorValor,
    palabrasClaveCargos,
    toleranciaDias,
    sugerenciasPorId,
  });

  evaluarPrioridadesDirectas({
    partidas: pendientesExtracto,
    indiceOpuestosPorValor: indiceAuxiliarPorValor,
    palabrasClaveCargos,
    toleranciaDias,
    sugerenciasPorId,
  });

  evaluarCombinacionesBidireccionales({
    ladoObjetivo: pendientesExtracto,
    ladoOpuestos: pendientesAuxiliar,
    sugerenciasPorId,
  });

  evaluarCombinacionesBidireccionales({
    ladoObjetivo: pendientesAuxiliar,
    ladoOpuestos: pendientesExtracto,
    sugerenciasPorId,
  });

  return {
    auxiliar: ensamblarPendientes(pendientesAuxiliar, sugerenciasPorId),
    extracto: ensamblarPendientes(pendientesExtracto, sugerenciasPorId),
  };
}

function evaluarPrioridadesDirectas(contexto: ContextoEvaluacionDirecta): void {
  for (const partida of contexto.partidas) {
    const coincidenciaCargo = buscarPalabraClaveCargo(
      partida.descripcion,
      contexto.palabrasClaveCargos
    );
    if (coincidenciaCargo) {
      contexto.sugerenciasPorId.set(partida.id, {
        tipo: 'probable_cargo_bancario',
        descripcion: `Probable cargo bancario detectado por palabra clave "${coincidenciaCargo}".`,
      });
      continue;
    }

    const candidatoFueraTolerancia = buscarCoincidenciaFueraDeTolerancia(
      partida,
      contexto
    );
    if (candidatoFueraTolerancia) {
      const diferenciaDias = Math.abs(
        partida.diasEpoch - candidatoFueraTolerancia.diasEpoch
      );
      contexto.sugerenciasPorId.set(partida.id, {
        tipo: 'fuera_de_tolerancia',
        descripcion: `Mismo importe encontrado en el otro lado a ${diferenciaDias} días (excede tolerancia de ${contexto.toleranciaDias} días).`,
        partidasRelacionadasIds: [candidatoFueraTolerancia.id],
      });
    }
  }
}

function evaluarCombinacionesBidireccionales(contexto: ContextoCombinacion): void {
  const opuestosDisponibles = contexto.ladoOpuestos.filter(
    (opuesto) => !contexto.sugerenciasPorId.has(opuesto.id)
  );

  for (const objetivo of contexto.ladoObjetivo) {
    if (contexto.sugerenciasPorId.has(objetivo.id)) {
      continue;
    }

    const combinacion = buscarCombinacionUnoAVarios(objetivo, opuestosDisponibles);
    if (!combinacion) {
      continue;
    }

    registrarCombinacionEnMapa(objetivo, combinacion, contexto.sugerenciasPorId);
  }
}

function registrarCombinacionEnMapa(
  objetivo: PartidaValida,
  combinacion: readonly PartidaValida[],
  sugerenciasPorId: Map<string, Sugerencia>
): void {
  sugerenciasPorId.set(objetivo.id, {
    tipo: 'combinacion_uno_a_varios',
    descripcion: `Posible combinación: la suma de ${combinacion.length} partidas del otro lado coincide exactamente.`,
    partidasRelacionadasIds: combinacion.map((miembro) => miembro.id),
  });

  const etiquetaObjetivo = formatearEtiquetaFila(objetivo.origen, objetivo.filaOrigen);
  const cantidadOtras = combinacion.length - 1;
  const textoOtras =
    cantidadOtras === 1 ? 'otra partida' : `otras ${cantidadOtras} partidas`;

  for (const miembro of combinacion) {
    if (!sugerenciasPorId.has(miembro.id)) {
      sugerenciasPorId.set(miembro.id, {
        tipo: 'combinacion_uno_a_varios',
        descripcion: `Posible combinación con ${etiquetaObjetivo} (junto a ${textoOtras}).`,
        partidasRelacionadasIds: [objetivo.id],
      });
    }
  }
}

function ensamblarPendientes(
  partidas: readonly PartidaValida[],
  sugerenciasPorId: Map<string, Sugerencia>
): PartidaPendiente[] {
  return partidas.map((partida) => ({
    partida,
    sugerencia: sugerenciasPorId.get(partida.id) ?? {
      tipo: 'sin_sugerencia',
      descripcion: 'Sin coincidencias ni patrones reconocidos.',
    },
  }));
}

function quitarTildes(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function buscarPalabraClaveCargo(
  descripcion: string,
  palabrasClave: readonly string[]
): string | undefined {
  if (!descripcion) {
    return undefined;
  }
  const descripcionNormalizada = normalizarTextoClave(descripcion);
  for (const palabra of palabrasClave) {
    const palabraLimpia = normalizarTextoClave(palabra);
    if (palabraLimpia.length > 0 && descripcionNormalizada.includes(palabraLimpia)) {
      return palabra;
    }
  }
  return undefined;
}

function normalizarTextoClave(texto: string): string {
  return quitarTildes(texto.toLowerCase())
    .replace(/\bde\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buscarCoincidenciaFueraDeTolerancia(
  partida: PartidaValida,
  contexto: ContextoEvaluacionDirecta
): PartidaValida | undefined {
  const candidatosMismoValor = contexto.indiceOpuestosPorValor.get(
    partida.valorComparacionCentavos
  );
  if (!candidatosMismoValor || candidatosMismoValor.length === 0) {
    return undefined;
  }

  let mejorCandidato: PartidaValida | undefined;
  let menorDistancia = Number.POSITIVE_INFINITY;

  for (const opuesto of candidatosMismoValor) {
    const diferenciaDias = Math.abs(partida.diasEpoch - opuesto.diasEpoch);
    if (diferenciaDias > contexto.toleranciaDias && diferenciaDias < menorDistancia) {
      menorDistancia = diferenciaDias;
      mejorCandidato = opuesto;
    }
  }

  return mejorCandidato;
}

function buscarCombinacionUnoAVarios(
  objetivo: PartidaValida,
  opuestos: readonly PartidaValida[]
): PartidaValida[] | undefined {
  const objetivoCentavos = objetivo.valorComparacionCentavos;

  const candidatos = opuestos
    .filter(
      (opuesto) =>
        Math.abs(opuesto.diasEpoch - objetivo.diasEpoch) <= VENTANA_MAXIMA_DIAS_COMBINACION &&
        Math.sign(opuesto.valorComparacionCentavos) === Math.sign(objetivoCentavos) &&
        Math.abs(opuesto.valorComparacionCentavos) < Math.abs(objetivoCentavos)
    )
    .slice(0, MAX_CANDIDATOS_COMBINACION);

  if (candidatos.length < 2) {
    return undefined;
  }

  return (
    buscarSumaDos(candidatos, objetivoCentavos) ??
    buscarSumaK({ partidas: candidatos, objetivoCentavos, cantidadElementos: 3 }) ??
    buscarSumaK({ partidas: candidatos, objetivoCentavos, cantidadElementos: 4 })
  );
}

function buscarSumaDos(
  partidas: readonly PartidaValida[],
  objetivoCentavos: number
): PartidaValida[] | undefined {
  const mapaComplementos = new Map<number, PartidaValida>();

  for (const partida of partidas) {
    const complemento = objetivoCentavos - partida.valorComparacionCentavos;
    const pareja = mapaComplementos.get(complemento);
    if (pareja) {
      return [pareja, partida];
    }
    mapaComplementos.set(partida.valorComparacionCentavos, partida);
  }

  return undefined;
}

function buscarSumaK(busqueda: BusquedaSuma): PartidaValida[] | undefined {
  const totalPartidas = busqueda.partidas.length;
  if (totalPartidas < busqueda.cantidadElementos) {
    return undefined;
  }

  function explorar(
    indiceInicio: number,
    elementosRestantes: number,
    sumaActual: number,
    acumulados: PartidaValida[]
  ): PartidaValida[] | undefined {
    if (elementosRestantes === 0) {
      return sumaActual === busqueda.objetivoCentavos ? [...acumulados] : undefined;
    }

    for (let indice = indiceInicio; indice <= totalPartidas - elementosRestantes; indice++) {
      const partida = busqueda.partidas[indice];
      if (!partida) continue;

      acumulados.push(partida);
      const resultado = explorar(
        indice + 1,
        elementosRestantes - 1,
        sumaActual + partida.valorComparacionCentavos,
        acumulados
      );
      if (resultado) {
        return resultado;
      }
      acumulados.pop();
    }
    return undefined;
  }

  return explorar(0, busqueda.cantidadElementos, 0, []);
}
