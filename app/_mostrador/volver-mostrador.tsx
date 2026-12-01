import Link from 'next/link';

/** Sale de la pantalla actual y vuelve al inicio. Botón grande, no el Atrás del navegador. */
export function VolverAlMostrador() {
  return (
    <Link href="/" className="boton secundario">
      Volver al mostrador
    </Link>
  );
}
