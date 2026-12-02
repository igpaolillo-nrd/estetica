'use server';

/**
 * Server Actions para catálogos y búsqueda: CRUD pragmático.
 *
 * NO pasan por el hexágono. Son queries y mutaciones directas via CatalogoRepository.
 */

import { revalidatePath } from 'next/cache';
import { CatalogoRepository } from '@/adapters/driven/catalogo-repository';
import { contextoOperadora } from './contexto';
import { Resultado, ok, fallo, EntradaInvalida, uuid } from './resultado';

async function catalogoDeOperadora() {
  const { db } = await contextoOperadora();
  return new CatalogoRepository(db);
}

export type ClientaResumen = {
  id: string;
  nombre: string;
  telefono: string;
};

export type ClientaReciente = ClientaResumen & {
  /** ISO de la visita más nueva. Null si todavía no se la atendió. */
  ultimaVisita: string | null;
};

export type ServicioCatalogo = { id: string; nombre: string; puntos_default: number };
export type PremioCatalogo = { id: string; nombre: string; costo_puntos: number };

const NOMBRE_MAX = 80;
const PUNTOS_MAX = 100_000;

function nombreCatalogo(valor: FormDataEntryValue | null): string {
  const nombre = String(valor ?? '').trim().replace(/\s+/g, ' ');
  if (nombre.length < 2 || nombre.length > NOMBRE_MAX) {
    throw new EntradaInvalida('Escribí el nombre.');
  }
  return nombre;
}

function puntosCatalogo(valor: FormDataEntryValue | null): number {
  const texto = String(valor ?? '').trim();
  if (!/^\d+$/.test(texto)) throw new EntradaInvalida('Escribí los puntos, solo números.');
  const puntos = Number(texto);
  if (puntos > PUNTOS_MAX) throw new EntradaInvalida('Esos puntos son demasiados.');
  return puntos;
}

function revalidarCatalogo() {
  revalidatePath('/', 'layout');
}

function aResumen(c: { id: string; nombre: string; telefono: string }): ClientaResumen {
  return { id: c.id, nombre: c.nombre, telefono: c.telefono };
}

export async function listarServiciosAction(): Promise<Resultado<ServicioCatalogo[]>> {
  'use server';
  try {
    const servicios = await (await catalogoDeOperadora()).listarServicios();
    return ok(servicios.map((s) => ({ id: s.id, nombre: s.nombre, puntos_default: s.puntos_default })));
  } catch (e) {
    return fallo(e, 'listarServicios');
  }
}

export async function crearServicioAction(formData: FormData): Promise<Resultado<ServicioCatalogo>> {
  'use server';
  try {
    const nombre = nombreCatalogo(formData.get('nombre'));
    const puntos_default = puntosCatalogo(formData.get('puntos'));
    const servicio = await (await catalogoDeOperadora()).crearServicio({ nombre, puntos_default });
    revalidarCatalogo();
    return ok({ id: servicio.id, nombre: servicio.nombre, puntos_default: servicio.puntos_default });
  } catch (e) {
    return fallo(e, 'crearServicio');
  }
}

export async function actualizarServicioAction(
  id: string,
  formData: FormData
): Promise<Resultado<ServicioCatalogo>> {
  'use server';
  try {
    const servicioId = uuid(id, 'servicio');
    const nombre = nombreCatalogo(formData.get('nombre'));
    const puntos_default = puntosCatalogo(formData.get('puntos'));
    const servicio = await (await catalogoDeOperadora()).actualizarServicio(servicioId, {
      nombre,
      puntos_default,
    });
    revalidarCatalogo();
    return ok({ id: servicio.id, nombre: servicio.nombre, puntos_default: servicio.puntos_default });
  } catch (e) {
    return fallo(e, 'actualizarServicio');
  }
}

/** Soft-delete: la fila queda con activo = false. Las visitas viejas no cambian. */
export async function eliminarServicioAction(id: string): Promise<Resultado<{ id: string }>> {
  'use server';
  try {
    const servicioId = uuid(id, 'servicio');
    await (await catalogoDeOperadora()).eliminarServicio(servicioId);
    revalidarCatalogo();
    return ok({ id: servicioId });
  } catch (e) {
    return fallo(e, 'eliminarServicio');
  }
}

export async function listarPremiosAction(): Promise<Resultado<PremioCatalogo[]>> {
  'use server';
  try {
    const premios = await (await catalogoDeOperadora()).listarPremios();
    return ok(premios.map((p) => ({ id: p.id, nombre: p.nombre, costo_puntos: p.costo_puntos })));
  } catch (e) {
    return fallo(e, 'listarPremios');
  }
}

export async function crearPremioAction(formData: FormData): Promise<Resultado<PremioCatalogo>> {
  'use server';
  try {
    const nombre = nombreCatalogo(formData.get('nombre'));
    const costo_puntos = puntosCatalogo(formData.get('puntos'));
    const premio = await (await catalogoDeOperadora()).crearPremio({ nombre, costo_puntos });
    revalidarCatalogo();
    return ok({ id: premio.id, nombre: premio.nombre, costo_puntos: premio.costo_puntos });
  } catch (e) {
    return fallo(e, 'crearPremio');
  }
}

export async function actualizarPremioAction(
  id: string,
  formData: FormData
): Promise<Resultado<PremioCatalogo>> {
  'use server';
  try {
    const premioId = uuid(id, 'premio');
    const nombre = nombreCatalogo(formData.get('nombre'));
    const costo_puntos = puntosCatalogo(formData.get('puntos'));
    const premio = await (await catalogoDeOperadora()).actualizarPremio(premioId, { nombre, costo_puntos });
    revalidarCatalogo();
    return ok({ id: premio.id, nombre: premio.nombre, costo_puntos: premio.costo_puntos });
  } catch (e) {
    return fallo(e, 'actualizarPremio');
  }
}

/** Soft-delete: la fila queda con activo = false. Los canjes viejos no cambian. */
export async function eliminarPremioAction(id: string): Promise<Resultado<{ id: string }>> {
  'use server';
  try {
    const premioId = uuid(id, 'premio');
    await (await catalogoDeOperadora()).eliminarPremio(premioId);
    revalidarCatalogo();
    return ok({ id: premioId });
  } catch (e) {
    return fallo(e, 'eliminarPremio');
  }
}

/** Hasta 8: atendidas primero, después las altas que todavía no tuvieron visita. */
export async function listarClientasRecientesAction(): Promise<Resultado<ClientaReciente[]>> {
  'use server';
  try {
    const lista = await (await catalogoDeOperadora()).listarClientasRecientes(8);
    return ok(
      lista.map((c) => ({
        id: c.id,
        nombre: c.nombre,
        telefono: c.telefono,
        ultimaVisita: c.ultimaVisita,
      }))
    );
  } catch (e) {
    return fallo(e, 'listarClientasRecientes');
  }
}

/**
 * Búsqueda incremental por nombre (sin acentos) o teléfono.
 * Menos de 2 caracteres devuelve vacío para no traer media base por tecla.
 */
export async function buscarClientasAction(
  parcial: string
): Promise<Resultado<ClientaResumen[]>> {
  'use server';
  try {
    const texto = typeof parcial === 'string' ? parcial.trim().slice(0, 60) : '';
    if (texto.length < 2) return ok([]);
    const clientas = await (await catalogoDeOperadora()).buscarClientasPorNombre(texto, 10);
    return ok(clientas.map(aResumen));
  } catch (e) {
    return fallo(e, 'buscarClientas');
  }
}

/** Solo dígitos (y '+' inicial): la búsqueda por teléfono matchea aunque se tipee con espacios o guiones. */
function normalizarTelefono(valor: string): string {
  const t = valor.trim();
  return (t.startsWith('+') ? '+' : '') + t.replace(/\D/g, '');
}

const DIAS_DEL_MES = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function textoOpcional(valor: FormDataEntryValue | null, max: number, etiqueta: string): string | null {
  const texto = String(valor ?? '').trim().replace(/\s+/g, ' ');
  if (!texto) return null;
  if (texto.length > max) throw new EntradaInvalida(`${etiqueta} es demasiado largo.`);
  return texto;
}

function emailOpcional(valor: FormDataEntryValue | null): string | null {
  const email = String(valor ?? '').trim().toLowerCase();
  if (!email) return null;
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new EntradaInvalida('Revisá el email.');
  }
  return email;
}

/** Día y mes, los dos o ninguno. Febrero acepta 29: no guardamos el año. */
function cumpleOpcional(
  diaValor: FormDataEntryValue | null,
  mesValor: FormDataEntryValue | null
): { dia: number | null; mes: number | null } {
  const diaTexto = String(diaValor ?? '').trim();
  const mesTexto = String(mesValor ?? '').trim();
  if (!diaTexto && !mesTexto) return { dia: null, mes: null };
  if (!/^\d{1,2}$/.test(diaTexto) || !/^\d{1,2}$/.test(mesTexto)) {
    throw new EntradaInvalida('Revisá el cumpleaños (día y mes).');
  }
  const dia = Number(diaTexto);
  const mes = Number(mesTexto);
  const tope = DIAS_DEL_MES[mes] ?? 0;
  if (dia < 1 || dia > tope) throw new EntradaInvalida('Revisá el cumpleaños (día y mes).');
  return { dia, mes };
}

/**
 * Alta rápida en el mostrador. Nombre y teléfono obligatorios.
 * Barrio, cumpleaños (día y mes), tipo de piel y email son opcionales.
 */
export async function crearClienteAction(
  formData: FormData
): Promise<Resultado<ClientaResumen>> {
  'use server';
  try {
    const nombre = String(formData.get('nombre') ?? '').trim().replace(/\s+/g, ' ');
    if (nombre.length < 2 || nombre.length > 120) {
      throw new EntradaInvalida('Escribí el nombre de la clienta.');
    }

    const telefono = normalizarTelefono(String(formData.get('telefono') ?? ''));
    if (telefono.replace('+', '').length < 6 || telefono.length > 20) {
      throw new EntradaInvalida('Revisá el teléfono.');
    }

    const barrio = textoOpcional(formData.get('barrio'), 80, 'El barrio');
    const tipoPiel = textoOpcional(formData.get('tipo_piel'), 40, 'El tipo de piel');
    const email = emailOpcional(formData.get('email'));
    const cumple = cumpleOpcional(formData.get('cumple_dia'), formData.get('cumple_mes'));

    const clienta = await (await catalogoDeOperadora()).crearCliente({
      nombre,
      telefono,
      barrio,
      cumple_dia: cumple.dia,
      cumple_mes: cumple.mes,
      tipo_piel: tipoPiel,
      email,
    });
    revalidatePath('/clientas');
    return ok(aResumen(clienta));
  } catch (e) {
    return fallo(e, 'crearCliente');
  }
}
