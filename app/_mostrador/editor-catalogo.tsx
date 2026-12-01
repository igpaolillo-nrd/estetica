'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  actualizarPremioAction,
  actualizarServicioAction,
  crearPremioAction,
  crearServicioAction,
  eliminarPremioAction,
  eliminarServicioAction,
  type PremioCatalogo,
  type ServicioCatalogo,
} from '../actions/catalogo-actions';
import type { Resultado } from '../actions/resultado';
import { puntos } from './formato';
import { VolverAlMostrador } from './volver-mostrador';

type Item = { id: string; nombre: string; puntos: number };

/**
 * Alta, edición y baja lógica de servicios y premios.
 * Lo usa la dueña de vez en cuando; el mostrador solo elige de esta lista.
 */
export function EditorCatalogo({
  servicios,
  premios,
}: {
  servicios: Resultado<ServicioCatalogo[]>;
  premios: Resultado<PremioCatalogo[]>;
}) {
  return (
    <div className="pila">
      <VolverAlMostrador />
      <h1>Servicios y premios</h1>
      <p className="suave" style={{ margin: 0 }}>
        Cargá lo que se hace en el local y un premio. Después, en la ficha, se eligen con un toque.
      </p>

      <Seccion
        titulo="Servicios"
        vacio="Todavía no hay servicios. Sin uno no se puede anotar una visita."
        etiquetaPuntos={(n) => `+${n}`}
        campoPuntos="Puntos que suma"
        items={
          servicios.ok
            ? { ok: true, data: servicios.data.map((s) => ({ id: s.id, nombre: s.nombre, puntos: s.puntos_default })) }
            : servicios
        }
        crear={crearServicioAction}
        actualizar={actualizarServicioAction}
        eliminar={eliminarServicioAction}
      />

      <Seccion
        titulo="Premios"
        vacio="Todavía no hay premios. Podés atender igual y cargar el premio después."
        etiquetaPuntos={(n) => puntos(n)}
        campoPuntos="Puntos que cuesta"
        items={
          premios.ok
            ? { ok: true, data: premios.data.map((p) => ({ id: p.id, nombre: p.nombre, puntos: p.costo_puntos })) }
            : premios
        }
        crear={crearPremioAction}
        actualizar={actualizarPremioAction}
        eliminar={eliminarPremioAction}
      />
    </div>
  );
}

function Seccion({
  titulo,
  vacio,
  etiquetaPuntos,
  campoPuntos,
  items,
  crear,
  actualizar,
  eliminar,
}: {
  titulo: string;
  vacio: string;
  etiquetaPuntos: (n: number) => string;
  campoPuntos: string;
  items: Resultado<Item[]>;
  crear: (formData: FormData) => Promise<Resultado<{ id: string }>>;
  actualizar: (id: string, formData: FormData) => Promise<Resultado<{ id: string }>>;
  eliminar: (id: string) => Promise<Resultado<{ id: string }>>;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(!items.ok || items.data.length === 0);
  const [editando, setEditando] = useState<string | null>(null);
  const [sacando, setSacando] = useState<string | null>(null);

  const refrescar = () => {
    setEditando(null);
    setSacando(null);
    router.refresh();
  };

  return (
    <section className="pila">
      <h2>{titulo}</h2>

      {!items.ok && (
        <p className="mensaje error" role="alert">
          {items.error}
        </p>
      )}

      {items.ok && items.data.length === 0 && <p className="mensaje aviso">{vacio}</p>}

      {items.ok &&
        items.data.map((item) =>
          editando === item.id ? (
            <FormularioCatalogo
              key={item.id}
              campoPuntos={campoPuntos}
              inicial={item}
              enviar={(form) => actualizar(item.id, form)}
              rotuloGuardar="Guardar cambios"
              onListo={refrescar}
              onCancelar={() => setEditando(null)}
            />
          ) : (
            <div key={item.id} className="tarjeta pila">
              <div>
                <div className="nombre" style={{ fontSize: 20, fontWeight: 700 }}>
                  {item.nombre}
                </div>
                <div className="detalle suave">{etiquetaPuntos(item.puntos)}</div>
              </div>
              {sacando === item.id ? (
                <ConfirmarSacar
                  nombre={item.nombre}
                  onConfirmar={async () => {
                    const r = await eliminar(item.id);
                    if (r.ok) refrescar();
                    return r.ok ? null : r.error;
                  }}
                  onCancelar={() => setSacando(null)}
                />
              ) : (
                <div className="fila">
                  <button type="button" className="boton secundario" onClick={() => setEditando(item.id)}>
                    Editar
                  </button>
                  <button type="button" className="boton secundario" onClick={() => setSacando(item.id)}>
                    Sacar
                  </button>
                </div>
              )}
            </div>
          )
        )}

      {abierto ? (
        <FormularioCatalogo
          campoPuntos={campoPuntos}
          enviar={crear}
          rotuloGuardar={`Agregar ${titulo === 'Servicios' ? 'servicio' : 'premio'}`}
          onListo={() => {
            setAbierto(false);
            refrescar();
          }}
          onCancelar={items.ok && items.data.length > 0 ? () => setAbierto(false) : undefined}
        />
      ) : (
        <button type="button" className="boton secundario" onClick={() => setAbierto(true)}>
          + {titulo === 'Servicios' ? 'Servicio' : 'Premio'}
        </button>
      )}
    </section>
  );
}

function FormularioCatalogo({
  campoPuntos,
  inicial,
  enviar,
  rotuloGuardar,
  onListo,
  onCancelar,
}: {
  campoPuntos: string;
  inicial?: Item;
  enviar: (formData: FormData) => Promise<Resultado<unknown>>;
  rotuloGuardar: string;
  onListo: () => void;
  onCancelar?: () => void;
}) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [valorPuntos, setValorPuntos] = useState(inicial ? String(inicial.puntos) : '');
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciar] = useTransition();

  const guardar = () =>
    iniciar(async () => {
      setError(null);
      const form = new FormData();
      form.set('nombre', nombre);
      form.set('puntos', valorPuntos);
      const r = await enviar(form);
      if (r.ok) {
        if (!inicial) {
          setNombre('');
          setValorPuntos('');
        }
        onListo();
      } else setError(r.error);
    });

  return (
    <div className="tarjeta pila">
      <label className="campo">
        Nombre
        <input
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          autoComplete="off"
          maxLength={80}
          autoCapitalize="sentences"
        />
      </label>
      <label className="campo">
        {campoPuntos}
        <input
          value={valorPuntos}
          onChange={(e) => setValorPuntos(e.target.value)}
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
        />
      </label>
      {error && (
        <p className="mensaje error" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="boton" onClick={guardar} disabled={guardando}>
        {guardando ? 'Guardando…' : rotuloGuardar}
      </button>
      {onCancelar && (
        <button type="button" className="boton secundario" onClick={onCancelar} disabled={guardando}>
          Cancelar
        </button>
      )}
    </div>
  );
}

function ConfirmarSacar({
  nombre,
  onConfirmar,
  onCancelar,
}: {
  nombre: string;
  onConfirmar: () => Promise<string | null>;
  onCancelar: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciar] = useTransition();

  return (
    <div className="pila">
      <p className="mensaje aviso">
        ¿Sacar «{nombre}» de la lista? Lo que ya se anotó no cambia.
      </p>
      <button
        type="button"
        className="boton peligro"
        disabled={guardando}
        onClick={() =>
          iniciar(async () => {
            const mensaje = await onConfirmar();
            if (mensaje) setError(mensaje);
          })
        }
      >
        {guardando ? 'Sacando…' : 'Sí, sacar'}
      </button>
      <button type="button" className="boton secundario" onClick={onCancelar} disabled={guardando}>
        No
      </button>
      {error && (
        <p className="mensaje error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
