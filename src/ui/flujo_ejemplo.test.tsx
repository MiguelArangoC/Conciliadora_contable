// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import App from '../App';

afterEach(cleanup);

describe('Flujo de ejemplo en la interfaz', () => {
  it('carga datos de ejemplo, analiza y muestra no emparejados', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Cargar Datos de Ejemplo/i }));
    expect(screen.getByText(/Hay datos cargados/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Analizar$/ }));
    expect(screen.getByText(/Cuadre Verificado/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /No emparejados/i }));
    expect(screen.getByText(/Partidas No Emparejadas/)).toBeTruthy();
    const tablaPendientes = screen.getByRole('table');
    expect(within(tablaPendientes).getAllByText('Probable Cargo Bancario').length).toBeGreaterThan(0);
  });
});
