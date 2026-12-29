import { useLocation, withBase } from '@rspress/core/runtime';
import { Link } from '@rspress/core/theme-original';
import type { ReactNode } from 'react';

type EventSystem = 'legacy' | 'modern';

type EventSystemSwitchProps = {
  /** Page slug of the legacy page, e.g. `fire-event`. The modern page adds `-modern`. */
  api: 'fire-event' | 'user-event';
  /** Event system the current page documents. */
  current: EventSystem;
};

const OVERVIEW_SLUG = 'event-systems';

/**
 * Switch between the legacy and modern page of an event API. Links are built from the current
 * route's folder, so they work on both `/docs/...` and `/14.x/docs/...`. `Link` adds the site base.
 *
 * In the markdown build (`llms: true`), renders only the applicability sentence as a blockquote,
 * matching what `scripts/generate-package-docs.mjs` writes for the package docs.
 */
export function EventSystemSwitch({ api, current }: EventSystemSwitchProps) {
  const { pathname } = useLocation();
  const folder = pathname.slice(0, pathname.lastIndexOf('/') + 1);
  const pageHref = (system: EventSystem) =>
    `${folder}${system === 'modern' ? `${api}-modern` : api}`;
  const counterpart: EventSystem = current === 'modern' ? 'legacy' : 'modern';
  const isMarkdown = Boolean(process.env.__SSR_MD__);
  // The markdown build links to the `.md` version of each page, as rspress does for content links.
  const link = (href: string, children: ReactNode) =>
    isMarkdown ? (
      <a href={withBase(href.replace(/(#.*)?$/, '.md$1'))}>{children}</a>
    ) : (
      <Link href={href}>{children}</Link>
    );

  const enableHref = `${folder}${OVERVIEW_SLUG}#enable`;
  const note =
    current === 'modern' ? (
      <>
        <strong>Recommended</strong>, but not yet the default. {link(enableHref, 'Enable it')} in
        your Jest setup.
      </>
    ) : (
      <>
        <strong>Default</strong> in v14. The modern event system is recommended.{' '}
        {link(enableHref, 'How to switch')}.
      </>
    );

  // Markdown has no switch, so it also links to the counterpart page.
  if (isMarkdown) {
    const counterpartLink = link(pageHref(counterpart), `${counterpart} version`);
    return (
      <blockquote>
        {note}{' '}
        {current === 'legacy' ? (
          <>
            If your test file or Jest setup sets <code>{"eventSystem: 'modern'"}</code> with{' '}
            <code>configure()</code>, use the {counterpartLink}.
          </>
        ) : (
          <>See the {counterpartLink}.</>
        )}
      </blockquote>
    );
  }

  return (
    <div className="event-system-switch">
      <nav className="event-system-switch__options" aria-label="Event system">
        {(['modern', 'legacy'] as const).map((system) =>
          system === current ? (
            <span
              key={system}
              className="event-system-switch__option event-system-switch__option--active"
              aria-current="page"
            >
              {system === 'modern' ? 'Modern' : 'Legacy'}
            </span>
          ) : (
            <Link key={system} href={pageHref(system)} className="event-system-switch__option">
              {system === 'modern' ? 'Modern' : 'Legacy'}
            </Link>
          ),
        )}
      </nav>
      <p className="event-system-switch__note">{note}</p>
    </div>
  );
}
