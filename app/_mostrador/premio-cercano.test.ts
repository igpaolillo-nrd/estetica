import { describe, it, expect } from 'vitest';
import { premioEnVista } from './premio-cercano';

describe('premioEnVista', () => {
  const premios = [
    { nombre: 'Mascarilla', costo_puntos: 30 },
    { nombre: 'Corte', costo_puntos: 80 },
  ];

  it('sin premios no muestra nada', () => {
    expect(premioEnVista(40, [])).toBeNull();
  });

  it('si no alcanza, sigue al premio más barato', () => {
    expect(premioEnVista(10, premios)).toEqual({
      nombre: 'Mascarilla',
      costo: 30,
      faltan: 20,
      porcentaje: 33,
      alcanza: false,
    });
  });

  it('si alcanza uno, muestra ese', () => {
    expect(premioEnVista(40, premios)).toMatchObject({
      nombre: 'Mascarilla',
      alcanza: true,
      faltan: 0,
      porcentaje: 100,
    });
  });

  it('si alcanza varios, muestra el de mayor costo', () => {
    expect(premioEnVista(80, premios)).toMatchObject({ nombre: 'Corte', alcanza: true, porcentaje: 100 });
  });

  it('con saldo negativo la barra queda en cero y el faltante suma la deuda', () => {
    expect(premioEnVista(-20, premios)).toMatchObject({
      nombre: 'Mascarilla',
      faltan: 50,
      porcentaje: 0,
      alcanza: false,
    });
  });
});
