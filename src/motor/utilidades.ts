import { OrigenPartida, PartidaValida } from './tipos';

/**
 * Agrupa partidas válidas por su valor de comparación exacto en centavos.
 */
export function agruparPorValor(
  partidas: readonly PartidaValida[]
): Map<number, PartidaValida[]> {
  const mapaPorValor = new Map<number, PartidaValida[]>();
  for (const partida of partidas) {
    const grupoExistente = mapaPorValor.get(partida.valorComparacionCentavos);
    if (grupoExistente) {
      grupoExistente.push(partida);
    } else {
      mapaPorValor.set(partida.valorComparacionCentavos, [partida]);
    }
  }
  return mapaPorValor;
}

/**
 * Genera el identificador legible de fila según su origen (ej. L01, E05).
 */
export function formatearEtiquetaFila(
  origen: OrigenPartida,
  filaOrigen: number
): string {
  const prefijo = origen === 'auxiliar' ? 'L' : 'E';
  return `${prefijo}${String(filaOrigen).padStart(2, '0')}`;
}
