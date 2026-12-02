'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import {
  buscarClientasAction,
  crearClienteAction,
  type ClientaReciente,
  type ClientaResumen,
} from '../actions/catalogo-actions';
import { cuando } from './formato';

const ESPERA_MS = 300;

type Busqueda =
  | { estado: 'inicial' }
  | { estado: 'buscando' }
  | { estado: 'listo'; clientas: ClientaResumen[] }
  | { estado: 'error'; mensaje: string };

/** Lo tipeado en la búsqueda precarga el campo que corresponde del alta. */
function precarga(texto: string): { nombre: string; telefono: string } {
  const t = texto.trim();
  const digitos = t.replace(/[\s.\-+]/g, '');
  if (/^\d+$/.test(digitos)) return { nombre: '', telefono: t };
  return { nombre: t, telefono: '' };
}

/** Buscador por nombre, teléfono o DNI, con las últimas clientas a la vista. */
export function BuscarClienta({
  recientes,
  errorRecientes,
  errorCatalogo,
  hayServicios,
  hayPremios,
}: {
  recientes: ClientaReciente[];
  errorRecientes: string | null;
  errorCatalogo: string | null;
  hayServicios: boolean;
  hayPremios: boolean;
}) {
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [busqueda, setBusqueda] = useState<Busqueda>({ estado: 'inicial' });
  const [alta, setAlta] = useState<ReturnType<typeof precarga> | null>(null);
  const ultima = useRef(0);

  useEffect(() => {
    const consulta = texto.trim();
    if (consulta.length < 2) {
      setBusqueda({ estado: 'inicial' });
      return;
    }
    setBusqueda({ estado: 'buscando' });
    const id = ++ultima.current;
    const timer = setTimeout(async () => {
      const r = await buscarClientasAction(consulta);
      if (id !== ultima.current) return; // llegó tarde: ya hay otra búsqueda
      setBusqueda(r.ok ? { estado: 'listo', clientas: r.data } : { estado: 'error', mensaje: r.error });
    }, ESPERA_MS);
    return () => clearTimeout(timer);
  }, [texto]);

  if (alta) {
    return (
      <AltaRapida
        inicial={alta}
        onCancelar={() => setAlta(null)}
        onCreada={(c) => router.push(`/clientas/${c.id}`)}
      />
    );
  }

  const mostrandoBusqueda = busqueda.estado !== 'inicial';

  return (
    <div className="pila">
      {errorCatalogo && (
        <p className="mensaje error" role="alert">
          {errorCatalogo}
        </p>
      )}
      {!errorCatalogo && !hayServicios && (
        <p className="mensaje aviso">Para anotar una visita, primero cargá un servicio.</p>
      )}
      {!errorCatalogo && hayServicios && !hayPremios && (
        <p className="mensaje aviso">Todavía no hay premios. Podés cargar uno cuando quieras.</p>
      )}

      <label className="campo">
        Buscar clienta
        <input
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Nombre o teléfono"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
        />
      </label>

      {busqueda.estado === 'buscando' && <p className="suave">Buscando…</p>}

      {busqueda.estado === 'error' && (
        <p className="mensaje error" role="alert">
          {busqueda.mensaje}
        </p>
      )}

      {busqueda.estado === 'listo' &&
        (busqueda.clientas.length === 0 ? (
          <p className="mensaje aviso">No encontramos a nadie con «{texto.trim()}».</p>
        ) : (
          <ul className="pila" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {busqueda.clientas.map((c) => (
              <li key={c.id}>
                <Link href={`/clientas/${c.id}`} className="opcion">
                  <span>
                    <span className="nombre">{c.nombre}</span>
                    <br />
                    <span className="detalle">
                      Tel. {c.telefono}
                    </span>
                  </span>
                  <span aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
          </ul>
        ))}

      {!mostrandoBusqueda && (
        <section className="pila">
          <h2>Últimas clientas</h2>
          {errorRecientes && (
            <p className="mensaje error" role="alert">
              {errorRecientes}
            </p>
          )}
          {!errorRecientes && recientes.length === 0 && (
            <p className="suave" style={{ margin: 0 }}>
              Cuando des de alta a alguien, queda acá.
            </p>
          )}
          {recientes.map((c) => (
            <Link key={c.id} href={`/clientas/${c.id}`} className="opcion">
              <span>
                <span className="nombre">{c.nombre}</span>
                <br />
                <span className="detalle">
                  Tel. {c.telefono}
                  {' · '}
                  {c.ultimaVisita ? cuando(c.ultimaVisita) : 'Sin visita'}
                </span>
              </span>
              <span aria-hidden="true">›</span>
            </Link>
          ))}
        </section>
      )}

      <button
        type="button"
        className={busqueda.estado === 'listo' && busqueda.clientas.length === 0 ? 'boton' : 'boton secundario'}
        onClick={() => setAlta(precarga(texto))}
      >
        + Nueva clienta
      </button>
      <Link href="/catalogo" className="boton secundario">
        Servicios y premios
      </Link>
    </div>
  );
}

export function AltaRapida({
  inicial,
  onCancelar,
  onCreada,
}: {
  inicial: ReturnType<typeof precarga>;
  onCancelar: () => void;
  onCreada: (c: ClientaResumen) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciar] = useTransition();

  const guardar = (formData: FormData) =>
    iniciar(async () => {
      setError(null);
      const r = await crearClienteAction(formData);
      if (r.ok) onCreada(r.data);
      else setError(r.error);
    });

  return (
    <form action={guardar} className="pila">
      <button type="button" className="boton secundario" onClick={onCancelar} disabled={guardando}>
        Volver al mostrador
      </button>
      <h1>Nueva clienta</h1>
      <label className="campo">
        Nombre y apellido
        <input
          name="nombre"
          defaultValue={inicial.nombre}
          autoComplete="off"
          autoCapitalize="words"
          required
          minLength={2}
          maxLength={120}
          autoFocus={!inicial.nombre}
        />
      </label>
      <label className="campo">
        Teléfono
        <input
          name="telefono"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          defaultValue={inicial.telefono}
          required
          maxLength={20}
          autoFocus={Boolean(inicial.nombre) && !inicial.telefono}
        />
      </label>
      <label className="campo">
        <span>
          Email <span className="ayuda">(opcional)</span>
        </span>
        <input name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="off" maxLength={120} />
      </label>
      <label className="campo">
        <span>
          Barrio <span className="ayuda">(opcional)</span>
        </span>
        <input name="barrio" autoComplete="off" autoCapitalize="words" maxLength={80} />
      </label>
      <p className="suave" style={{ margin: 0 }}>
        Cumpleaños, sin el año <span className="ayuda">(opcional)</span>
      </p>
      <div className="fila">
        <label className="campo">
          Día
          <input name="cumple_dia" inputMode="numeric" pattern="[0-9]*" autoComplete="off" maxLength={2} />
        </label>
        <label className="campo">
          Mes
          <input name="cumple_mes" inputMode="numeric" pattern="[0-9]*" autoComplete="off" maxLength={2} />
        </label>
      </div>
      <label className="campo">
        <span>
          Tipo de piel <span className="ayuda">(opcional)</span>
        </span>
        <input
          name="tipo_piel"
          autoComplete="off"
          autoCapitalize="sentences"
          maxLength={40}
          placeholder="Seca, mixta, grasa…"
        />
      </label>

      {error && (
        <p className="mensaje error" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="boton" disabled={guardando}>
        {guardando ? 'Guardando…' : 'Guardar y abrir ficha'}
      </button>
    </form>
  );
}
