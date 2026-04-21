import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';
import { gzipSync, brotliCompressSync } from 'node:zlib';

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
      console.log(
        `  ${c.role.padEnd(5)} ${c.relPath.padEnd(40)} raw=${s.raw} gzip=${s.gzip} br=${s.brotli}`,
      );
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
