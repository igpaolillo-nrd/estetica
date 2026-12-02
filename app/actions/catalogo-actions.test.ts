import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Validación y cableado del catálogo. La persistencia real la cubre el
 * repositorio; acá se prueba que la action no acepte basura y que el
 * soft-delete no borre la fila.
 */

const estado = vi.hoisted(() => ({
  operadorId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' as string | null,
  servicios: [] as { id: string; nombre: string; puntos_default: number; activo: boolean }[],
  premios: [] as { id: string; nombre: string; costo_puntos: number; activo: boolean }[],
  recientes: [] as {
    id: string;
    nombre: string;
    telefono: string;
    ultimaVisita: string | null;
  }[],
  creado: null as null | Record<string, unknown>,
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

vi.mock('./contexto', async () => {
  const { SesionRequerida } = await import('./resultado');
  return {
    contextoOperadora: async () => {
      if (!estado.operadorId) throw new SesionRequerida();
      return { db: {}, operadorId: estado.operadorId };
    },
  };
});

vi.mock('@/adapters/driven/catalogo-repository', () => ({
  CatalogoRepository: class {
    async crearServicio(input: { nombre: string; puntos_default: number }) {
      const row = { id: `s-${estado.servicios.length + 1}`, activo: true, ...input };
      estado.servicios.push(row);
      return row;
    }
    async actualizarServicio(
      id: string,
      input: Partial<{ nombre: string; puntos_default: number; activo: boolean }>
    ) {
      const row = estado.servicios.find((s) => s.id === id);
      if (!row) throw new Error('no está');
      Object.assign(row, input);
      return row;
    }
    async eliminarServicio(id: string) {
      return this.actualizarServicio(id, { activo: false });
    }
    async crearPremio(input: { nombre: string; costo_puntos: number }) {
      const row = { id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', activo: true, ...input };
      estado.premios.push(row);
      return row;
    }
    async actualizarPremio(
      id: string,
      input: Partial<{ nombre: string; costo_puntos: number; activo: boolean }>
    ) {
      const row = estado.premios.find((p) => p.id === id);
      if (!row) throw new Error('no está');
      Object.assign(row, input);
      return row;
    }
    async eliminarPremio(id: string) {
      return this.actualizarPremio(id, { activo: false });
    }
    async listarClientasRecientes() {
      return estado.recientes;
    }
    async crearCliente(input: Record<string, unknown>) {
      estado.creado = input;
      return { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', ...input };
    }
  },
}));

import {
  crearServicioAction,
  actualizarServicioAction,
  eliminarServicioAction,
  crearPremioAction,
  eliminarPremioAction,
  listarClientasRecientesAction,
  crearClienteAction,
} from './catalogo-actions';

const SERVICIO = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

function datos(campos: Record<string, string>) {
  const form = new FormData();
  for (const [k, v] of Object.entries(campos)) form.set(k, v);
  return form;
}

beforeEach(() => {
  estado.operadorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  estado.servicios = [];
  estado.premios = [];
  estado.recientes = [];
  estado.creado = null;
});

describe('catálogo de servicios y premios', () => {
  it('crea un servicio y un premio con nombre y puntos', async () => {
    const servicio = await crearServicioAction(datos({ nombre: '  Limpieza  facial ', puntos: '40' }));
    const premio = await crearPremioAction(datos({ nombre: 'Mascarilla', puntos: '80' }));
    expect(servicio).toEqual({ ok: true, data: { id: 's-1', nombre: 'Limpieza facial', puntos_default: 40 } });
    expect(premio).toEqual({
      ok: true,
      data: { id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', nombre: 'Mascarilla', costo_puntos: 80 },
    });
  });

  it('rechaza nombre corto, puntos vacíos, negativos y decimales', async () => {
    expect(await crearServicioAction(datos({ nombre: 'A', puntos: '10' }))).toMatchObject({
      ok: false,
      error: 'Escribí el nombre.',
    });
    expect(await crearServicioAction(datos({ nombre: 'Corte', puntos: '' }))).toMatchObject({
      ok: false,
      error: 'Escribí los puntos, solo números.',
    });
    expect(await crearPremioAction(datos({ nombre: 'Corte', puntos: '-5' }))).toMatchObject({ ok: false });
    expect(await crearPremioAction(datos({ nombre: 'Corte', puntos: '1.5' }))).toMatchObject({ ok: false });
  });

  it('edita y saca de la lista sin borrar la fila', async () => {
    estado.servicios = [{ id: SERVICIO, nombre: 'Corte', puntos_default: 10, activo: true }];
    const editado = await actualizarServicioAction(SERVICIO, datos({ nombre: 'Corte color', puntos: '25' }));
    expect(editado).toMatchObject({ ok: true, data: { nombre: 'Corte color', puntos_default: 25 } });

    const sacado = await eliminarServicioAction(SERVICIO);
    expect(sacado).toEqual({ ok: true, data: { id: SERVICIO } });
    expect(estado.servicios[0].activo).toBe(false);
    expect(estado.servicios).toHaveLength(1);
  });

  it('sacar un premio también es soft-delete', async () => {
    const creado = await crearPremioAction(datos({ nombre: 'Esmalte', puntos: '15' }));
    expect(creado.ok).toBe(true);
    if (!creado.ok) return;
    const sacado = await eliminarPremioAction(creado.data.id);
    expect(sacado.ok).toBe(true);
    expect(estado.premios[0].activo).toBe(false);
  });

  it('sin sesión no escribe', async () => {
    estado.operadorId = null;
    const r = await crearServicioAction(datos({ nombre: 'Corte', puntos: '10' }));
    expect(r).toMatchObject({ ok: false, error: 'Tenés que iniciar sesión de nuevo.' });
    expect(estado.servicios).toHaveLength(0);
  });

  it('devuelve las recientes tal cual las armó el repositorio, sin nota', async () => {
    estado.recientes = [
      { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', nombre: 'Ana', telefono: '111', ultimaVisita: null },
    ];
    const r = await listarClientasRecientesAction();
    expect(r).toEqual({ ok: true, data: estado.recientes });
    expect(JSON.stringify(r)).not.toContain('nota');
    expect(JSON.stringify(r)).not.toContain('dni');
  });
});

describe('alta de clienta', () => {
  it('guarda barrio, cumpleaños, piel y email, y no pide DNI', async () => {
    const r = await crearClienteAction(
      datos({
        nombre: 'Ana López',
        telefono: '11 5555-0101',
        barrio: ' Palermo ',
        tipo_piel: 'mixta',
        email: 'Ana@Ejemplo.com',
        cumple_dia: '15',
        cumple_mes: '3',
      })
    );
    expect(r.ok).toBe(true);
    expect(estado.creado).toEqual({
      nombre: 'Ana López',
      telefono: '1155550101',
      barrio: 'Palermo',
      tipo_piel: 'mixta',
      email: 'ana@ejemplo.com',
      cumple_dia: 15,
      cumple_mes: 3,
    });
    expect(JSON.stringify(r)).not.toContain('dni');
  });

  it('rechaza cumpleaños a medias, el 31 de febrero y un email mal escrito', async () => {
    const base = { nombre: 'Ana López', telefono: '1155550101' };
    expect(await crearClienteAction(datos({ ...base, cumple_dia: '15' }))).toMatchObject({
      ok: false,
      error: 'Revisá el cumpleaños (día y mes).',
    });
    expect(await crearClienteAction(datos({ ...base, cumple_dia: '31', cumple_mes: '2' }))).toMatchObject({
      ok: false,
      error: 'Revisá el cumpleaños (día y mes).',
    });
    expect(await crearClienteAction(datos({ ...base, cumple_dia: '29', cumple_mes: '2' }))).toMatchObject({
      ok: true,
    });
    expect(await crearClienteAction(datos({ ...base, email: 'ana@' }))).toMatchObject({
      ok: false,
      error: 'Revisá el email.',
    });
  });
});
