import { ParejaConciliada, PartidaValida } from './tipos';
import { agruparPorValor } from './utilidades';

export interface ParametrosEmparejamiento {
  readonly partidasAuxiliar: readonly PartidaValida[];
  readonly partidasExtracto: readonly PartidaValida[];
  readonly toleranciaDias: number;
}

export interface ResultadoEmparejamiento {
  readonly parejas: readonly ParejaConciliada[];
  readonly pendientesAuxiliar: readonly PartidaValida[];
  readonly pendientesExtracto: readonly PartidaValida[];
}

interface ParCandidato {
  readonly auxiliar: PartidaValida;
  readonly extracto: PartidaValida;
  readonly diferenciaDias: number;
}

interface ContextoGrupoValor {
  readonly grupoAuxiliar: readonly PartidaValida[];
  readonly grupoExtracto: readonly PartidaValida[];
  readonly toleranciaDias: number;
}

interface EstadoAsignacion {
  readonly idsAuxiliarUsados: Set<string>;
  readonly idsExtractoUsados: Set<string>;
  readonly parejas: ParejaConciliada[];
}

/**
 * Empareja partidas uno a uno de forma determinista cumpliendo RF-07, RF-08 y RNF-02.
 * Agrupa por valor exacto (en centavos con signo aplicado) para evitar comparaciones N x M.
 */
export function emparejarPartidas(
  parametros: ParametrosEmparejamiento
): ResultadoEmparejamiento {
  const { partidasAuxiliar, partidasExtracto, toleranciaDias } = parametros;
  const indiceAuxiliarPorValor = agruparPorValor(partidasAuxiliar);
  const indiceExtractoPorValor = agruparPorValor(partidasExtracto);

  const estadoAsignacion: EstadoAsignacion = {
    idsAuxiliarUsados: new Set<string>(),
    idsExtractoUsados: new Set<string>(),
    parejas: [],
  };

  for (const [valorCentavos, grupoAuxiliar] of indiceAuxiliarPorValor.entries()) {
    const grupoExtracto = indiceExtractoPorValor.get(valorCentavos);
    if (!grupoExtracto || grupoExtracto.length === 0) {
      continue;
    }

    const paresCandidatos = construirParesCandidatos({
      grupoAuxiliar,
      grupoExtracto,
      toleranciaDias,
    });

    asignarEmparejamientoMaximo(paresCandidatos, grupoAuxiliar, estadoAsignacion);
  }

  const pendientesAuxiliar = partidasAuxiliar.filter(
    (partida) => !estadoAsignacion.idsAuxiliarUsados.has(partida.id)
  );
  const pendientesExtracto = partidasExtracto.filter(
    (partida) => !estadoAsignacion.idsExtractoUsados.has(partida.id)
  );

  return {
    parejas: estadoAsignacion.parejas,
    pendientesAuxiliar,
    pendientesExtracto,
  };
}

function construirParesCandidatos(contexto: ContextoGrupoValor): ParCandidato[] {
  const pares: ParCandidato[] = [];
  if (contexto.toleranciaDias < 0 || contexto.grupoAuxiliar.length === 0 || contexto.grupoExtracto.length === 0) return pares;

  const auxiliares = [...contexto.grupoAuxiliar].sort((a, b) => a.filaOrigen - b.filaOrigen);
  const extractosPorDia = new Map<number, PartidaValida[]>();
  for (const extracto of contexto.grupoExtracto) {
    const grupo = extractosPorDia.get(extracto.diasEpoch) ?? [];
    grupo.push(extracto);
    extractosPorDia.set(extracto.diasEpoch, grupo);
  }
  for (const grupo of extractosPorDia.values()) {
    grupo.sort((a, b) => a.filaOrigen - b.filaOrigen);
  }

  const diasAuxiliares = auxiliares.map((partida) => partida.diasEpoch);
  const diasExtracto = contexto.grupoExtracto.map((partida) => partida.diasEpoch);
  const diferenciaMaxima = Math.min(
    Math.floor(contexto.toleranciaDias),
    Math.max(Math.max(...diasAuxiliares), Math.max(...diasExtracto)) -
      Math.min(Math.min(...diasAuxiliares), Math.min(...diasExtracto))
  );

  // Producir directamente el orden RF-08: diferencia, fila auxiliar y fila extracto.
  for (let diferenciaDias = 0; diferenciaDias <= diferenciaMaxima; diferenciaDias++) {
    for (const auxiliar of auxiliares) {
      const primera = extractosPorDia.get(auxiliar.diasEpoch - diferenciaDias) ?? [];
      const segunda = diferenciaDias === 0
        ? []
        : extractosPorDia.get(auxiliar.diasEpoch + diferenciaDias) ?? [];
      for (const extracto of combinarPorFila(primera, segunda)) {
        pares.push({ auxiliar, extracto, diferenciaDias });
      }
    }
  }
  return pares;
}

function combinarPorFila(
  primera: readonly PartidaValida[],
  segunda: readonly PartidaValida[]
): PartidaValida[] {
  const resultado: PartidaValida[] = [];
  let indicePrimera = 0;
  let indiceSegunda = 0;
  while (indicePrimera < primera.length || indiceSegunda < segunda.length) {
    const partidaPrimera = primera[indicePrimera];
    const partidaSegunda = segunda[indiceSegunda];
    if (!partidaSegunda || (partidaPrimera && partidaPrimera.filaOrigen <= partidaSegunda.filaOrigen)) {
      resultado.push(partidaPrimera!);
      indicePrimera++;
    } else {
      resultado.push(partidaSegunda);
      indiceSegunda++;
    }
  }
  return resultado;
}

/**
 * RF-08: Desempate determinista: primero menor diferencia de días,
 * luego orden de aparición original (fila de auxiliar, luego fila de extracto).
 */
function compararParesPorPrioridad(candidatoA: ParCandidato, candidatoB: ParCandidato): number {
    if (candidatoA.diferenciaDias !== candidatoB.diferenciaDias) {
      return candidatoA.diferenciaDias - candidatoB.diferenciaDias;
    }
    if (candidatoA.auxiliar.filaOrigen !== candidatoB.auxiliar.filaOrigen) {
      return candidatoA.auxiliar.filaOrigen - candidatoB.auxiliar.filaOrigen;
    }
    return candidatoA.extracto.filaOrigen - candidatoB.extracto.filaOrigen;
}

function asignarEmparejamientoMaximo(
  paresCandidatos: readonly ParCandidato[],
  grupoAuxiliar: readonly PartidaValida[],
  estado: EstadoAsignacion
): void {
  const candidatosPorAuxiliar = new Map<string, ParCandidato[]>();
  const asignacionPorExtracto = new Map<string, ParCandidato>();
  const auxiliaresAsignados = new Set<string>();

  // Fase 1 (RF-08): asignación voraz por menor diferencia de días y orden de aparición.
  const ordenados = paresCandidatos;
  // Al agrupar desde la lista ya ordenada, cada auxiliar conserva sus candidatos
  // por prioridad sin volver a ordenar todos los grupos por separado.
  for (const candidato of ordenados) {
    const candidatos = candidatosPorAuxiliar.get(candidato.auxiliar.id) ?? [];
    candidatos.push(candidato);
    candidatosPorAuxiliar.set(candidato.auxiliar.id, candidatos);

    if (!auxiliaresAsignados.has(candidato.auxiliar.id) && !asignacionPorExtracto.has(candidato.extracto.id)) {
      asignacionPorExtracto.set(candidato.extracto.id, candidato);
      auxiliaresAsignados.add(candidato.auxiliar.id);
    }
  }

  // Fase 2: caminos aumentantes SOLO para quienes quedaron sin pareja. Así solo se
  // reubica una pareja cuando es necesario para conciliar una partida más.
  const asignar = (auxiliar: PartidaValida, extractosVisitados: Set<string>): boolean => {
    for (const candidato of candidatosPorAuxiliar.get(auxiliar.id) ?? []) {
      const idExtracto = candidato.extracto.id;
      if (extractosVisitados.has(idExtracto)) continue;
      extractosVisitados.add(idExtracto);
      const asignacionAnterior = asignacionPorExtracto.get(idExtracto);
      if (!asignacionAnterior || asignar(asignacionAnterior.auxiliar, extractosVisitados)) {
        asignacionPorExtracto.set(idExtracto, candidato);
        return true;
      }
    }
    return false;
  };

  for (const auxiliar of [...grupoAuxiliar].sort((a, b) => a.filaOrigen - b.filaOrigen)) {
    if (auxiliaresAsignados.has(auxiliar.id)) continue;
    if (asignar(auxiliar, new Set<string>())) auxiliaresAsignados.add(auxiliar.id);
  }

  const asignaciones = [...asignacionPorExtracto.values()].sort(compararParesPorPrioridad);
  for (const candidato of asignaciones) {
    estado.idsAuxiliarUsados.add(candidato.auxiliar.id);
    estado.idsExtractoUsados.add(candidato.extracto.id);
    estado.parejas.push({
      id: `pareja-${candidato.auxiliar.id}-${candidato.extracto.id}`,
      partidaAuxiliar: candidato.auxiliar,
      partidaExtracto: candidato.extracto,
      diferenciaDias: candidato.diferenciaDias,
      valorCentavos: candidato.auxiliar.valorComparacionCentavos,
    });
  }
}
