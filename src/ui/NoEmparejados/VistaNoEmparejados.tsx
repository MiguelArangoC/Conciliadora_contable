import React, { useState } from 'react';
import { useApp } from '../../estado/AppContext';
import { TipoSugerencia } from '../../motor/tipos';
import { formatearCentavosACOP } from '../formato';
import { formatearEtiquetaFila } from '../../motor/utilidades';
import { exportarPendientesACSV, exportarPendientesAXLSX } from '../exportador';
import { Download, FileSpreadsheet, Filter, AlertCircle, Info } from 'lucide-react';

export const VistaNoEmparejados: React.FC = () => {
  const { estado } = useApp();
  const [filtroOrigen, setFiltroOrigen] = useState<'todos' | 'auxiliar' | 'extracto'>('todos');
  const [filtroTipo, setFiltroTipo] = useState<string>('todos');

  const todosLosPendientes = [
    ...(estado.resultado?.pendientesAuxiliar ?? []),
    ...(estado.resultado?.pendientesExtracto ?? []),
  ];

  const pendientesFiltrados = todosLosPendientes.filter((item) => {
    if (filtroOrigen !== 'todos' && item.partida.origen !== filtroOrigen) {
      return false;
    }
    if (filtroTipo !== 'todos' && item.sugerencia.tipo !== filtroTipo) {
      return false;
    }
    return true;
  });

  const obtenerEtiquetaSugerencia = (tipo: TipoSugerencia) => {
    switch (tipo) {
      case 'probable_cargo_bancario':
        return { texto: 'Probable Cargo Bancario', badgeClase: 'badge-pendiente' };
      case 'fuera_de_tolerancia':
        return { texto: 'Coincidencia Fuera de Tolerancia', badgeClase: 'badge-invalido' };
      case 'combinacion_uno_a_varios':
        return { texto: 'Posible Combinación (1 a Varios)', badgeClase: 'badge-cuadre-ok' };
      case 'sin_sugerencia':
      default:
        return { texto: 'Sin Sugerencia', badgeClase: '' };
    }
  };

  return (
    <div className="pantalla-contenedor">
      <div className="pantalla-header">
        <div>
          <h2 className="pantalla-titulo">Partidas No Emparejadas</h2>
          <p style={{ color: '#64748b', fontSize: '0.9rem', marginTop: '0.2rem' }}>
            Revisa las diferencias detectadas y las sugerencias analíticas de compensación.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            type="button"
            className="btn-secondary"
            disabled={todosLosPendientes.length === 0}
            onClick={() => exportarPendientesACSV(pendientesFiltrados)}
            title="Descargar tabla en formato CSV con acentos UTF-8"
          >
            <Download size={15} />
            <span>Exportar CSV</span>
          </button>

          <button
            type="button"
            className="btn-primary"
            disabled={todosLosPendientes.length === 0}
            onClick={() => {
              void exportarPendientesAXLSX(todosLosPendientes, estado.resultado).catch(() => {
                window.alert('No se pudo generar el archivo Excel.');
              });
            }}
            title="Descargar informe completo en Excel (.xlsx)"
          >
            <FileSpreadsheet size={15} />
            <span>Exportar Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      <div className="filtros-barra">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#64748b', fontSize: '0.85rem' }}>
          <Filter size={15} />
          <span style={{ fontWeight: 600 }}>Filtrar por:</span>
        </div>

        <select
          className="filtro-select"
          value={filtroOrigen}
          onChange={(e) => setFiltroOrigen(e.target.value as 'todos' | 'auxiliar' | 'extracto')}
        >
          <option value="todos">Todos los orígenes</option>
          <option value="auxiliar">Solo Auxiliar Contable</option>
          <option value="extracto">Solo Extracto Bancario</option>
        </select>

        <select
          className="filtro-select"
          value={filtroTipo}
          onChange={(e) => setFiltroTipo(e.target.value)}
        >
          <option value="todos">Todos los tipos de sugerencia</option>
          <option value="probable_cargo_bancario">Probable Cargo Bancario (S3)</option>
          <option value="fuera_de_tolerancia">Coincidencia Fuera de Tolerancia</option>
          <option value="combinacion_uno_a_varios">Posible Combinación (S2)</option>
          <option value="sin_sugerencia">Sin sugerencia</option>
        </select>

        <span style={{ marginLeft: 'auto', fontSize: '0.85rem', color: '#64748b' }}>
          Mostrando {pendientesFiltrados.length} de {todosLosPendientes.length} pendientes
        </span>
      </div>

      {!estado.resultado ? (
        <div
          style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            padding: '3rem 1.5rem',
            textAlign: 'center',
            color: '#64748b',
          }}
        >
          <AlertCircle size={32} style={{ margin: '0 auto 0.75rem auto', color: '#94a3b8' }} />
          <p style={{ fontWeight: 600, fontSize: '1rem', color: '#334155' }}>
            Aún no se ha ejecutado el análisis
          </p>
          <p style={{ fontSize: '0.85rem', marginTop: '0.35rem' }}>
            Carga tus listas en la pestaña de Conciliación y pulsa el botón "Analizar".
          </p>
        </div>
      ) : pendientesFiltrados.length === 0 ? (
        <div
          style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            padding: '3rem 1.5rem',
            textAlign: 'center',
            color: '#64748b',
          }}
        >
          <p style={{ fontWeight: 600, fontSize: '1.05rem', color: '#065f46' }}>
            🎉 No hay partidas pendientes con los filtros seleccionados
          </p>
          <p style={{ fontSize: '0.85rem', marginTop: '0.35rem' }}>
            Todo el movimiento ha sido conciliado o coincide con los filtros aplicados.
          </p>
        </div>
      ) : (
        <div
          style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            overflow: 'hidden',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <table className="tabla-datos">
            <thead>
              <tr>
                <th style={{ width: '70px' }}>Fila</th>
                <th style={{ width: '110px' }}>Origen</th>
                <th style={{ width: '100px' }}>Fecha</th>
                <th style={{ width: '140px', textAlign: 'right' }}>Valor</th>
                <th style={{ width: '220px' }}>Descripción</th>
                <th style={{ width: '200px' }}>Tipo Sugerencia</th>
                <th>Detalle Analítico</th>
              </tr>
            </thead>
            <tbody>
              {pendientesFiltrados.map((item, idx) => {
                const infoSugerencia = obtenerEtiquetaSugerencia(item.sugerencia.tipo);
                const etiquetaFila = formatearEtiquetaFila(
                  item.partida.origen,
                  item.partida.filaOrigen
                );

                return (
                  <tr key={`${item.partida.id}-${idx}`}>
                    <td style={{ fontWeight: 700, color: '#64748b', fontSize: '0.8rem' }}>
                      {etiquetaFila}
                    </td>
                    <td>
                      <span
                        style={{
                          fontWeight: 600,
                          fontSize: '0.8rem',
                          color: item.partida.origen === 'auxiliar' ? '#0369a1' : '#475569',
                        }}
                      >
                        {item.partida.origen === 'auxiliar' ? 'Auxiliar' : 'Extracto'}
                      </span>
                    </td>
                    <td>{item.partida.fechaTexto}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: '#991b1b' }}>
                      {formatearCentavosACOP(item.partida.valorComparacionCentavos)}
                    </td>
                    <td style={{ color: '#334155' }}>{item.partida.descripcion || '—'}</td>
                    <td>
                      <span className={`badge ${infoSugerencia.badgeClase}`}>
                        {infoSugerencia.texto}
                      </span>
                    </td>
                    <td style={{ color: '#475569', fontSize: '0.85rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <Info size={14} color="#64748b" />
                        <span>{item.sugerencia.descripcion}</span>
                      </div>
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
