import { describe, it, expect, vi } from 'vitest';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AltaRapida, BuscarClienta } from './buscar-clienta';
import { FichaMostrador } from './ficha-mostrador';
import { EditorCatalogo } from './editor-catalogo';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: () => undefined, refresh: () => undefined }),
}));

const ficha = {
  id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  nombre: 'Ana López',
  telefono: '1112345678',
  barrio: 'Palermo',
  cumpleDia: 15,
  cumpleMes: 3,
  tipoPiel: 'mixta',
  email: 'ana@ejemplo.com',
  saldo: 10,
};

describe('mostrador, marcado inicial', () => {
  it('el inicio muestra a quién se atendió y no abre el teclado solo', () => {
    const html = renderToStaticMarkup(
      <BuscarClienta
        recientes={[
          {
            id: ficha.id,
            nombre: 'Ana López',
            telefono: '1112345678',
            ultimaVisita: '2026-11-30T18:00:00Z',
          },
        ]}
        errorRecientes={null}
        errorCatalogo={null}
        hayServicios
        hayPremios
      />
    );
    expect(html).toContain('Últimas clientas');
    expect(html).toContain('Ana López');
    expect(html).toContain('Servicios y premios');
    expect(html).toContain('href="/catalogo"');
    expect(html).not.toContain('autoFocus');
    expect(html).not.toContain('autofocus');
  });

  it('avisa si falta un servicio para anotar la visita', () => {
    const html = renderToStaticMarkup(
      <BuscarClienta
        recientes={[]}
        errorRecientes={null}
        errorCatalogo={null}
        hayServicios={false}
        hayPremios={false}
      />
    );
    expect(html).toContain('primero cargá un servicio');
    expect(html).toContain('Cuando des de alta a alguien, queda acá.');
  });

  it('la ficha dice cuánto falta y, si alcanza, pone el canje primero', () => {
    const premios = {
      ok: true as const,
      data: [{ id: 'p', nombre: 'Mascarilla', costo_puntos: 30 }],
    };
    const servicios = { ok: true as const, data: [{ id: 's', nombre: 'Limpieza', puntos_default: 10 }] };
    const falta = renderToStaticMarkup(
      <FichaMostrador ficha={ficha} servicios={servicios} premios={premios} />
    );
    expect(falta).toContain('Le faltan 20 puntos para «Mascarilla»');
    expect(falta.indexOf('Registrar visita')).toBeLessThan(falta.indexOf('Canjear premio'));

    const alcanza = renderToStaticMarkup(
      <FichaMostrador ficha={{ ...ficha, saldo: 30 }} servicios={servicios} premios={premios} />
    );
    expect(alcanza).toContain('Ya le alcanza para «Mascarilla»');
    expect(alcanza.indexOf('Canjear premio')).toBeLessThan(alcanza.indexOf('Registrar visita'));
  });

  it('el catálogo vacío abre el alta de servicio y de premio', () => {
    const html = renderToStaticMarkup(
      <EditorCatalogo servicios={{ ok: true, data: [] }} premios={{ ok: true, data: [] }} />
    );
    expect(html).toContain('Agregar servicio');
    expect(html).toContain('Agregar premio');
    expect(html).toContain('Puntos que suma');
    expect(html).toContain('Puntos que cuesta');
    expect(html).toContain('Volver al mostrador');
    expect(html.indexOf('Volver al mostrador')).toBeLessThan(html.indexOf('Agregar servicio'));
    expect(html).toContain('href="/"');
  });

  it('la ficha vuelve al mostrador sin usar el Atrás del navegador', () => {
    const html = renderToStaticMarkup(
      <FichaMostrador
        ficha={ficha}
        servicios={{ ok: true, data: [] }}
        premios={{ ok: true, data: [] }}
      />
    );
    expect(html).toContain('Volver al mostrador');
    expect(html).toContain('href="/"');
    expect(html.indexOf('Volver al mostrador')).toBeLessThan(html.indexOf('Ana López'));
    expect(html).toContain('Barrio Palermo');
    expect(html).toContain('Cumple 15 de marzo');
    expect(html).toContain('Piel mixta');
    expect(html).toContain('ana@ejemplo.com');
    expect(html).not.toContain('DNI');
  });

  it('el alta pide teclado de teléfono, email y cumpleaños, y no pide DNI', () => {
    const html = renderToStaticMarkup(
      <AltaRapida
        inicial={{ nombre: '', telefono: '' }}
        onCancelar={() => undefined}
        onCreada={() => undefined}
      />
    );
    expect(html.indexOf('Volver al mostrador')).toBeLessThan(html.indexOf('Teléfono'));
    expect(html).toContain('type="tel"');
    expect(html).toMatch(/inputMode="tel"/i);
    expect(html).toContain('type="email"');
    expect(html).toMatch(/inputMode="email"/i);
    expect(html).toContain('name="barrio"');
    expect(html).toContain('name="cumple_dia"');
    expect(html).toContain('name="cumple_mes"');
    expect(html).toContain('name="tipo_piel"');
    expect(html).not.toContain('name="dni"');
    expect(html).not.toContain('DNI');
  });
});
