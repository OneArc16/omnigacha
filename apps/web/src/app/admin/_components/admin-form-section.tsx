import { ReactNode, useId } from 'react';

/** Títulos de los bloques comunes de los formularios de catálogo. */
export const FORM_SECTION_TITLES = {
  base: 'Datos base',
  game: 'Propiedades de juego',
  publication: 'Publicación',
} as const;

type FormSectionProps = {
  title: string;
  children: ReactNode;
};

/**
 * Bloque rotulado de un formulario admin. El rol `group` con su título
 * permite a los lectores de pantalla anunciar a qué bloque pertenece cada campo.
 */
export function FormSection({ title, children }: FormSectionProps) {
  const titleId = useId();

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className="space-y-3 border-t border-[var(--line)] pt-4 first:border-t-0 first:pt-0"
    >
      <p
        id={titleId}
        className="text-[10px] font-semibold uppercase tracking-[0.24em] text-muted"
      >
        {title}
      </p>
      {children}
    </div>
  );
}
