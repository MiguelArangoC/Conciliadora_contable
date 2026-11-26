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

    asignarEmparejamientoMaximo(grupoAuxiliar, grupoExtracto, toleranciaDias, estadoAsignacion);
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

function asignarEmparejamientoMaximo(
  grupoAuxiliar: readonly PartidaValida[],
  grupoExtracto: readonly PartidaValida[],
  toleranciaDias: number,
  estado: EstadoAsignacion
): void {
  if (toleranciaDias < 0) return;

  if (Math.max(grupoAuxiliar.length, grupoExtracto.length) <= 200) {
    asignarGrupoPequenoPorProximidad(grupoAuxiliar, grupoExtracto, toleranciaDias, estado);
    return;
  }

  const auxiliares = [...grupoAuxiliar].sort(
    (a, b) => a.diasEpoch - b.diasEpoch || a.filaOrigen - b.filaOrigen
  );
  const extractos = [...grupoExtracto].sort(
    (a, b) => a.diasEpoch - b.diasEpoch || a.filaOrigen - b.filaOrigen
  );
  let indiceAuxiliar = 0;
  let indiceExtracto = 0;

  // Intervalos de fechas ordenados: descartar el extremo que ya no puede
  // participar y emparejar el más temprano dentro de la ventana. Esto maximiza
  // el número de parejas sin materializar todos los pares candidatos.
  while (indiceAuxiliar < auxiliares.length && indiceExtracto < extractos.length) {
    const auxiliar = auxiliares[indiceAuxiliar];
    const extracto = extractos[indiceExtracto];
    if (!auxiliar || !extracto) break;

    if (extracto.diasEpoch < auxiliar.diasEpoch - toleranciaDias) {
      indiceExtracto++;
      continue;
    }
    if (auxiliar.diasEpoch < extracto.diasEpoch - toleranciaDias) {
      indiceAuxiliar++;
      continue;
    }

    estado.idsAuxiliarUsados.add(auxiliar.id);
    estado.idsExtractoUsados.add(extracto.id);
    estado.parejas.push({
      id: `pareja-${auxiliar.id}-${extracto.id}`,
      partidaAuxiliar: auxiliar,
      partidaExtracto: extracto,
      diferenciaDias: Math.abs(auxiliar.diasEpoch - extracto.diasEpoch),
      valorCentavos: auxiliar.valorComparacionCentavos,
    });
    indiceAuxiliar++;
    indiceExtracto++;
  }
}

function asignarGrupoPequenoPorProximidad(
  grupoAuxiliar: readonly PartidaValida[],
  grupoExtracto: readonly PartidaValida[],
  toleranciaDias: number,
  estado: EstadoAsignacion
): void {
  const candidatos: ParCandidato[] = [];
  for (const auxiliar of grupoAuxiliar) {
    for (const extracto of grupoExtracto) {
      const diferenciaDias = Math.abs(auxiliar.diasEpoch - extracto.diasEpoch);
      if (diferenciaDias <= toleranciaDias) candidatos.push({ auxiliar, extracto, diferenciaDias });
    }
  }
  candidatos.sort((a, b) =>
    a.diferenciaDias - b.diferenciaDias ||
    a.auxiliar.filaOrigen - b.auxiliar.filaOrigen ||
    a.extracto.filaOrigen - b.extracto.filaOrigen
  );

  const asignacionPorExtracto = new Map<string, ParCandidato>();
  const auxiliaresAsignados = new Set<string>();
  for (const candidato of candidatos) {
    if (auxiliaresAsignados.has(candidato.auxiliar.id) || asignacionPorExtracto.has(candidato.extracto.id)) continue;
    asignacionPorExtracto.set(candidato.extracto.id, candidato);
    auxiliaresAsignados.add(candidato.auxiliar.id);
  }

  const candidatosPorAuxiliar = new Map<string, ParCandidato[]>();
  for (const candidato of candidatos) {
    const lista = candidatosPorAuxiliar.get(candidato.auxiliar.id) ?? [];
    lista.push(candidato);
    candidatosPorAuxiliar.set(candidato.auxiliar.id, lista);
  }
  const reubicar = (auxiliar: PartidaValida, visitados: Set<string>): boolean => {
    for (const candidato of candidatosPorAuxiliar.get(auxiliar.id) ?? []) {
      const extractoId = candidato.extracto.id;
      if (visitados.has(extractoId)) continue;
      visitados.add(extractoId);
      const anterior = asignacionPorExtracto.get(extractoId);
      if (!anterior || reubicar(anterior.auxiliar, visitados)) {
        asignacionPorExtracto.set(extractoId, candidato);
        return true;
      }
    }
    return false;
  };

  for (const auxiliar of [...grupoAuxiliar].sort((a, b) => a.filaOrigen - b.filaOrigen)) {
    if (!auxiliaresAsignados.has(auxiliar.id) && reubicar(auxiliar, new Set<string>())) {
      auxiliaresAsignados.add(auxiliar.id);
    }
  }
  for (const candidato of asignacionPorExtracto.values()) {
    registrarPareja(candidato.auxiliar, candidato.extracto, candidato.diferenciaDias, estado);
  }
}

function registrarPareja(
  auxiliar: PartidaValida,
  extracto: PartidaValida,
  diferenciaDias: number,
  estado: EstadoAsignacion
): void {
  estado.idsAuxiliarUsados.add(auxiliar.id);
  estado.idsExtractoUsados.add(extracto.id);
  estado.parejas.push({
    id: `pareja-${auxiliar.id}-${extracto.id}`,
    partidaAuxiliar: auxiliar,
    partidaExtracto: extracto,
    diferenciaDias,
    valorCentavos: auxiliar.valorComparacionCentavos,
  });
}
