import React from 'react';
import { useApp } from '../../estado/AppContext';
import {
  FileSpreadsheet,
  AlertCircle,
  Settings,
  Play,
  RotateCcw,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const { estado, dispatch } = useApp();

  const totalPendientes = estado.resultado
    ? estado.resultado.pendientesAuxiliar.length + estado.resultado.pendientesExtracto.length
    : 0;

  const tieneDatos =
    estado.partidasAuxiliarRaw.length > 0 || estado.partidasExtractoRaw.length > 0;

  return (
    <header className="navbar">
      <div className="navbar-brand">
        <FileSpreadsheet size={24} color="#0284c7" />
        <span>Conciliadora Contable</span>
      </div>

      <nav className="navbar-nav">
        <button
          type="button"
          className={`nav-button ${estado.pantallaActiva === 'conciliacion' ? 'active' : ''}`}
          onClick={() => dispatch({ type: 'CAMBIAR_PANTALLA', payload: 'conciliacion' })}
        >
          <FileSpreadsheet size={16} />
          <span>Conciliación</span>
        </button>

        <button
          type="button"
          className={`nav-button ${estado.pantallaActiva === 'no_emparejados' ? 'active' : ''}`}
          onClick={() => dispatch({ type: 'CAMBIAR_PANTALLA', payload: 'no_emparejados' })}
        >
          <AlertCircle size={16} />
          <span>No emparejados</span>
          {totalPendientes > 0 && (
            <span
              style={{
                backgroundColor: '#ef4444',
                color: 'white',
                fontSize: '0.7rem',
                padding: '0.1rem 0.45rem',
                borderRadius: '9999px',
                fontWeight: 700,
              }}
            >
              {totalPendientes}
            </span>
          )}
        </button>

        <button
          type="button"
          className={`nav-button ${estado.pantallaActiva === 'ajustes' ? 'active' : ''}`}
          onClick={() => dispatch({ type: 'CAMBIAR_PANTALLA', payload: 'ajustes' })}
        >
          <Settings size={16} />
          <span>Ajustes</span>
        </button>
      </nav>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        {tieneDatos && (
          <button
            type="button"
            className="btn-secondary"
            title="Limpiar todas las listas"
            onClick={() => dispatch({ type: 'LIMPIAR_TODO' })}
          >
            <RotateCcw size={14} />
            <span>Limpiar</span>
          </button>
        )}

        <button
          type="button"
          className="btn-primary"
          disabled={!tieneDatos}
          onClick={() => dispatch({ type: 'ANALIZAR' })}
        >
          <Play size={16} fill="white" />
          <span>Analizar</span>
        </button>
      </div>
    </header>
  );
};
