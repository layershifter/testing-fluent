import { readFileSync, readdirSync, statSync } from 'node:fs';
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
  let result: Awaited<ReturnType<typeof explore>>;
  try {
    result = await explore(jsPath, { output: { format: 'json' }, noBorderChecks: true });
  } catch {
    return {};
  }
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

async function main(): Promise<void> {
  const [app] = process.argv.slice(2);
  if (!app) {
    console.error('usage: tsx scripts/report.ts <app>');
    process.exit(2);
  }
  for (const bundler of BUNDLERS) {
    const distDir = resolve(ROOT, 'dist', bundler, app);
    const chunks = classifyChunks(distDir);
    console.log(`[${bundler}]`);
    for (const c of chunks) {
      const buf = readFileSync(c.absPath);
      const s = measure(buf);
      const pkgs = await attributeChunk(c.absPath);
      const top = Object.entries(pkgs)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([p, b]) => `${p}=${b}`)
        .join(' ');
      console.log(
        `  ${c.role.padEnd(5)} ${c.relPath.padEnd(40)} raw=${s.raw} gzip=${s.gzip} br=${s.brotli} top:[${top}]`,
      );
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
