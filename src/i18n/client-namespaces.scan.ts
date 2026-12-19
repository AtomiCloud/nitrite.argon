/**
 * Test helper (no runtime use): walks the source import graph to find which message namespaces browser components
 * can ask for, so client-messages.ts never drops one a page needs. See client-messages.test.ts.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SRC = fileURLToPath(new URL('..', import.meta.url));

/** Route folders under src/app that only staff (requireAdmin / requireOwner) can open. */
export const STAFF_ROUTES = [
  'analysis',
  'costs',
  'discounts',
  'fees',
  'partners',
  'pii-access-log',
  'pnl',
  'stats',
  'ui-gallery',
  'users',
  'wallets/page.tsx',
  'wallets/loading.tsx',
];

const CODE = /\.(tsx?|mts)$/;

function listFiles(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) listFiles(p, out);
    else if (CODE.test(f) && !/\.(test|scan)\./.test(f)) out.push(p);
  }
  return out;
}

function resolveImport(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith('@/')) base = join(SRC, spec.slice(2));
  else if (spec.startsWith('.')) base = resolve(dirname(from), spec);
  else return null;
  for (const c of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')])
    if (existsSync(c) && statSync(c).isFile()) return c;
  return null;
}

const IMPORT =
  /(?:^|\n)\s*(import|export)\s+(type\s+)?[^'";]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;

export interface ClientUse {
  /** `useTranslations('a.b')` namespaces found in modules that run in the browser */
  namespaces: Set<string>;
  /** browser modules that call `useTranslations()` with no namespace (their keys carry the namespace) */
  rootCallers: Set<string>;
  /** every module that runs in the browser (paths relative to src/) */
  clientFiles: Set<string>;
}

/**
 * Starting from the route files (page, layout, loading, error, not-found, template) that `isEntry` accepts, follow
 * every import. Once a `'use client'` module is reached, it and everything it imports runs in the browser; collect
 * the `useTranslations` namespaces of those modules only (a server component's messages never reach the browser).
 */
export function scanClientUse(isEntry: (appRelative: string) => boolean): ClientUse {
  const app = join(SRC, 'app');
  const entries = listFiles(app).filter(f => isEntry(relative(app, f)));
  const seen = new Map<string, boolean>(); // file -> visited as client
  const use: ClientUse = { namespaces: new Set(), rootCallers: new Set(), clientFiles: new Set() };
  const stack: [string, boolean][] = entries.map(f => [f, false]);
  while (stack.length) {
    const [file, parentClient] = stack.pop()!;
    const src = readFileSync(file, 'utf8');
    const client = parentClient || /^\s*['"]use client['"]/.test(src);
    const prev = seen.get(file);
    if (prev === true || (prev === false && !client)) continue;
    seen.set(file, client);
    if (client) {
      use.clientFiles.add(relative(SRC, file));
      for (const m of src.matchAll(/useTranslations\(\s*(?:'([^']*)'|"([^"]*)")?\s*\)/g)) {
        const ns = m[1] ?? m[2];
        if (ns) use.namespaces.add(ns);
        else use.rootCallers.add(relative(SRC, file));
      }
    }
    for (const m of src.matchAll(IMPORT)) {
      if (m[2]) continue; // `import type` never runs
      const target = resolveImport(file, m[3] ?? m[4]);
      if (target) stack.push([target, client]);
    }
  }
  return use;
}

export const isStaffRoute = (appRelative: string) =>
  STAFF_ROUTES.some(r => appRelative === r || appRelative.startsWith(`${r}/`));

const ROUTE_FILE = /(^|\/)(page|layout|loading|error|not-found|template|global-error)\.tsx?$/;

export const customerEntry = (appRelative: string) => ROUTE_FILE.test(appRelative) && !isStaffRoute(appRelative);
export const anyEntry = (appRelative: string) => ROUTE_FILE.test(appRelative);

/** Pages a signed-out visitor can open (every other page sends them to sign-in): keep in step with the routes. */
export const VISITOR_ROUTES = ['card', 'policy', 'privacy', 'terms', 'sign-in'] as const;
/** Route files signed-out visitors render: the root ones (layout, home, error, not-found) and the visitor pages. */
export const visitorEntry = (appRelative: string) =>
  ROUTE_FILE.test(appRelative) &&
  (!appRelative.includes('/') || VISITOR_ROUTES.some(r => appRelative.startsWith(`${r}/`)));

/** The literal keys (and template-literal prefixes) a root caller passes to its root translator `t(...)`, `t.rich(...)`. */
export function rootKeys(file: string): string[] {
  const src = readFileSync(join(SRC, file), 'utf8');
  const keys = new Set<string>();
  for (const [, name] of src.matchAll(/(?:const|let)\s+(\w+)\s*=\s*useTranslations\(\s*\)/g)) {
    const call = new RegExp(
      String.raw`\b${name}(?:\.(?:rich|has|markup|raw))?\(\s*(?:'([a-zA-Z][\w.]*)'|` +
        '`' +
        String.raw`([a-zA-Z][\w.]*)\.\$\{)`,
      'g',
    );
    for (const m of src.matchAll(call)) keys.add(m[1] ?? m[2]);
  }
  return [...keys];
}

/**
 * A root caller can hand its translator on (`useMoney()` returns `{ t }`), so the keys that matter are also the
 * ones its importers pass to `t(...)` / `x.t(...)`, and the helpers it is passed to (`makeTransferSchema(t)`).
 * Returns the first key segments used by `rootFile`, by every browser module that imports it and by every browser
 * module in the same folder.
 */
export function consumerNamespaces(rootFile: string, clientFiles: Iterable<string>): Set<string> {
  const root = join(SRC, rootFile);
  const out = new Set(rootKeys(rootFile).map(k => k.split('.')[0]));
  for (const rel of clientFiles) {
    const file = join(SRC, rel);
    const src = readFileSync(file, 'utf8');
    const sibling = dirname(file) === dirname(root);
    const imports = sibling || [...src.matchAll(IMPORT)].some(m => !m[2] && resolveImport(file, m[3] ?? m[4]) === root);
    if (!imports) continue;
    for (const m of src.matchAll(
      /(?:^|[^\w.]|\.)t(?:\.(?:rich|has|markup|raw))?\(\s*(?:'([a-zA-Z]\w*)\.|`([a-zA-Z]\w*)\.)/g,
    ))
      out.add(m[1] ?? m[2]);
  }
  return out;
}
