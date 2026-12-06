import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const distDir = path.resolve(import.meta.dirname, '..', 'dist');
const exts = new Set(['.js', '.css', '.html', '.svg']);

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (entry.isFile() && exts.has(path.extname(entry.name).toLowerCase())) {
      const raw = fs.readFileSync(full);
      if (raw.length < 512) continue;
      const gz = zlib.gzipSync(raw, { level: 9 });
      fs.writeFileSync(`${full}.gz`, gz);
    }
  }
}

if (fs.existsSync(distDir)) {
  walk(distDir);
  console.log('[compress-dist] Pre-compressed static assets (.gz) in dist/');
}
