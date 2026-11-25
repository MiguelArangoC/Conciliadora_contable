/**
 * Funciones de presentación y formateo de valores para la interfaz (RNF-10: COP).
 */

export function formatearCentavosACOP(centavos: number, incluirDecimales = true): string {
  const esNegativo = centavos < 0;
  const centavosAbs = Math.abs(centavos);
  const pesos = Math.floor(centavosAbs / 100);
  const residuoCentavos = centavosAbs % 100;

  const pesosFormateados = pesos.toLocaleString('es-CO');

  let resultado = `$ ${pesosFormateados}`;
  if (incluirDecimales && residuoCentavos > 0) {
    resultado += `,${residuoCentavos.toString().padStart(2, '0')}`;
  }

  return esNegativo ? `-${resultado}` : resultado;
}

export function formatearPorcentaje(porcentaje: number): string {
  return `${porcentaje.toFixed(2).replace('.', ',')} %`;
}
