/**
 * Arma la lista del inicio del mostrador: primero a quién se atendió
 * (visita más nueva primero, una fila por clienta) y, si no se llega al
 * tope, las altas recientes que todavía no tuvieron visita.
 */

export type ClientaReciente = {
  id: string;
  nombre: string;
  telefono: string;
  dni: string | null;
  /** ISO de la visita más nueva. Null si todavía no se la atendió. */
  ultimaVisita: string | null;
};

type Fila = { id: string; nombre: string; telefono: string; dni: string | null };

export function ordenarRecientes(
  visitas: { clienteId: string; cuando: string }[],
  clientasDeVisitas: Fila[],
  altas: Fila[],
  limite: number
): ClientaReciente[] {
  const porId = new Map(clientasDeVisitas.map((c) => [c.id, c]));
  const salida: ClientaReciente[] = [];
  const vistos = new Set<string>();

  for (const visita of visitas) {
    if (vistos.has(visita.clienteId)) continue;
    const clienta = porId.get(visita.clienteId);
    if (!clienta) continue;
    vistos.add(visita.clienteId);
    salida.push({
      id: clienta.id,
      nombre: clienta.nombre,
      telefono: clienta.telefono,
      dni: clienta.dni,
      ultimaVisita: visita.cuando,
    });
    if (salida.length >= limite) return salida;
  }

  for (const alta of altas) {
    if (vistos.has(alta.id)) continue;
    vistos.add(alta.id);
    salida.push({
      id: alta.id,
      nombre: alta.nombre,
      telefono: alta.telefono,
      dni: alta.dni,
      ultimaVisita: null,
    });
    if (salida.length >= limite) break;
  }

  return salida;
}
