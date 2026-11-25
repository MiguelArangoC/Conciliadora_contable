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

    ordenarParesCandidatosPorPrioridad(paresCandidatos);
    asignarParesVorazmente(paresCandidatos, estadoAsignacion);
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

  for (const auxiliar of contexto.grupoAuxiliar) {
    for (const extracto of contexto.grupoExtracto) {
      const diferenciaDias = Math.abs(auxiliar.diasEpoch - extracto.diasEpoch);
      if (diferenciaDias <= contexto.toleranciaDias) {
        pares.push({ auxiliar, extracto, diferenciaDias });
      }
    }
  }

  return pares;
}

/**
 * RF-08: Desempate determinista: primero menor diferencia de días,
 * luego orden de aparición original (fila de auxiliar, luego fila de extracto).
 */
function ordenarParesCandidatosPorPrioridad(pares: ParCandidato[]): void {
  pares.sort((candidatoA, candidatoB) => {
    if (candidatoA.diferenciaDias !== candidatoB.diferenciaDias) {
      return candidatoA.diferenciaDias - candidatoB.diferenciaDias;
    }
    if (candidatoA.auxiliar.filaOrigen !== candidatoB.auxiliar.filaOrigen) {
      return candidatoA.auxiliar.filaOrigen - candidatoB.auxiliar.filaOrigen;
    }
    return candidatoA.extracto.filaOrigen - candidatoB.extracto.filaOrigen;
  });
}

function asignarParesVorazmente(
  paresCandidatos: readonly ParCandidato[],
  estado: EstadoAsignacion
): void {
  for (const candidato of paresCandidatos) {
    const yaUsadoAuxiliar = estado.idsAuxiliarUsados.has(candidato.auxiliar.id);
    const yaUsadoExtracto = estado.idsExtractoUsados.has(candidato.extracto.id);

    if (!yaUsadoAuxiliar && !yaUsadoExtracto) {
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
}
