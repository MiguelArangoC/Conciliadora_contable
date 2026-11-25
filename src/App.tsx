import React from 'react';
import { AppProvider, useApp } from './estado/AppContext';
import { Navbar } from './ui/componentes/Navbar';
import { PanelResumen } from './ui/componentes/PanelResumen';
import { VistaConciliacion } from './ui/Conciliacion/VistaConciliacion';
import { VistaNoEmparejados } from './ui/NoEmparejados/VistaNoEmparejados';
import { VistaAjustes } from './ui/Ajustes/VistaAjustes';
import { Lock } from 'lucide-react';

const ContenidoPrincipal: React.FC = () => {
  const { estado } = useApp();

  return (
    <div className="app-container">
      <Navbar />
      <PanelResumen />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {estado.pantallaActiva === 'conciliacion' && <VistaConciliacion />}
        {estado.pantallaActiva === 'no_emparejados' && <VistaNoEmparejados />}
        {estado.pantallaActiva === 'ajustes' && <VistaAjustes />}
      </div>

      <footer
        style={{
          borderTop: '1px solid #e2e8f0',
          padding: '0.75rem 1.5rem',
          backgroundColor: '#ffffff',
          color: '#64748b',
          fontSize: '0.8rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Lock size={13} color="#059669" />
          <span>
            <strong>Privacidad garantizada (RNF-01):</strong> Todo el cálculo y análisis ocurre 100% en este navegador. Sus datos no se envían a ningún servidor.
          </span>
        </div>
        <span>Conciliadora Contable v1.0 • Colombia (COP)</span>
      </footer>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <ContenidoPrincipal />
    </AppProvider>
  );
};

export default App;
