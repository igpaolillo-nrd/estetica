import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@/lib/supabase/database.types';
import { ordenarRecientes, type ClientaReciente } from './recientes';

/**
 * CRUD pragmático para catálogos (servicios, premios) y búsqueda de clientas.
 *
 * Este código NO pasa por el hexágono: son operaciones de lectura/escritura
 * directas, con la menor ceremonia posible. Se mantiene bajo acoplamiento
 * separando el acceso a datos de la UI.
 */
export class CatalogoRepository {
  constructor(private readonly db: SupabaseClient<Database>) {}

  // --- Servicios ---

  async listarServicios() {
    const { data, error } = await this.db
      .from('servicios')
      .select('*')
      .eq('activo', true)
      .order('nombre', { ascending: true });

    if (error) throw new Error(`Error listando servicios: ${error.message}`);
    return data ?? [];
  }

  async obtenerServicio(id: string) {
    const { data, error } = await this.db
      .from('servicios')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw new Error(`Error obteniendo servicio: ${error.message}`);
    return data;
  }

  async crearServicio(input: { nombre: string; puntos_default: number }) {
    const { data, error } = await this.db
      .from('servicios')
      .insert(input)
      .select()
      .single();

    if (error) throw new Error(`Error creando servicio: ${error.message}`);
    return data;
  }

  async actualizarServicio(
    id: string,
    input: Partial<{ nombre: string; puntos_default: number; activo: boolean }>
  ) {
    const { data, error } = await this.db
      .from('servicios')
      .update({ ...input, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) throw new Error(`Error actualizando servicio: ${error.message}`);
    return data;
  }

  async eliminarServicio(id: string) {
    // Soft-delete: nunca hard-delete si está referenciado.
    return this.actualizarServicio(id, { activo: false });
  }

  // --- Premios ---

  async listarPremios() {
    const { data, error } = await this.db
      .from('premios')
      .select('*')
      .eq('activo', true)
      .order('nombre', { ascending: true });

    if (error) throw new Error(`Error listando premios: ${error.message}`);
    return data ?? [];
  }

  async obtenerPremio(id: string) {
    const { data, error } = await this.db
      .from('premios')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw new Error(`Error obteniendo premio: ${error.message}`);
    return data;
  }

  async crearPremio(input: { nombre: string; costo_puntos: number }) {
    const { data, error } = await this.db
      .from('premios')
      .insert(input)
      .select()
      .single();

    if (error) throw new Error(`Error creando premio: ${error.message}`);
    return data;
  }

  async actualizarPremio(
    id: string,
    input: Partial<{ nombre: string; costo_puntos: number; activo: boolean }>
  ) {
    const { data, error } = await this.db
      .from('premios')
      .update({ ...input, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) throw new Error(`Error actualizando premio: ${error.message}`);
    return data;
  }

  async eliminarPremio(id: string) {
    return this.actualizarPremio(id, { activo: false });
  }

  // --- Clientas ---

  async buscarClientasPorNombre(parcial: string, limite: number = 10) {
    const normalizado = parcial.trim();
    if (!normalizado) return [];

    // RPC parametrizada: nombre (f_unaccent, índice GIN) y teléfono.
    // El texto no se interpola en un filtro .or() de PostgREST.
    const { data, error } = await this.db.rpc('buscar_clientas', {
      p_parcial: normalizado,
      p_limite: limite,
    });

    if (error) throw new Error(`Error buscando clientas: ${error.message}`);
    return data ?? [];
  }

  async crearCliente(input: {
    nombre: string;
    telefono: string;
    barrio: string | null;
    cumple_dia: number | null;
    cumple_mes: number | null;
    tipo_piel: string | null;
    email: string | null;
  }) {
    const { data, error } = await this.db
      .from('clientes')
      .insert(input)
      .select()
      .single();

    if (error) throw new Error(`Error creando clienta: ${error.message}`);
    return data;
  }

  async obtenerCliente(id: string) {
    const { data, error } = await this.db
      .from('clientes')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw new Error(`Error obteniendo clienta: ${error.message}`);
    return data;
  }

  /**
   * Inicio del mostrador. No trae `nota`.
   * Visitas más nuevas primero (una por clienta) y, si faltan, altas recientes.
   */
  async listarClientasRecientes(limite = 8): Promise<ClientaReciente[]> {
    const tope = Math.min(Math.max(limite, 1), 20);

    const { data: visitas, error } = await this.db
      .from('visitas')
      .select('cliente_id, created_at')
      .order('created_at', { ascending: false })
      .limit(tope * 5);

    if (error) throw new Error(`Error listando visitas recientes: ${error.message}`);

    const { data: altas, error: errorAltas } = await this.db
      .from('clientes')
      .select('id, nombre, telefono')
      .order('created_at', { ascending: false })
      .limit(tope);

    if (errorAltas) throw new Error(`Error listando clientas recientes: ${errorAltas.message}`);

    const idsVisita = Array.from(new Set((visitas ?? []).map((v) => v.cliente_id)));
    let deVisitas: { id: string; nombre: string; telefono: string }[] = [];
    if (idsVisita.length > 0) {
      const { data, error: errorClientas } = await this.db
        .from('clientes')
        .select('id, nombre, telefono')
        .in('id', idsVisita);
      if (errorClientas) throw new Error(`Error listando clientas recientes: ${errorClientas.message}`);
      deVisitas = data ?? [];
    }

    return ordenarRecientes(
      (visitas ?? []).map((v) => ({ clienteId: v.cliente_id, cuando: v.created_at })),
      deVisitas,
      altas ?? [],
      tope
    );
  }
}
