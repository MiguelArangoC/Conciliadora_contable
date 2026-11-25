import { ParejaConciliada, PartidaValida } from './tipos';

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

/**
 * Empareja partidas uno a uno de forma determinista cumpliendo RF-07, RF-08 y RNF-02.
 * Agrupa por valor exacto (en centavos con signo aplicado) para evitar comparaciones N x M.
 */
export function emparejarPartidas(
  partidasAuxiliar: readonly PartidaValida[],
  partidasExtracto: readonly PartidaValida[],
  toleranciaDias: number
): ResultadoEmparejamiento {
  const indiceAuxiliarPorValor = agruparPorValor(partidasAuxiliar);
  const indiceExtractoPorValor = agruparPorValor(partidasExtracto);

  const parejas: ParejaConciliada[] = [];
  const idsAuxiliarUsados = new Set<string>();
  const idsExtractoUsados = new Set<string>();

  // Iterar únicamente por los valores que existen en el auxiliar
  for (const [valorCentavos, grupoAuxiliar] of indiceAuxiliarPorValor.entries()) {
    const grupoExtracto = indiceExtractoPorValor.get(valorCentavos);
    if (!grupoExtracto || grupoExtracto.length === 0) {
      continue;
    }

    const paresCandidatos = construirParesCandidatos(
      grupoAuxiliar,
      grupoExtracto,
      toleranciaDias
    );

    ordenarParesCandidatosPorPrioridad(paresCandidatos);

    asignarParesVorazmente(
      paresCandidatos,
      idsAuxiliarUsados,
      idsExtractoUsados,
      parejas
    );
  }

  const pendientesAuxiliar = partidasAuxiliar.filter((p) => !idsAuxiliarUsados.has(p.id));
  const pendientesExtracto = partidasExtracto.filter((p) => !idsExtractoUsados.has(p.id));

  return {
    parejas,
    pendientesAuxiliar,
    pendientesExtracto,
  };
}

function agruparPorValor(
  partidas: readonly PartidaValida[]
): Map<number, PartidaValida[]> {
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

function construirParesCandidatos(
  grupoAuxiliar: readonly PartidaValida[],
  grupoExtracto: readonly PartidaValida[],
  toleranciaDias: number
): ParCandidato[] {
  const pares: ParCandidato[] = [];

  for (const auxiliar of grupoAuxiliar) {
    for (const extracto of grupoExtracto) {
      const diferenciaDias = Math.abs(auxiliar.diasEpoch - extracto.diasEpoch);
      if (diferenciaDias <= toleranciaDias) {
        pares.push({
          auxiliar,
          extracto,
          diferenciaDias,
        });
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
  pares.sort((a, b) => {
    if (a.diferenciaDias !== b.diferenciaDias) {
      return a.diferenciaDias - b.diferenciaDias;
    }
    if (a.auxiliar.filaOrigen !== b.auxiliar.filaOrigen) {
      return a.auxiliar.filaOrigen - b.auxiliar.filaOrigen;
    }
    return a.extracto.filaOrigen - b.extracto.filaOrigen;
  });
}

function asignarParesVorazmente(
  paresCandidatos: readonly ParCandidato[],
  idsAuxiliarUsados: Set<string>,
  idsExtractoUsados: Set<string>,
  salidaParejas: ParejaConciliada[]
): void {
  for (const par of paresCandidatos) {
    const yaUsadoAuxiliar = idsAuxiliarUsados.has(par.auxiliar.id);
    const yaUsadoExtracto = idsExtractoUsados.has(par.extracto.id);

    if (!yaUsadoAuxiliar && !yaUsadoExtracto) {
      idsAuxiliarUsados.add(par.auxiliar.id);
      idsExtractoUsados.add(par.extracto.id);

      salidaParejas.push({
        id: `pareja-${par.auxiliar.id}-${par.extracto.id}`,
        partidaAuxiliar: par.auxiliar,
        partidaExtracto: par.extracto,
        diferenciaDias: par.diferenciaDias,
        valorCentavos: par.auxiliar.valorComparacionCentavos,
      });
    }
  }
}
