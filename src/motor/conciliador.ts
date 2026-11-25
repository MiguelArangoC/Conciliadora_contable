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
  // 1. Normalizar partidas y clasificar inválidas (RF-04, S1, S4)
  const normAuxiliar = normalizarPartidas(partidasAuxiliarRaw, configuracion);
  const normExtracto = normalizarPartidas(partidasExtractoRaw, configuracion);

  const partidasInvalidas = [...normAuxiliar.invalidas, ...normExtracto.invalidas];

  // 2. Emparejamiento determinista 1:1 indexado por valor (RF-07, RF-08, RNF-02)
  const resultadoEmparejamiento = emparejarPartidas(
    normAuxiliar.validas,
    normExtracto.validas,
    configuracion.toleranciaDias
  );

  // 3. Generación de sugerencias para partidas pendientes (RF-13, RF-14, S2, S3)
  const resultadoSugerencias = generarSugerenciasParaPendientes(
    resultadoEmparejamiento.pendientesAuxiliar,
    resultadoEmparejamiento.pendientesExtracto,
    configuracion.palabrasClaveCargos,
    configuracion.toleranciaDias
  );

  // 4. Cálculo de totales y verificación de cuadre contable (RF-12)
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
