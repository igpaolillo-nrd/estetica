import { calcularProgreso } from '@/domain/operations';
import { MontoPuntos } from '@/domain/value-objects';

export type PremioEnVista = {
  nombre: string;
  costo: number;
  faltan: number;
  porcentaje: number;
  alcanza: boolean;
};

/**
 * Un solo premio para mostrar en la ficha.
 * Si el saldo alcanza, el de mayor costo que puede canjear.
 * Si no, el más barato: es el que se completa primero.
 */
export function premioEnVista(
  saldo: number,
  premios: { nombre: string; costo_puntos: number }[]
): PremioEnVista | null {
  if (premios.length === 0) return null;

  const alcanzables = premios.filter((p) => saldo >= p.costo_puntos);
  const elegido =
    alcanzables.length > 0
      ? alcanzables.reduce((mejor, p) => (p.costo_puntos > mejor.costo_puntos ? p : mejor))
      : premios.reduce((mejor, p) => (p.costo_puntos < mejor.costo_puntos ? p : mejor));

  const progreso = calcularProgreso(saldo, MontoPuntos.crear(elegido.costo_puntos));
  return {
    nombre: elegido.nombre,
    costo: elegido.costo_puntos,
    faltan: progreso.faltante,
    porcentaje: Math.max(0, Math.min(100, progreso.porcentaje)),
    alcanza: progreso.completado,
  };
}
