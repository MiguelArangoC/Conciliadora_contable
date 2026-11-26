import React from 'react';
import { MapeoColumnas } from '../../motor/lector';

interface SelectorMapeoYPreviaProps {
  readonly filasMuestra: readonly (readonly string[])[];
  readonly maxColumnas: number;
  readonly mostrarMapeo: boolean;
  readonly onToggleMapeo: () => void;
  readonly mapeo: MapeoColumnas;
  readonly onChangeMapeo: (nuevoMapeo: MapeoColumnas) => void;
  readonly resumenConteo: string;
  readonly selectorExtra?: React.ReactNode;
}

export const SelectorMapeoYPrevia: React.FC<SelectorMapeoYPreviaProps> = ({
  filasMuestra,
  maxColumnas,
  mostrarMapeo,
  onToggleMapeo,
  mapeo,
  onChangeMapeo,
  resumenConteo,
  selectorExtra,
}) => {
  const opcionesColumnas = Array.from({ length: maxColumnas }).map((_, indice) => (
    <option key={indice} value={indice}>
      Columna {indice + 1}
    </option>
  ));

  return (
    <div style={{ background: '#f8fafc', padding: '0.85rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
          marginBottom: '0.65rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
            {resumenConteo}
          </span>
          {selectorExtra}
        </div>

        <button
          type="button"
          style={{ background: 'none', border: 'none', color: '#0284c7', fontSize: '0.8rem', cursor: 'pointer' }}
          onClick={onToggleMapeo}
        >
          {mostrarMapeo ? 'Ocultar mapeo de columnas' : 'Ajustar columnas manualmente'}
        </button>
      </div>

      {mostrarMapeo && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>
            Col. Fecha:
            <select
              className="campo-select"
              style={{ width: '100%', marginTop: '0.2rem' }}
              value={mapeo.indiceColumnaFecha}
              onChange={(evento) =>
                onChangeMapeo({ ...mapeo, indiceColumnaFecha: Number(evento.target.value) })
              }
            >
              {opcionesColumnas}
            </select>
          </label>

          <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>
            Col. Valor:
            <select
              className="campo-select"
              style={{ width: '100%', marginTop: '0.2rem' }}
              value={mapeo.indiceColumnaValor}
              onChange={(evento) =>
                onChangeMapeo({ ...mapeo, indiceColumnaValor: Number(evento.target.value) })
              }
            >
              {opcionesColumnas}
            </select>
          </label>

          <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>
            Col. Descripción:
            <select
              className="campo-select"
              style={{ width: '100%', marginTop: '0.2rem' }}
              value={mapeo.indiceColumnaDescripcion}
              onChange={(evento) =>
                onChangeMapeo({ ...mapeo, indiceColumnaDescripcion: Number(evento.target.value) })
              }
            >
              {opcionesColumnas}
            </select>
          </label>

          <label style={{ fontSize: '0.75rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '1.2rem' }}>
            <input
              type="checkbox"
              checked={mapeo.tieneEncabezado ?? true}
              onChange={(evento) =>
                onChangeMapeo({ ...mapeo, tieneEncabezado: evento.target.checked })
              }
            />
            Tiene título
          </label>
        </div>
      )}

      <div style={{ overflowX: 'auto' }}>
        <p style={{ fontSize: '0.75rem', color: '#334155', margin: '0 0 0.4rem' }}>
          Columnas elegidas: fecha {mapeo.indiceColumnaFecha + 1},{' '}
          {mapeo.indiceColumnaDebito !== undefined || mapeo.indiceColumnaCredito !== undefined
            ? `débito ${mapeo.indiceColumnaDebito === undefined ? '—' : mapeo.indiceColumnaDebito + 1}, crédito ${mapeo.indiceColumnaCredito === undefined ? '—' : mapeo.indiceColumnaCredito + 1}`
            : `valor ${mapeo.indiceColumnaValor + 1}`}, descripción {mapeo.indiceColumnaDescripcion + 1}
        </p>
        <table style={{ width: '100%', fontSize: '0.75rem', borderCollapse: 'collapse' }}>
          <tbody>
            {filasMuestra.map((fila, filaIndice) => (
              <tr key={filaIndice} style={{ borderBottom: '1px solid #e2e8f0' }}>
                {fila.map((celda, celdaIndice) => (
                  <td key={celdaIndice} style={{ padding: '0.3rem 0.5rem', whiteSpace: 'nowrap' }}>
                    {celda || '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
