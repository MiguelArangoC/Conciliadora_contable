import React, { createContext, useContext, useReducer } from 'react';
import {
  EstadoAplicacion,
  AccionEstado,
  reducirEstado,
  ESTADO_INICIAL,
  cargarConfiguracionGuardada,
} from './store';

interface ContextoAplicacion {
  estado: EstadoAplicacion;
  dispatch: React.Dispatch<AccionEstado>;
}

const AppContext = createContext<ContextoAplicacion | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [estado, dispatch] = useReducer(reducirEstado, ESTADO_INICIAL, (inicial) => {
    return {
      ...inicial,
      configuracion: cargarConfiguracionGuardada(),
    };
  });

  return <AppContext.Provider value={{ estado, dispatch }}>{children}</AppContext.Provider>;
};

export function useApp(): ContextoAplicacion {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp debe ser utilizado dentro de un AppProvider');
  }
  return context;
}
