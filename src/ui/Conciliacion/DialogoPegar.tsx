import React, { useState } from 'react';
import { OrigenPartida } from '../../motor/tipos';
import { detectarDelimitador } from '../../motor/lector';
import { X, Check } from 'lucide-react';

interface DialogoPegarProps {
  readonly origen: OrigenPartida;
  readonly onCerrar: () => void;
  readonly onGuardar: (texto: string, mapeo?: {
    indiceColumnaFecha: number;
    indiceColumnaValor: number;
    indiceColumnaDescripcion: number;
    tieneEncabezado: boolean;
  }) => void;
}

export const DialogoPegar: React.FC<DialogoPegarProps> = ({ origen, onCerrar, onGuardar }) => {
  const [texto, setTexto] = useState('');
  const [tieneEncabezado, setTieneEncabezado] = useState(true);
  const [colFecha, setColFecha] = useState(0);
  const [colValor, setColValor] = useState(1);
  const [colDescripcion, setColDescripcion] = useState(2);
  const [mostrarOpcionesAvanzadas, setMostrarOpcionesAvanzadas] = useState(false);

  const tituloLado = origen === 'auxiliar' ? 'Auxiliar Contable' : 'Extracto Bancario';

  const lineas = texto
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const delimitador = texto ? detectarDelimitador(texto) : '\t';
  const filasMuestra = lineas.slice(0, 4).map((l) => l.split(delimitador));
  const maxColumnas = Math.max(...filasMuestra.map((f) => f.length), 3);

  const manejarGuardar = () => {
    if (!texto.trim()) return;

    if (mostrarOpcionesAvanzadas) {
      onGuardar(texto, {
        indiceColumnaFecha: colFecha,
        indiceColumnaValor: colValor,
        indiceColumnaDescripcion: colDescripcion,
        tieneEncabezado,
      });
    } else {
      onGuardar(texto);
    }
    onCerrar();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        padding: '1rem',
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          width: '100%',
          maxWidth: '680px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '1rem 1.25rem',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
            Pegar datos en {tituloLado}
          </h3>
          <button
            type="button"
            onClick={onCerrar}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
          >
            <X size={20} />
          </button>
        </div>

        <div style={{ padding: '1.25rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ fontSize: '0.85rem', color: '#64748b' }}>
            Copia las celdas directamente desde Excel o un CSV con columnas de Fecha, Valor y Descripción y pégalas a continuación:
          </p>

          <textarea
            className="textarea-pegar"
            placeholder="Ejemplo:&#10;25/11/2026	500.000	Pago factura proveedor&#10;26/11/2026	-120.000	Retención en la fuente"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            autoFocus
          />

          {lineas.length > 0 && (
            <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#334155' }}>
                  Vista previa ({lineas.length} filas detectadas)
                </span>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: '#0284c7', fontSize: '0.8rem', cursor: 'pointer' }}
                  onClick={() => setMostrarOpcionesAvanzadas(!mostrarOpcionesAvanzadas)}
                >
                  {mostrarOpcionesAvanzadas ? 'Ocultar mapeo de columnas' : 'Ajustar columnas manualmente'}
                </button>
              </div>

              {mostrarOpcionesAvanzadas && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem', marginBottom: '0.75rem' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                    Col. Fecha:
                    <select
                      className="campo-select"
                      style={{ width: '100%', marginTop: '0.2rem' }}
                      value={colFecha}
                      onChange={(e) => setColFecha(Number(e.target.value))}
                    >
                      {Array.from({ length: maxColumnas }).map((_, i) => (
                        <option key={i} value={i}>Columna {i + 1}</option>
                      ))}
                    </select>
                  </label>

                  <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                    Col. Valor:
                    <select
                      className="campo-select"
                      style={{ width: '100%', marginTop: '0.2rem' }}
                      value={colValor}
                      onChange={(e) => setColValor(Number(e.target.value))}
                    >
                      {Array.from({ length: maxColumnas }).map((_, i) => (
                        <option key={i} value={i}>Columna {i + 1}</option>
                      ))}
                    </select>
                  </label>

                  <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                    Col. Descripción:
                    <select
                      className="campo-select"
                      style={{ width: '100%', marginTop: '0.2rem' }}
                      value={colDescripcion}
                      onChange={(e) => setColDescripcion(Number(e.target.value))}
                    >
                      {Array.from({ length: maxColumnas }).map((_, i) => (
                        <option key={i} value={i}>Columna {i + 1}</option>
                      ))}
                    </select>
                  </label>

                  <label style={{ fontSize: '0.75rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '1.2rem' }}>
                    <input
                      type="checkbox"
                      checked={tieneEncabezado}
                      onChange={(e) => setTieneEncabezado(e.target.checked)}
                    />
                    Tiene título
                  </label>
                </div>
              )}

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', fontSize: '0.75rem', borderCollapse: 'collapse' }}>
                  <tbody>
                    {filasMuestra.map((fila, fIdx) => (
                      <tr key={fIdx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                        {fila.map((celda, cIdx) => (
                          <td key={cIdx} style={{ padding: '0.3rem 0.5rem', whiteSpace: 'nowrap' }}>
                            {celda || '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div
          style={{
            padding: '1rem 1.25rem',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem',
            background: '#fafafa',
          }}
        >
          <button type="button" className="btn-secondary" onClick={onCerrar}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={lineas.length === 0}
            onClick={manejarGuardar}
          >
            <Check size={16} />
            <span>Cargar {lineas.length} partidas</span>
          </button>
        </div>
      </div>
    </div>
  );
};
