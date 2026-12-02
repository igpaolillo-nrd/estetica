export const dynamic = 'force-dynamic';

import { redirect } from 'next/navigation';
import { crearClienteServidor } from '@/lib/supabase/server';
import { listarPremiosAction, listarServiciosAction } from '../actions/catalogo-actions';
import { Encabezado } from '../_mostrador/encabezado';
import { EditorCatalogo } from '../_mostrador/editor-catalogo';

/** Alta y baja lógica de servicios y premios. No es el flujo de la clienta enfrente. */
export default async function CatalogoPage() {
  const {
    data: { user },
  } = await crearClienteServidor().auth.getUser();
  if (!user) redirect('/login');

  const [servicios, premios] = await Promise.all([listarServiciosAction(), listarPremiosAction()]);

  return (
    <main>
      <Encabezado />
      <EditorCatalogo servicios={servicios} premios={premios} />
    </main>
  );
}
