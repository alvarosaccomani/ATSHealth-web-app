import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const projectRoot = resolve(import.meta.dirname, '..');
const browserDist = join(projectRoot, 'dist', 'ATSHealth-web-app', 'browser');
const fallbackDist = join(projectRoot, 'dist', 'ATSHealth-web-app');
const distDir = existsSync(browserDist) ? browserDist : fallbackDist;

if (!existsSync(distDir)) {
  console.error(`Dist directory not found: ${distDir}`);
  process.exit(1);
}

const swPath = join(distDir, 'sw.js');
if (!existsSync(swPath)) {
  console.error(`Service Worker not found at: ${swPath}`);
  process.exit(1);
}

const EXCLUDED_FILES = new Set(['sw.js', '3rdpartylicenses.txt']);

function walk(dir) {
  const entries = [];
  for (const name of readdirSync(dir)) {
    const fullPath = join(dir, name);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      entries.push(...walk(fullPath));
    } else if (stat.isFile()) {
      if (name.endsWith('.map') || EXCLUDED_FILES.has(name)) continue;
      const rel = '/' + relative(distDir, fullPath).replace(/\\/g, '/');
      const revision = createHash('sha256').update(readFileSync(fullPath)).digest('hex').slice(0, 16);
      entries.push({ url: rel, revision });
    }
  }
  return entries;
}

const manifest = walk(distDir).sort((a, b) => a.url.localeCompare(b.url));
const swContent = readFileSync(swPath, 'utf8');
const injected = swContent.replace(
  'self.__PRECACHE_MANIFEST || []',
  JSON.stringify(manifest, null, 2)
);

writeFileSync(swPath, injected, 'utf8');
console.log(`Injected ${manifest.length} precache entries into ${swPath}`);
