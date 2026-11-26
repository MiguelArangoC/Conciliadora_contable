import { describe, it, expect } from 'vitest';
import { formatearCentavosACOP } from './formato';

describe('formatearCentavosACOP', () => {
  it('siempre muestra centavos cuando incluirDecimales es verdadero', () => {
    expect(formatearCentavosACOP(150000000)).toBe('$ 1.500.000,00');
    expect(formatearCentavosACOP(-12450)).toBe('-$ 124,50');
  });
});
