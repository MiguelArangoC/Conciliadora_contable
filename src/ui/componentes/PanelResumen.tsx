import React, { useState } from 'react';
import { useApp } from '../../estado/AppContext';
import { formatearCentavosACOP, formatearPorcentaje } from '../formato';
import { CheckCircle2, AlertTriangle, Copy, Check } from 'lucide-react';

export const PanelResumen: React.FC = () => {
  const { estado } = useApp();
  const [copiado, setCopiado] = useState(false);

  if (!estado.resultado) {
    return null;
  }

  const { resumen } = estado.resultado;

  const pctAuxiliar =
    resumen.auxiliar.cantidadTotal > 0
      ? (resumen.auxiliar.cantidadConciliada / resumen.auxiliar.cantidadTotal) * 100
      : 0;

  const pctExtracto =
    resumen.extracto.cantidadTotal > 0
      ? (resumen.extracto.cantidadConciliada / resumen.extracto.cantidadTotal) * 100
      : 0;

  const copiarResumenTexto = () => {
    const lineas = [
      '=== RESUMEN DE CONCILIACIÓN CONTABLE ===',
      `Porcentaje Conciliado Global: ${formatearPorcentaje(resumen.porcentajeConciliado)}`,
      `Cuadre Contable: ${resumen.cuadreVerificado ? 'CUADRADO EXACTO' : 'DESCUADRADO'}`,
      `Diferencia Neta (Libro - Extracto): ${formatearCentavosACOP(resumen.diferenciaNetaCentavos)}`,
      '',
      '--- AUXILIAR CONTABLE (LIBRO) ---',
      `Filas Válidas: ${resumen.auxiliar.cantidadTotal} (${formatearCentavosACOP(resumen.auxiliar.totalValorCentavos)})`,
      `Conciliadas: ${resumen.auxiliar.cantidadConciliada} (${formatearPorcentaje(pctAuxiliar)}) -> ${formatearCentavosACOP(resumen.auxiliar.totalConciliadoCentavos)}`,
      `Pendientes: ${resumen.auxiliar.cantidadPendiente} -> ${formatearCentavosACOP(resumen.auxiliar.totalPendienteCentavos)}`,
      '',
      '--- EXTRACTO BANCARIO ---',
      `Filas Válidas: ${resumen.extracto.cantidadTotal} (${formatearCentavosACOP(resumen.extracto.totalValorCentavos)})`,
      `Conciliadas: ${resumen.extracto.cantidadConciliada} (${formatearPorcentaje(pctExtracto)}) -> ${formatearCentavosACOP(resumen.extracto.totalConciliadoCentavos)}`,
      `Pendientes: ${resumen.extracto.cantidadPendiente} -> ${formatearCentavosACOP(resumen.extracto.totalPendienteCentavos)}`,
    ];

    navigator.clipboard.writeText(lineas.join('\n')).then(() => {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    });
  };

  return (
    <section className="resumen-panel" aria-label="Resumen de Conciliación">
      <div className="resumen-card">
        <span className="resumen-label">Estado del Cuadre</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.2rem' }}>
          {resumen.cuadreVerificado ? (
            <span className="badge badge-cuadre-ok">
              <CheckCircle2 size={14} /> Cuadre Verificado
            </span>
          ) : (
            <span className="badge badge-cuadre-error">
              <AlertTriangle size={14} /> Descuadrado
            </span>
          )}
        </div>
        <span className="resumen-subtexto">
          Dif. Neta: {formatearCentavosACOP(resumen.diferenciaNetaCentavos)}
        </span>
      </div>

      <div className="resumen-card">
        <span className="resumen-label">Avance de Conciliación</span>
        <span className="resumen-valor">{formatearPorcentaje(resumen.porcentajeConciliado)}</span>
        <span className="resumen-subtexto">
          Libro: {formatearPorcentaje(pctAuxiliar)} ({resumen.auxiliar.cantidadConciliada}/{resumen.auxiliar.cantidadTotal}) • Extracto: {formatearPorcentaje(pctExtracto)} ({resumen.extracto.cantidadConciliada}/{resumen.extracto.cantidadTotal})
        </span>
      </div>

      <div className="resumen-card">
        <span className="resumen-label">Auxiliar Contable (Libro)</span>
        <span className="resumen-valor" style={{ color: '#065f46' }}>
          {formatearCentavosACOP(resumen.auxiliar.totalConciliadoCentavos)}
        </span>
        <span className="resumen-subtexto" style={{ color: '#991b1b' }}>
          Pendiente: {formatearCentavosACOP(resumen.auxiliar.totalPendienteCentavos)} ({resumen.auxiliar.cantidadPendiente})
        </span>
      </div>

      <div className="resumen-card">
        <span className="resumen-label">Extracto Bancario</span>
        <span className="resumen-valor" style={{ color: '#065f46' }}>
          {formatearCentavosACOP(resumen.extracto.totalConciliadoCentavos)}
        </span>
        <span className="resumen-subtexto" style={{ color: '#991b1b' }}>
          Pendiente: {formatearCentavosACOP(resumen.extracto.totalPendienteCentavos)} ({resumen.extracto.cantidadPendiente})
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
        <button
          type="button"
          className="btn-secondary"
          onClick={copiarResumenTexto}
          title="Copiar resumen contable al portapapeles"
        >
          {copiado ? <Check size={14} color="#059669" /> : <Copy size={14} />}
          <span>{copiado ? '¡Copiado!' : 'Copiar Resumen'}</span>
        </button>
      </div>
    </section>
  );
};
