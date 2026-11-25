import { emparejarPartidas } from './emparejador';
import { normalizarPartidas } from './normalizador';
import { calcularResumenConciliacion } from './resumen';
import { generarSugerenciasParaPendientes } from './sugerencias';
import {
  ConfiguracionConciliacion,
  PartidaRaw,
  ResultadoConciliacion,
} from './tipos';

/**
 * Caso de Uso Principal (Clean Architecture Interactor):
 * Ejecuta el análisis y conciliación contable de forma determinista y pura.
 */
export function ejecutarConciliacion(
  partidasAuxiliarRaw: readonly PartidaRaw[],
  partidasExtractoRaw: readonly PartidaRaw[],
  configuracion: ConfiguracionConciliacion
): ResultadoConciliacion {
  const normAuxiliar = normalizarPartidas(partidasAuxiliarRaw, configuracion);
  const normExtracto = normalizarPartidas(partidasExtractoRaw, configuracion);
  const partidasInvalidas = [...normAuxiliar.invalidas, ...normExtracto.invalidas];

  const resultadoEmparejamiento = emparejarPartidas({
    partidasAuxiliar: normAuxiliar.validas,
    partidasExtracto: normExtracto.validas,
    toleranciaDias: configuracion.toleranciaDias,
  });

  const resultadoSugerencias = generarSugerenciasParaPendientes({
    pendientesAuxiliar: resultadoEmparejamiento.pendientesAuxiliar,
    pendientesExtracto: resultadoEmparejamiento.pendientesExtracto,
    palabrasClaveCargos: configuracion.palabrasClaveCargos,
    toleranciaDias: configuracion.toleranciaDias,
  });

  const resumen = calcularResumenConciliacion(
    resultadoEmparejamiento.parejas,
    resultadoSugerencias.auxiliar,
    resultadoSugerencias.extracto
  );

  return {
    parejas: resultadoEmparejamiento.parejas,
    pendientesAuxiliar: resultadoSugerencias.auxiliar,
    pendientesExtracto: resultadoSugerencias.extracto,
    partidasInvalidas,
    resumen,
  };
}
