'use client';

import { useEffect, useState } from 'react';
import { WORKSPACE_OVERVIEW_GRID_CLASSNAME } from '../../../components/layout/page-shell';
import { Alert } from '../../../components/ui/alert';
import { Badge, Tag } from '../../../components/ui/badge';
import { ButtonLink } from '../../../components/ui/button-link';
import { HeroStat } from '../../../components/ui/hero-stat';
import { EmptyState, Eyebrow, Inset } from '../../../components/ui/inset';
import { Note } from '../../../components/ui/note';
import { Skeleton } from '../../../components/ui/skeleton';
import { StatTile } from '../../../components/ui/stat-tile';
import { WindowPanel } from '../../../components/ui/window-panel';
import {
  AdminDashboardSummaryResponse,
  AdminRecentChange,
  apiRequest,
} from '../../../lib/api';
import { resolveErrorMessage } from '../../../lib/errors';
import { AdminPage } from './admin-page';
import {
  ADMIN_CATALOG_SECTIONS,
  ADMIN_USERS_SECTION,
  RECENT_CHANGE_SECTIONS,
} from './admin-sections';
import { formatDateTime } from './admin-utils';

type Summary = AdminDashboardSummaryResponse;

type Metric = {
  label: string;
  value: (summary: Summary) => number;
  caption: (summary: Summary) => string;
  accent: string;
};

const METRICS: Metric[] = [
  {
    label: 'Usuarios',
    value: (summary) => summary.totalUsers,
    caption: (summary) =>
      summary.totalActiveAdmins === 1
        ? '1 admin activo'
        : `${summary.totalActiveAdmins} admins activos`,
    accent: 'var(--gold)',
  },
  {
    label: 'Personajes',
    value: (summary) => summary.totalCharacters,
    caption: (summary) => `${summary.draftCharacters} en borrador`,
    accent: 'var(--purple)',
  },
  {
    label: 'Conos de luz',
    value: (summary) => summary.totalLightCones,
    caption: (summary) => `${summary.draftLightCones} en borrador`,
    accent: 'var(--cyan)',
  },
  {
    label: 'Relic sets',
    value: (summary) => summary.totalRelicSets,
    caption: (summary) => `${summary.draftRelicSets} en borrador`,
    accent: 'var(--purple)',
  },
  {
    label: 'Media',
    value: (summary) => summary.totalMediaAssets,
    caption: () => 'imágenes registradas',
    accent: 'var(--green)',
  },
  {
    label: 'Admins activos',
    value: (summary) => summary.totalActiveAdmins,
    caption: () => 'con acceso real al panel',
    accent: 'var(--amber)',
  },
];

function EditorialStatus({ summary }: { summary: Summary | null }) {
  const drafts = summary
    ? summary.draftCharacters + summary.draftLightCones + summary.draftRelicSets
    : null;

  return (
    <WindowPanel
      title="Estado editorial"
      subtitle="Contenido pendiente antes de llegar al front público."
    >
      <HeroStat
        eyebrow="Borradores pendientes"
        value={drafts ?? '—'}
        unit={drafts === 1 ? 'registro' : 'registros'}
        caption="por revisar y publicar."
      >
        {summary ? (
          <p className="mt-3.5 text-[11px] text-muted">
            Personajes {summary.draftCharacters} · Conos {summary.draftLightCones} ·
            Relic sets {summary.draftRelicSets}
          </p>
        ) : null}
      </HeroStat>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <ButtonLink href={ADMIN_USERS_SECTION.href} className="w-full px-3 py-3">
          Gestionar usuarios
        </ButtonLink>
        <ButtonLink
          href={ADMIN_CATALOG_SECTIONS[0].href}
          variant="ghost"
          className="w-full px-3 py-3"
        >
          Abrir catálogo
        </ButtonLink>
      </div>

      <Note className="mt-3.5">
        Trabaja en borrador, publica cuando la ficha esté lista y sube el splash
        art al final para mantener la revisión limpia.
      </Note>
    </WindowPanel>
  );
}

function BackofficeBoard({ summary }: { summary: Summary | null }) {
  return (
    <WindowPanel
      title="Backoffice"
      subtitle="Métricas del sistema y accesos al catálogo."
      action={<Tag>En vivo</Tag>}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        {METRICS.map((metric) => (
          <StatTile
            key={metric.label}
            label={metric.label}
            value={summary ? metric.value(summary) : null}
            caption={summary ? metric.caption(summary) : 'cargando'}
            accent={metric.accent}
          />
        ))}
      </div>

      <Eyebrow className="mt-5">Catálogo</Eyebrow>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        {ADMIN_CATALOG_SECTIONS.map((section) => (
          <Inset
            key={section.href}
            className="flex items-center justify-between gap-3 py-3"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">{section.label}</p>
              <p className="truncate text-xs text-muted">
                {summary
                  ? `${section.count(summary)} ${section.countLabel} · ${section.description}`
                  : section.description}
              </p>
            </div>
            <ButtonLink href={section.href} variant="ghost" size="sm">
              Gestionar
            </ButtonLink>
          </Inset>
        ))}
      </div>
    </WindowPanel>
  );
}

/** Últimos cambios del backoffice; un fallo aquí no bloquea el resumen. */
function useRecentChanges(accessToken: string) {
  const [changes, setChanges] = useState<AdminRecentChange[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    apiRequest<AdminRecentChange[]>('/admin/dashboard/recent-changes', {
      token: accessToken,
    })
      .then((response) => {
        if (active) setChanges(response);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(resolveErrorMessage(err, 'No fue posible cargar los últimos cambios.'));
        }
      });

    return () => {
      active = false;
    };
  }, [accessToken]);

  return { changes, error };
}

function RecentChangeRow({ change }: { change: AdminRecentChange }) {
  const section = RECENT_CHANGE_SECTIONS[change.kind];

  return (
    <Inset className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <Badge variant="neutral">{section.label}</Badge>
          <span className="truncate text-sm font-semibold text-ink">{change.name}</span>
        </div>
        <p className="mt-1 text-xs text-muted">
          Actualizado {formatDateTime(change.updatedAt)}
        </p>
      </div>
      <ButtonLink href={section.href} variant="ghost" size="sm">
        Abrir
      </ButtonLink>
    </Inset>
  );
}

function RecentChangesPanel({ accessToken }: { accessToken: string }) {
  const { changes, error } = useRecentChanges(accessToken);

  return (
    <WindowPanel
      title="Últimos cambios"
      subtitle="Usuarios y catálogo editados más recientemente."
    >
      {error ? (
        <Alert tone="error">{error}</Alert>
      ) : changes === null ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : changes.length === 0 ? (
        <EmptyState>Todavía no hay cambios registrados.</EmptyState>
      ) : (
        <div className="space-y-2">
          {changes.map((change) => (
            <RecentChangeRow key={`${change.kind}-${change.id}`} change={change} />
          ))}
        </div>
      )}
    </WindowPanel>
  );
}

function AdminOverview({ accessToken }: { accessToken: string }) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    apiRequest<Summary>('/admin/dashboard/summary', { token: accessToken })
      .then((response) => {
        if (active) setSummary(response);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(resolveErrorMessage(err, 'No fue posible cargar el resumen.'));
        }
      });

    return () => {
      active = false;
    };
  }, [accessToken]);

  return (
    <>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <section className={`mt-1 ${WORKSPACE_OVERVIEW_GRID_CLASSNAME}`}>
        <EditorialStatus summary={summary} />
        <BackofficeBoard summary={summary} />
      </section>
      <div className="mt-5">
        <RecentChangesPanel accessToken={accessToken} />
      </div>
    </>
  );
}

export function AdminDashboard() {
  return (
    <AdminPage
      title="Panel de administración"
      description="Backoffice para usuarios, catálogo y media editorial."
    >
      {({ accessToken }) => <AdminOverview accessToken={accessToken} />}
    </AdminPage>
  );
}
