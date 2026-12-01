export const dynamic = 'force-dynamic';

import { redirect } from 'next/navigation';
import { crearClienteServidor } from '@/lib/supabase/server';
import {
  listarClientasRecientesAction,
  listarPremiosAction,
  listarServiciosAction,
} from './actions/catalogo-actions';
import { Encabezado } from './_mostrador/encabezado';
import { BuscarClienta } from './_mostrador/buscar-clienta';

/** Mostrador: últimas clientas, búsqueda y alta, para abrir la ficha. */
export default async function MostradorPage() {
  const {
    data: { user },
  } = await crearClienteServidor().auth.getUser();
  if (!user) redirect('/login');

  const [recientes, servicios, premios] = await Promise.all([
    listarClientasRecientesAction(),
    listarServiciosAction(),
    listarPremiosAction(),
  ]);

  return (
    <main>
      <Encabezado />
      <BuscarClienta
        recientes={recientes.ok ? recientes.data : []}
        errorRecientes={recientes.ok ? null : recientes.error}
        errorCatalogo={!servicios.ok ? servicios.error : !premios.ok ? premios.error : null}
        hayServicios={!servicios.ok || servicios.data.length > 0}
        hayPremios={!premios.ok || premios.data.length > 0}
      />
    </main>
  );
}
