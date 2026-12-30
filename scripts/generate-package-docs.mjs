import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packageJsonPath = path.join(repoRoot, 'package.json');
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));

const packageMajor = packageJson.version.match(/^(\d+)\./)?.[1];
const docsVersion = packageMajor ? `${packageMajor}.x` : undefined;
const sourceRoot = docsVersion ? path.join(repoRoot, 'website/docs', docsVersion) : undefined;

if (!sourceRoot || !fs.existsSync(sourceRoot)) {
  throw new Error(`Could not find website docs for package version ${packageJson.version}`);
}

const generatedRoot = path.join(repoRoot, 'docs');
const generatedPaths = ['README.md', 'llms.txt', 'llms-full.txt', 'api', 'guides', 'cookbook'];

const pages = [
  {
    title: 'LLM Guidelines',
    source: 'docs/guides/llm-guidelines.mdx',
    output: 'guides/llm-guidelines.md',
    description: 'Quick rules for agents writing RNTL tests.',
  },
  {
    title: 'Quick Start',
    source: 'docs/start/quick-start.mdx',
    output: 'guides/quick-start.md',
    description: 'Installation and setup basics.',
  },
  {
    title: 'How to Query',
    source: 'docs/guides/how-to-query.mdx',
    output: 'guides/how-to-query.md',
    description: 'Query priority and selection guidance.',
  },
  {
    title: 'Common Mistakes',
    source: 'docs/guides/common-mistakes.mdx',
    output: 'guides/common-mistakes.md',
    description: 'Common anti-patterns and preferred alternatives.',
  },
  {
    title: 'Vitest and Bun',
    source: 'docs/guides/vitest-and-bun.mdx',
    output: 'guides/vitest-and-bun.md',
    description: 'Beta setup for Vitest and `bun test`.',
  },
  {
    title: 'Troubleshooting',
    source: 'docs/guides/troubleshooting.mdx',
    output: 'guides/troubleshooting.md',
    description: 'Common integration and runtime issues.',
  },
  {
    title: 'Testing Environment',
    source: 'docs/advanced/testing-env.mdx',
    output: 'guides/testing-environment.md',
    description: 'How RNTL simulates React Native under tests.',
  },
  {
    title: 'Understanding act',
    source: 'docs/advanced/understanding-act.mdx',
    output: 'guides/understanding-act.md',
    description: 'How act warnings happen and how to resolve them.',
  },
  {
    title: 'Migration to 14.x',
    source: 'docs/start/migration-v14.mdx',
    output: 'guides/migration-v14.md',
    description: 'Breaking changes and upgrade steps for RNTL v14.',
  },
  {
    title: 'Migrate to Modern Events',
    source: 'docs/start/modern-events-migration.mdx',
    output: 'guides/modern-events-migration.md',
    description: 'Steps to move existing tests to the modern event system.',
  },
  {
    title: 'API Overview',
    source: 'docs/api.md',
    output: 'api/overview.md',
    description: 'Top-level API map.',
  },
  {
    title: 'render',
    source: 'docs/api/render.mdx',
    output: 'api/render.md',
    description: 'Rendering components in tests.',
  },
  {
    title: 'screen',
    source: 'docs/api/screen.mdx',
    output: 'api/screen.md',
    description: 'Recommended global query surface.',
  },
  {
    title: 'Queries',
    source: 'docs/api/queries.mdx',
    output: 'api/queries.md',
    description: 'Query variants and predicates.',
  },
  {
    title: 'Jest Matchers',
    source: 'docs/api/jest-matchers.mdx',
    output: 'api/jest-matchers.md',
    description: 'Built-in RNTL assertions.',
  },
  {
    title: 'Event Systems',
    source: 'docs/api/events/event-systems.mdx',
    output: 'api/event-systems.md',
    description: 'Which event API and event system to use, and how to enable the modern one.',
  },
  {
    title: 'User Event',
    source: 'docs/api/events/user-event.mdx',
    output: 'api/user-event.md',
    description: 'Realistic user interactions (legacy event system, the default).',
  },
  {
    title: 'User Event (modern)',
    source: 'docs/api/events/user-event-modern.mdx',
    output: 'api/user-event-modern.md',
    description: 'Realistic user interactions (modern event system).',
  },
  {
    title: 'Fire Event',
    source: 'docs/api/events/fire-event.mdx',
    output: 'api/fire-event.md',
    description: 'Low-level event triggering (legacy event system, the default).',
  },
  {
    title: 'Fire Event (modern)',
    source: 'docs/api/events/fire-event-modern.mdx',
    output: 'api/fire-event-modern.md',
    description: 'Low-level event triggering (modern event system).',
  },
  {
    title: 'UNSAFE_invokeHandler',
    source: 'docs/api/events/unsafe-invoke-handler.mdx',
    output: 'api/unsafe-invoke-handler.md',
    description: 'Calling a handler prop directly, for callbacks that no event reaches.',
  },
  {
    title: 'Async Utilities',
    source: 'docs/api/misc/async.mdx',
    output: 'api/async-utilities.md',
    description: 'Async queries and wait helpers.',
  },
  {
    title: 'renderHook',
    source: 'docs/api/misc/render-hook.mdx',
    output: 'api/render-hook.md',
    description: 'Testing custom hooks.',
  },
  {
    title: 'Configuration',
    source: 'docs/api/misc/config.mdx',
    output: 'api/configuration.md',
    description: 'Runtime configuration options.',
  },
  {
    title: 'Accessibility',
    source: 'docs/api/misc/accessibility.mdx',
    output: 'api/accessibility.md',
    description: 'Accessibility helpers and hidden elements.',
  },
  {
    title: 'Other Helpers',
    source: 'docs/api/misc/other.mdx',
    output: 'api/other-helpers.md',
    description: 'within, act, cleanup, and related helpers.',
  },
  {
    title: 'Custom Render',
    source: 'cookbook/basics/custom-render.md',
    output: 'cookbook/custom-render.md',
    description: 'Reusable render wrappers.',
  },
  {
    title: 'Async Events',
    source: 'cookbook/basics/async-events.md',
    output: 'cookbook/async-events.md',
    description: 'Testing async interactions.',
  },
  {
    title: 'Network Requests',
    source: 'cookbook/advanced/network-requests.md',
    output: 'cookbook/network-requests.md',
    description: 'Testing components that make network requests.',
  },
];

for (const generatedPath of generatedPaths) {
  fs.rmSync(path.join(generatedRoot, generatedPath), {
    recursive: true,
    force: true,
  });
}

fs.mkdirSync(generatedRoot, { recursive: true });

const writtenPages = [];
const sectionSlugs = new Map(pages.map((page) => [page.output, readSectionSlugs(page.source)]));

for (const page of pages) {
  const sourcePath = path.join(sourceRoot, page.source);
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Missing source doc: ${path.relative(repoRoot, sourcePath)}`);
  }

  const outputPath = path.join(generatedRoot, page.output);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  const content = normalizeMarkdown(fs.readFileSync(sourcePath, 'utf8'), page.output);
  fs.writeFileSync(outputPath, content);
  writtenPages.push(page);
}

fs.writeFileSync(path.join(generatedRoot, 'README.md'), buildReadme(writtenPages));

execFileSync(
  'pnpm',
  ['exec', 'oxfmt', '--write', 'docs/README.md', 'docs/api', 'docs/guides', 'docs/cookbook'],
  {
    cwd: repoRoot,
    stdio: 'inherit',
  },
);

console.log(`Generated package docs from website/docs/${docsVersion}`);

function normalizeMarkdown(input, output) {
  let markdown = input.replace(/\r\n/g, '\n');

  markdown = markdown.replace(/^---\n[\s\S]*?\n---\n+/, '');
  markdown = markdown.replace(/\\?\{#([^}]+)\}/g, '');
  markdown = normalizeEventSystemSwitch(markdown);
  markdown = markdown.replace(/<span style=\{\{[^}]+}}\>(.*?)<\/span>/g, '**$1**');
  markdown = normalizeAdmonitions(markdown);
  markdown = rewriteInternalLinks(markdown, output);

  return `${markdown.trim()}\n`;
}

/**
 * Replaces the website's `<EventSystemSwitch api="..." current="..." />` with the sentence it
 * renders, as a blockquote. Keep the text in sync with `website/theme/components/EventSystemSwitch.tsx`.
 * Links are website paths, rewritten to package docs by `rewriteInternalLinks()`.
 */
function normalizeEventSystemSwitch(markdown) {
  markdown = markdown.replace(/^import \{ EventSystemSwitch \} from '@theme';\n+/m, '');

  return markdown.replace(
    /<EventSystemSwitch\s+api="([\w-]+)"\s+current="(legacy|modern)"\s*\/>/g,
    (match, api, current) => {
      const overview = '/docs/api/events/event-systems';
      const enable = `${overview}#enable`;
      if (current === 'modern') {
        return (
          `> **Recommended**, but not yet the default. [Enable it](${enable}) in your Jest setup. ` +
          `See the [legacy version](/docs/api/events/${api}).`
        );
      }

      return (
        `> **Default** in v14. The modern event system is recommended. [How to switch](${enable}). ` +
        `If your test file or Jest setup sets \`eventSystem: 'modern'\` with \`configure()\`, use the ` +
        `[modern version](/docs/api/events/${api}-modern).`
      );
    },
  );
}

function normalizeAdmonitions(markdown) {
  const lines = markdown.split('\n');
  const result = [];

  for (let index = 0; index < lines.length; index += 1) {
    const details = lines[index].match(/^:::details\s*(.*)$/);

    // Collapsed on the website to reduce clutter; agents get the content inline.
    if (details) {
      if (details[1].trim()) {
        result.push(`**${details[1].trim()}**`);
      }

      index += 1;
      while (index < lines.length && lines[index].trim() !== ':::') {
        result.push(lines[index]);
        index += 1;
      }

      continue;
    }

    const start = lines[index].match(/^:::(note|info|warning|tip|danger|caution)\s*(.*)$/);

    if (!start) {
      result.push(lines[index]);
      continue;
    }

    const body = [];
    index += 1;

    while (index < lines.length && lines[index].trim() !== ':::') {
      body.push(lines[index]);
      index += 1;
    }

    result.push(admonition(start[1].toUpperCase(), start[2], body.join('\n')));
  }

  return result.join('\n');
}

function admonition(kind, title, body) {
  const label = title.trim() ? `[!${kind}] ${title.trim()}` : `[!${kind}]`;
  const quotedBody = body
    .trim()
    .split('\n')
    .map((line) => (line ? `> ${line}` : '>'))
    .join('\n');

  return `> ${label}\n${quotedBody}`;
}

/**
 * Maps the section ids of a website page to the ids that GitHub gives the generated headings.
 * Generated headings have no custom `{#id}`, so links to a custom id need the heading's own slug.
 */
function readSectionSlugs(source) {
  const markdown = fs.readFileSync(path.join(sourceRoot, source), 'utf8').replace(/\r\n/g, '\n');
  const slugs = new Map();
  const slugCounts = new Map();

  mapOutsideCodeBlocks(markdown, (text) => {
    for (const [, heading] of text.matchAll(/^#{1,6} +(.+)$/gm)) {
      const customId = heading.match(/\\?\{#([^}]+)\}/)?.[1];
      const baseSlug = toGitHubSlug(heading.replace(/\\?\{#[^}]+\}/, ''));
      const count = slugCounts.get(baseSlug) ?? 0;
      slugCounts.set(baseSlug, count + 1);

      const slug = count === 0 ? baseSlug : `${baseSlug}-${count}`;
      slugs.set(customId ?? slug, slug);
    }

    return text;
  });

  return slugs;
}

function toGitHubSlug(heading) {
  return heading
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}_\s-]/gu, '')
    .replace(/\s/g, '-');
}

function mapOutsideCodeBlocks(markdown, transform) {
  return markdown
    .split(/(^[ \t>]*```[\s\S]*?^[ \t>]*```[ \t]*$)/m)
    .map((part, index) => (index % 2 === 0 ? transform(part) : part))
    .join('');
}

function resolveSectionHash(hash, targetOutput, output) {
  if (!hash) {
    return '';
  }

  const slug = sectionSlugs.get(targetOutput)?.get(hash.slice(1));
  if (slug == null) {
    throw new Error(`Broken section link in ${output}: ${targetOutput} has no section "${hash}"`);
  }

  return `#${slug}`;
}

function rewriteInternalLinks(markdown, output) {
  const linkTargets = new Map([
    ['docs/api/events/user-event', 'api/user-event.md'],
    ['docs/api/events/user-event-modern', 'api/user-event-modern.md'],
    ['docs/api/events/fire-event', 'api/fire-event.md'],
    ['docs/api/events/fire-event-modern', 'api/fire-event-modern.md'],
    ['docs/api/events/unsafe-invoke-handler', 'api/unsafe-invoke-handler.md'],
    ['docs/api/events/event-systems', 'api/event-systems.md'],
    ['docs/api/misc/async', 'api/async-utilities.md'],
    ['docs/api/misc/render-hook', 'api/render-hook.md'],
    ['docs/api/misc/config', 'api/configuration.md'],
    ['docs/api/misc/accessibility', 'api/accessibility.md'],
    ['docs/api/misc/other', 'api/other-helpers.md'],
    ['docs/api/render', 'api/render.md'],
    ['docs/api/screen', 'api/screen.md'],
    ['docs/api/queries', 'api/queries.md'],
    ['docs/api/jest-matchers', 'api/jest-matchers.md'],
    ['docs/api', 'api/overview.md'],
    ['docs/guides/how-to-query', 'guides/how-to-query.md'],
    ['docs/guides/common-mistakes', 'guides/common-mistakes.md'],
    ['docs/guides/troubleshooting', 'guides/troubleshooting.md'],
    ['docs/guides/llm-guidelines', 'guides/llm-guidelines.md'],
    ['docs/start/quick-start', 'guides/quick-start.md'],
    ['docs/start/migration-v14', 'guides/migration-v14.md'],
    ['docs/start/modern-events-migration', 'guides/modern-events-migration.md'],
    ['docs/advanced/testing-env', 'guides/testing-environment.md'],
    ['docs/advanced/understanding-act', 'guides/understanding-act.md'],
    ['cookbook/basics/custom-render', 'cookbook/custom-render.md'],
    ['cookbook/basics/async-events', 'cookbook/async-events.md'],
    ['cookbook/advanced/network-requests', 'cookbook/network-requests.md'],
  ]);

  return mapOutsideCodeBlocks(markdown, (text) =>
    text
      .replace(/\]\((#[^)]+)\)/g, (_, hash) => `](${resolveSectionHash(hash, output, output)})`)
      .replace(/\]\(\/(?:14\.x\/)?([^)#]+)(#[^)]+)?\)/g, (match, target, hash) => {
        const mapped = linkTargets.get(target);

        if (!mapped) {
          return match;
        }

        const fromDirectory = path.posix.dirname(output);
        const relative = path.posix.relative(fromDirectory, mapped);
        const normalized = relative.startsWith('.') ? relative : `./${relative}`;

        return `](${normalized}${resolveSectionHash(hash, mapped, output)})`;
      }),
  );
}

function buildReadme(pages) {
  return `# React Native Testing Library package docs

These markdown files are bundled with the npm package for coding agents. They describe the installed package version.

Start with [LLM Guidelines](./guides/llm-guidelines.md) for rules overview, or use the included page list below to load specific references.

## Included pages

${pages.map((page) => `- [${page.title}](./${page.output}) - ${page.description}`).join('\n')}
`;
}
