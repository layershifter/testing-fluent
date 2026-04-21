import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { explore } from 'source-map-explorer';

const ROOT = resolve(import.meta.dirname, '..');
const BUNDLERS = ['vite', 'webpack', 'rspack'] as const;
type Bundler = (typeof BUNDLERS)[number];

interface ChunkFile {
  absPath: string;
  relPath: string;
  role: 'main' | 'lazy';
}

function listJsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    const s = statSync(p);
    if (s.isDirectory()) out.push(...listJsFiles(p));
    else if (/\.m?js$/.test(entry)) out.push(p);
  }
  return out;
}

function findEntryScript(htmlPath: string): string | null {
  const html = readFileSync(htmlPath, 'utf8');
  const match = html.match(/<script[^>]*\ssrc=["']([^"']+\.m?js)["']/i);
  return match ? match[1] : null;
}

export function classifyChunks(distDir: string): ChunkFile[] {
  const htmlPath = join(distDir, 'index.html');
  const entryHref = findEntryScript(htmlPath);
  if (entryHref === null) {
    throw new Error(`classifyChunks: no <script src="*.js"> found in ${htmlPath}`);
  }
  const entryBase = entryHref.replace(/^\.?\/?/, '');

  return listJsFiles(distDir).map((absPath) => {
    const relPath = relative(distDir, absPath).replace(/\\/g, '/');
    const isEntry = relPath === entryBase;
    return { absPath, relPath, role: isEntry ? 'main' : 'lazy' };
  });
}

interface SizeRow {
  raw: number;
  gzip: number;
  brotli: number;
}

export function measure(buf: Buffer): SizeRow {
  return {
    raw: buf.length,
    gzip: gzipSync(buf, { level: 9 }).length,
    brotli: brotliCompressSync(buf).length,
  };
}

export function sourcePathToPackage(path: string): string {
  const nmIdx = path.lastIndexOf('node_modules/');
  if (nmIdx !== -1) {
    const rest = path.slice(nmIdx + 'node_modules/'.length);
    const parts = rest.split('/');
    if (parts[0]?.startsWith('@') && parts.length >= 2) {
      return `${parts[0]}/${parts[1]}`;
    }
    return parts[0] ?? '<unknown>';
  }
  if (path.startsWith('[') || path === 'source' || path === 'no source') return '<runtime>';
  return '<app>';
}

if (process.env.REPORT_TEST) {
  const cases: Array<[string, string]> = [
    ['node_modules/tabster/dist/index.js', 'tabster'],
    ['node_modules/@fluentui/react-components/dist/button.js', '@fluentui/react-components'],
    ['webpack:///./apps/menu-app/App.tsx', '<app>'],
    ['[sourceMappingURL]', '<runtime>'],
  ];
  for (const [input, expected] of cases) {
    const got = sourcePathToPackage(input);
    if (got !== expected) {
      console.error(`FAIL: sourcePathToPackage(${input}) => ${got}, expected ${expected}`);
      process.exit(1);
    }
  }
  console.log('sourcePathToPackage OK');
  process.exit(0);
}

interface PackageBytes {
  [pkg: string]: number;
}

export async function attributeChunk(jsPath: string): Promise<PackageBytes> {
  const result = await explore(jsPath, {
    output: { format: 'json' },
    noBorderChecks: true,
  });
  if (!('bundles' in result) || result.bundles.length === 0) return {};
  const files = result.bundles[0].files;
  const totals: PackageBytes = {};
  for (const [filePath, meta] of Object.entries(files)) {
    const pkg = sourcePathToPackage(filePath);
    const size = typeof meta === 'number' ? meta : meta.size;
    totals[pkg] = (totals[pkg] ?? 0) + size;
  }
  return totals;
}

interface ChunkReport {
  bundler: Bundler;
  chunk: string;
  role: 'main' | 'lazy';
  raw: number;
  gzip: number;
  brotli: number;
  packages: PackageBytes;
}

interface AppReport {
  app: string;
  description: string | null;
  rows: ChunkReport[];
  tabsterInMain: Array<{ bundler: Bundler; chunk: string; bytes: number }>;
  pass: boolean;
}

function readAppDescription(app: string): string | null {
  const pkgPath = resolve(ROOT, 'apps', app, 'package.json');
  try {
    const raw = readFileSync(pkgPath, 'utf8');
    const parsed = JSON.parse(raw) as { description?: unknown };
    return typeof parsed.description === 'string' ? parsed.description : null;
  } catch {
    return null;
  }
}

async function buildReport(app: string): Promise<AppReport> {
  const description = readAppDescription(app);
  const rows: ChunkReport[] = [];
  for (const bundler of BUNDLERS) {
    const distDir = resolve(ROOT, 'dist', bundler, app);
    for (const c of classifyChunks(distDir)) {
      const buf = readFileSync(c.absPath);
      const s = measure(buf);
      const packages = await attributeChunk(c.absPath);
      rows.push({ bundler, chunk: c.relPath, role: c.role, ...s, packages });
    }
  }
  const tabsterInMain = rows
    .filter((r) => r.role === 'main' && (r.packages['tabster'] ?? 0) > 0)
    .map((r) => ({ bundler: r.bundler, chunk: r.chunk, bytes: r.packages['tabster'] }));
  return { app, description, rows, tabsterInMain, pass: tabsterInMain.length === 0 };
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n}B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)}KB`;
  return `${(n / 1024 / 1024).toFixed(2)}MB`;
}

function tabsterCell(packages: PackageBytes): string {
  const b = packages['tabster'] ?? 0;
  return b === 0 ? 'no' : `yes(${formatBytes(b)})`;
}

function renderTable(report: AppReport): string {
  const header = ['bundler', 'chunk', 'role', 'raw', 'gzip', 'brotli', 'tabster'];
  const rows = report.rows.map((r) => [
    r.bundler,
    r.chunk,
    r.role,
    formatBytes(r.raw),
    formatBytes(r.gzip),
    formatBytes(r.brotli),
    tabsterCell(r.packages),
  ]);
  const widths = header.map((h, i) =>
    Math.max(h.length, ...rows.map((row) => row[i].length)),
  );
  const pad = (cells: string[]) =>
    cells.map((c, i) => c.padEnd(widths[i])).join('  ');
  const lines: string[] = [];
  lines.push(`App: ${report.app}`);
  if (report.description) lines.push(`Description: ${report.description}`);
  lines.push('');
  lines.push(pad(header), pad(widths.map((w) => '-'.repeat(w))));
  for (const row of rows) lines.push(pad(row));

  const totals = new Map<Bundler, number>();
  for (const r of report.rows) totals.set(r.bundler, (totals.get(r.bundler) ?? 0) + r.raw);
  lines.push('');
  lines.push(
    `Totals (raw): ${[...totals.entries()]
      .map(([b, n]) => `${b} ${formatBytes(n)}`)
      .join(' | ')}`,
  );
  lines.push('');
  if (report.pass) {
    lines.push('tabster check: PASS — no main chunk contains tabster');
  } else {
    lines.push('tabster check: FAIL');
    for (const hit of report.tabsterInMain) {
      lines.push(`  ${hit.bundler} ${hit.chunk} contains ${formatBytes(hit.bytes)} of tabster`);
    }
  }
  return lines.join('\n');
}

async function main(): Promise<void> {
  const [app] = process.argv.slice(2);
  if (!app) {
    console.error('usage: tsx scripts/report.ts <app>');
    process.exit(2);
  }
  const report = await buildReport(app);
  console.log(renderTable(report));
  const jsonPath = resolve(ROOT, 'dist', `report-${app}.json`);
  writeFileSync(jsonPath, JSON.stringify(report, null, 2));
  console.log(`\nwrote ${relative(ROOT, jsonPath)}`);
  if (!report.pass) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
