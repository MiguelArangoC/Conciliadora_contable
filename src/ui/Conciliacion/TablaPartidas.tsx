import React from 'react';
import { OrigenPartida, ParejaConciliada, PartidaInvalida, PartidaPendiente, PartidaRaw } from '../../motor/tipos';
import { useApp } from '../../estado/AppContext';
import { Check, Clock, AlertCircle, Upload } from 'lucide-react';

interface TablaPartidasProps {
  readonly origen: OrigenPartida;
  readonly titulo: string;
  readonly partidasRaw: readonly PartidaRaw[];
  readonly parejas: readonly ParejaConciliada[];
  readonly pendientes: readonly PartidaPendiente[];
  readonly invalidas: readonly PartidaInvalida[];
  readonly partidaSeleccionadaId?: string;
  readonly onSeleccionarPartida: (id: string) => void;
  readonly onAbrirPegar: () => void;
  readonly onAbrirArchivo: () => void;
  readonly onLimpiar: () => void;
}

export const TablaPartidas: React.FC<TablaPartidasProps> = ({
  origen,
  titulo,
  partidasRaw,
  parejas,
  pendientes,
  invalidas,
  partidaSeleccionadaId,
  onSeleccionarPartida,
  onAbrirPegar,
  onAbrirArchivo,
  onLimpiar,
}) => {
  const { estado } = useApp();

  // Mapeos rápidos para identificar estado de cada fila
  const parejaPorPartidaId = new Map<string, ParejaConciliada>();
  for (const p of parejas) {
    parejaPorPartidaId.set(p.partidaAuxiliar.id, p);
    parejaPorPartidaId.set(p.partidaExtracto.id, p);
  }

  const pendientePorPartidaId = new Map<string, PartidaPendiente>();
  for (const p of pendientes) {
    pendientePorPartidaId.set(p.partida.id, p);
  }

  const invalidaPorId = new Map<string, PartidaInvalida>();
  for (const inv of invalidas) {
    invalidaPorId.set(inv.id, inv);
  }

  // Identificar si la fila seleccionada corresponde a esta tabla o a su pareja
  const parejaSeleccionada = partidaSeleccionadaId
    ? parejaPorPartidaId.get(partidaSeleccionadaId)
    : undefined;

  const idRelacionadoResaltado = parejaSeleccionada
    ? origen === 'auxiliar'
      ? parejaSeleccionada.partidaAuxiliar.id
      : parejaSeleccionada.partidaExtracto.id
    : partidaSeleccionadaId;

  return (
    <div className="columna-panel">
      <div className="columna-header">
        <div>
          <div className="columna-titulo">{titulo}</div>
          <span className="columna-conteo">
            {partidasRaw.length} {partidasRaw.length === 1 ? 'partida' : 'partidas'}
          </span>
        </div>
        <div className="columna-acciones">
          <button type="button" className="btn-secondary" onClick={onAbrirArchivo}>
            <Upload size={14} />
            <span>Subir Excel</span>
          </button>
          <button type="button" className="btn-secondary" onClick={onAbrirPegar}>
            Pegar datos
          </button>
          {partidasRaw.length > 0 && (
            <button type="button" className="btn-danger" onClick={onLimpiar} title="Limpiar lista">
              Limpiar
            </button>
          )}
        </div>
      </div>

      {partidasRaw.length === 0 ? (
        <div style={{ padding: '3rem 1.5rem', textAlign: 'center', color: '#64748b' }}>
          <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>No hay datos cargados</p>
          <p style={{ fontSize: '0.85rem', marginBottom: '1.25rem' }}>
            Sube un archivo Excel (.xlsx / .csv) o pega las celdas directamente desde Excel.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem' }}>
            <button type="button" className="btn-primary" onClick={onAbrirArchivo}>
              <Upload size={15} />
              <span>Subir Excel / CSV</span>
            </button>
            <button type="button" className="btn-secondary" onClick={onAbrirPegar}>
              Pegar datos
            </button>
          </div>
        </div>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla-datos">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>#</th>
                <th style={{ width: '100px' }}>Estado</th>
                <th style={{ width: '100px' }}>Fecha</th>
                <th style={{ width: '120px', textAlign: 'right' }}>Valor</th>
                <th>Descripción</th>
              </tr>
            </thead>
            <tbody>
              {partidasRaw.map((raw) => {
                const pareja = parejaPorPartidaId.get(raw.id);
                const pendiente = pendientePorPartidaId.get(raw.id);
                const invalida = invalidaPorId.get(raw.id);

                const esConciliada = !!pareja;
                const esPendiente = !!pendiente;
                const esInvalida = !!invalida;
                const esResaltada = raw.id === idRelacionadoResaltado;

                let claseFila = '';
                if (esResaltada) {
                  claseFila = 'fila-seleccionada';
                } else if (esConciliada) {
                  claseFila = 'fila-conciliada';
                } else if (esPendiente) {
                  claseFila = 'fila-pendiente';
                } else if (esInvalida) {
                  claseFila = 'fila-invalida';
                }

                return (
                  <tr
                    key={raw.id}
                    className={claseFila}
                    onClick={() => onSeleccionarPartida(raw.id)}
                    tabIndex={0}
                    role="row"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSeleccionarPartida(raw.id);
                      }
                    }}
                  >
                    <td style={{ color: '#94a3b8', fontSize: '0.75rem' }}>{raw.filaOrigen}</td>
                    <td>
                      {esConciliada && (
                        <span className="badge badge-conciliado" title="Conciliado 1 a 1">
                          <Check size={12} /> OK
                        </span>
                      )}
                      {esPendiente && (
                        <span className="badge badge-pendiente" title="Pendiente de conciliar">
                          <Clock size={12} /> Pend.
                        </span>
                      )}
                      {esInvalida && (
                        <span
                          className="badge badge-invalido"
                          title={invalida?.motivoInvalidez ?? 'Dato inválido'}
                        >
                          <AlertCircle size={12} /> Inválido
                        </span>
                      )}
                      {!estado.resultado && <span style={{ color: '#94a3b8' }}>—</span>}
                    </td>
                    <td>{raw.fechaRaw || '—'}</td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>{raw.valorRaw || '—'}</td>
                    <td style={{ color: '#334155' }}>
                      {raw.descripcionRaw || '—'}
                      {invalida && (
                        <div style={{ color: '#b45309', fontSize: '0.75rem', marginTop: '0.2rem' }}>
                          ⚠️ {invalida.motivoInvalidez}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
