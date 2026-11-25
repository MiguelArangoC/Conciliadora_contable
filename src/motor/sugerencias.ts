import {
  PartidaPendiente,
  PartidaValida,
  Sugerencia,
} from './tipos';

export interface ResultadoSugerencias {
  readonly auxiliar: readonly PartidaPendiente[];
  readonly extracto: readonly PartidaPendiente[];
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
  pendientesAuxiliar: readonly PartidaValida[],
  pendientesExtracto: readonly PartidaValida[],
  palabrasClaveCargos: readonly string[],
  toleranciaDias: number
): ResultadoSugerencias {
  const sugerenciasPorId = new Map<string, Sugerencia>();

  const indiceAuxiliarPorValor = agruparPorValor(pendientesAuxiliar);
  const indiceExtractoPorValor = agruparPorValor(pendientesExtracto);

  // Fase 1: Evaluar prioridades 1 y 2 (cargo bancario y fuera de tolerancia)
  evaluarPrioridadesDirectas(
    pendientesAuxiliar,
    indiceExtractoPorValor,
    palabrasClaveCargos,
    toleranciaDias,
    sugerenciasPorId
  );
  evaluarPrioridadesDirectas(
    pendientesExtracto,
    indiceAuxiliarPorValor,
    palabrasClaveCargos,
    toleranciaDias,
    sugerenciasPorId
  );

  // Fase 2: Evaluar combinaciones 1 a varios (prioridad 3) y propagar bidireccionalmente
  evaluarCombinacionesBidireccionales(pendientesExtracto, pendientesAuxiliar, sugerenciasPorId);
  evaluarCombinacionesBidireccionales(pendientesAuxiliar, pendientesExtracto, sugerenciasPorId);

  // Fase 3: Ensamblar resultados con fallback a "sin_sugerencia"
  const auxiliar = ensamblarPendientes(pendientesAuxiliar, sugerenciasPorId);
  const extracto = ensamblarPendientes(pendientesExtracto, sugerenciasPorId);

  return { auxiliar, extracto };
}

function evaluarPrioridadesDirectas(
  partidas: readonly PartidaValida[],
  indiceOpuestosPorValor: Map<number, PartidaValida[]>,
  palabrasClaveCargos: readonly string[],
  toleranciaDias: number,
  sugerenciasPorId: Map<string, Sugerencia>
): void {
  for (const partida of partidas) {
    const coincidenciaCargo = buscarPalabraClaveCargo(partida.descripcion, palabrasClaveCargos);
    if (coincidenciaCargo) {
      sugerenciasPorId.set(partida.id, {
        tipo: 'probable_cargo_bancario',
        descripcion: `Probable cargo bancario detectado por palabra clave "${coincidenciaCargo}".`,
      });
      continue;
    }

    const candidatoFueraTolerancia = buscarCoincidenciaFueraDeToleranciaIndexada(
      partida,
      indiceOpuestosPorValor,
      toleranciaDias
    );
    if (candidatoFueraTolerancia) {
      const delta = Math.abs(partida.diasEpoch - candidatoFueraTolerancia.diasEpoch);
      sugerenciasPorId.set(partida.id, {
        tipo: 'fuera_de_tolerancia',
        descripcion: `Mismo importe encontrado en el otro lado a ${delta} días (excede tolerancia de ${toleranciaDias} días).`,
        partidasRelacionadasIds: [candidatoFueraTolerancia.id],
      });
    }
  }
}

function evaluarCombinacionesBidireccionales(
  ladoObjetivo: readonly PartidaValida[],
  ladoOpuestos: readonly PartidaValida[],
  sugerenciasPorId: Map<string, Sugerencia>
): void {
  // Solo usar como candidatos opuestos aquellos que no tengan ya una sugerencia de mayor prioridad
  const opuestosDisponibles = ladoOpuestos.filter((p) => !sugerenciasPorId.has(p.id));

  for (const objetivo of ladoObjetivo) {
    if (sugerenciasPorId.has(objetivo.id)) {
      continue;
    }

    const combinacion = buscarCombinacionUnoAVarios(objetivo, opuestosDisponibles);
    if (!combinacion) {
      continue;
    }

    const idsCombinacion = combinacion.map((p) => p.id);
    sugerenciasPorId.set(objetivo.id, {
      tipo: 'combinacion_uno_a_varios',
      descripcion: `Posible combinación: la suma de ${combinacion.length} partidas del otro lado coincide exactamente.`,
      partidasRelacionadasIds: idsCombinacion,
    });

    // Propagar la sugerencia a cada componente de la combinación
    const etiquetaObjetivo = `${objetivo.origen === 'auxiliar' ? 'L' : 'E'}${String(objetivo.filaOrigen).padStart(2, '0')}`;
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

function agruparPorValor(partidas: readonly PartidaValida[]): Map<number, PartidaValida[]> {
  const mapa = new Map<number, PartidaValida[]>();
  for (const partida of partidas) {
    const lista = mapa.get(partida.valorComparacionCentavos);
    if (lista) {
      lista.push(partida);
    } else {
      mapa.set(partida.valorComparacionCentavos, [partida]);
    }
  }
  return mapa;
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
  const descNormalizada = quitarTildes(descripcion.toLowerCase());
  for (const palabra of palabrasClave) {
    const palabraLimpia = quitarTildes(palabra.trim().toLowerCase());
    if (palabraLimpia.length > 0 && descNormalizada.includes(palabraLimpia)) {
      return palabra;
    }
  }
  return undefined;
}

function buscarCoincidenciaFueraDeToleranciaIndexada(
  partida: PartidaValida,
  indiceOpuestosPorValor: Map<number, PartidaValida[]>,
  toleranciaDias: number
): PartidaValida | undefined {
  const candidatosMismoValor = indiceOpuestosPorValor.get(partida.valorComparacionCentavos);
  if (!candidatosMismoValor || candidatosMismoValor.length === 0) {
    return undefined;
  }

  let mejorCandidato: PartidaValida | undefined;
  let menorDistancia = Number.POSITIVE_INFINITY;

  for (const opuesto of candidatosMismoValor) {
    const delta = Math.abs(partida.diasEpoch - opuesto.diasEpoch);
    if (delta > toleranciaDias && delta < menorDistancia) {
      menorDistancia = delta;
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
      (p) =>
        Math.abs(p.diasEpoch - objetivo.diasEpoch) <= VENTANA_MAXIMA_DIAS_COMBINACION &&
        Math.sign(p.valorComparacionCentavos) === Math.sign(objetivoCentavos) &&
        Math.abs(p.valorComparacionCentavos) < Math.abs(objetivoCentavos)
    )
    .slice(0, MAX_CANDIDATOS_COMBINACION);

  if (candidatos.length < 2) {
    return undefined;
  }

  const combo2 = buscarSumaDos(candidatos, objetivoCentavos);
  if (combo2) {
    return combo2;
  }

  return (
    buscarSumaK(candidatos, objetivoCentavos, 3) ??
    buscarSumaK(candidatos, objetivoCentavos, 4)
  );
}

function buscarSumaDos(
  partidas: readonly PartidaValida[],
  objetivoCentavos: number
): PartidaValida[] | undefined {
  const mapaComplementos = new Map<number, PartidaValida>();

  for (const p of partidas) {
    const complemento = objetivoCentavos - p.valorComparacionCentavos;
    const pareja = mapaComplementos.get(complemento);
    if (pareja) {
      return [pareja, p];
    }
    mapaComplementos.set(p.valorComparacionCentavos, p);
  }

  return undefined;
}

function buscarSumaK(
  partidas: readonly PartidaValida[],
  objetivoCentavos: number,
  k: number
): PartidaValida[] | undefined {
  const n = partidas.length;
  if (n < k) {
    return undefined;
  }

  function explorar(
    indiceInicio: number,
    kRestante: number,
    sumaActual: number,
    acumulados: PartidaValida[]
  ): PartidaValida[] | undefined {
    if (kRestante === 0) {
      return sumaActual === objetivoCentavos ? [...acumulados] : undefined;
    }

    for (let i = indiceInicio; i <= n - kRestante; i++) {
      const partida = partidas[i];
      if (!partida) continue;

      acumulados.push(partida);
      const resultado = explorar(
        i + 1,
        kRestante - 1,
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

  return explorar(0, k, 0, []);
}
