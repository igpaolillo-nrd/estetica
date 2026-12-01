import { describe, it, expect } from 'vitest';
import { ordenarRecientes } from './recientes';

const ana = { id: 'a', nombre: 'Ana', telefono: '111', dni: null };
const bea = { id: 'b', nombre: 'Bea', telefono: '222', dni: '30111222' };
const clo = { id: 'c', nombre: 'Clo', telefono: '333', dni: null };

describe('ordenarRecientes', () => {
  it('pone primero la visita más nueva y no repite a la clienta', () => {
    const lista = ordenarRecientes(
      [
        { clienteId: 'a', cuando: '2026-11-30T18:00:00Z' },
        { clienteId: 'a', cuando: '2026-11-01T18:00:00Z' },
        { clienteId: 'b', cuando: '2026-11-20T18:00:00Z' },
      ],
      [ana, bea],
      [clo, ana],
      8
    );

    expect(lista.map((c) => c.id)).toEqual(['a', 'b', 'c']);
    expect(lista[0].ultimaVisita).toBe('2026-11-30T18:00:00Z');
    expect(lista[2].ultimaVisita).toBeNull();
  });

  it('no completa con altas si las visitas ya llenan el tope', () => {
    const lista = ordenarRecientes(
      [
        { clienteId: 'a', cuando: '2026-11-30T18:00:00Z' },
        { clienteId: 'b', cuando: '2026-11-20T18:00:00Z' },
      ],
      [ana, bea],
      [clo],
      2
    );
    expect(lista.map((c) => c.id)).toEqual(['a', 'b']);
  });

  it('ignora una visita cuya clienta no está y arranca por las altas si no hay visitas', () => {
    const lista = ordenarRecientes([{ clienteId: 'z', cuando: '2026-11-30T18:00:00Z' }], [], [clo], 8);
    expect(lista).toEqual([{ ...clo, ultimaVisita: null }]);
  });
});
