import { ParejaConciliada, PartidaPendiente, ResumenConciliacion, ResumenLado } from './tipos';

/**
 * Calcula el resumen y verifica el cuadre contable (RF-12).
 * Utiliza valorComparacionCentavos (con el modo de signo ya aplicado) para que
 * ambos lados estén en la misma base de comparación y el cuadre cierre exactamente.
 */
export function calcularResumenConciliacion(
  parejas: readonly ParejaConciliada[],
  pendientesAuxiliar: readonly PartidaPendiente[],
  pendientesExtracto: readonly PartidaPendiente[]
): ResumenConciliacion {
  const auxiliar = calcularLado(
    parejas.map((p) => p.partidaAuxiliar.valorComparacionCentavos),
    pendientesAuxiliar.map((p) => p.partida.valorComparacionCentavos)
  );

  const extracto = calcularLado(
    parejas.map((p) => p.partidaExtracto.valorComparacionCentavos),
    pendientesExtracto.map((p) => p.partida.valorComparacionCentavos)
  );

  const totalPartidas = auxiliar.cantidadTotal + extracto.cantidadTotal;
  const totalConciliadas = auxiliar.cantidadConciliada + extracto.cantidadConciliada;
  const porcentajeConciliado =
    totalPartidas > 0 ? Math.round((totalConciliadas / totalPartidas) * 10000) / 100 : 0;

  const diferenciaNetaCentavos = auxiliar.totalValorCentavos - extracto.totalValorCentavos;
  const diferenciaPendientesCentavos =
    auxiliar.totalPendienteCentavos - extracto.totalPendienteCentavos;

  const cuadreVerificado = diferenciaNetaCentavos === diferenciaPendientesCentavos;

  return {
    auxiliar,
    extracto,
    porcentajeConciliado,
    diferenciaNetaCentavos,
    cuadreVerificado,
  };
}

function calcularLado(
  valoresConciliadosCentavos: readonly number[],
  valoresPendientesCentavos: readonly number[]
): ResumenLado {
  const cantidadConciliada = valoresConciliadosCentavos.length;
  const cantidadPendiente = valoresPendientesCentavos.length;
  const cantidadTotal = cantidadConciliada + cantidadPendiente;

  const totalConciliadoCentavos = sumar(valoresConciliadosCentavos);
  const totalPendienteCentavos = sumar(valoresPendientesCentavos);
  const totalValorCentavos = totalConciliadoCentavos + totalPendienteCentavos;

  return {
    cantidadTotal,
    cantidadConciliada,
    cantidadPendiente,
    totalValorCentavos,
    totalConciliadoCentavos,
    totalPendienteCentavos,
  };
}

function sumar(numeros: readonly number[]): number {
  return numeros.reduce((acumulado, actual) => acumulado + actual, 0);
}
