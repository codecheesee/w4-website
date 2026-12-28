import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const outDir = path.join(root, 'dist');
const envArg = process.argv.find(a => a.startsWith('--env='));
const buildEnv = envArg ? envArg.slice('--env='.length) : (process.env.BUILD_ENV || 'production');

// Reset output directory cleanly
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(path.join(outDir, 'assets'), { recursive: true });

// Core runtime files
const rootFiles = ['index.html', 'atelier.css', 'planner.js', 'atelier.js', 'report.html', 'report.css', 'report.js'];
for (const file of rootFiles) {
  fs.copyFileSync(path.join(root, file), path.join(outDir, file));
}

// Copy runtime assets (includes fonts, SIL OFL licenses, responsive WebP, favicon, grain)
// Excludes reference-only SVGs not loaded by index.html/atelier.css
const skipAssets = new Set(['hero-inline.svg', 'w4.svg']);
const assetEntries = fs.readdirSync(path.join(root, 'assets'), { withFileTypes: true });
for (const entry of assetEntries) {
  if (!entry.isFile() || skipAssets.has(entry.name)) continue;
  fs.copyFileSync(path.join(root, 'assets', entry.name), path.join(outDir, 'assets', entry.name));
}

// GitHub Pages: bypass Jekyll processing
fs.writeFileSync(path.join(outDir, '.nojekyll'), '');

// Cloudflare Pages / static host security & caching headers
const headers = `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/index.html
  Cache-Control: public, max-age=0, must-revalidate

/atelier.css
  Cache-Control: public, max-age=3600, must-revalidate

/atelier.js
  Cache-Control: public, max-age=3600, must-revalidate

/planner.js
  Cache-Control: public, max-age=3600, must-revalidate

/report.html
  Cache-Control: public, max-age=0, must-revalidate

/report.css
  Cache-Control: public, max-age=3600, must-revalidate

/report.js
  Cache-Control: public, max-age=3600, must-revalidate

/assets/*
  Cache-Control: public, max-age=31536000, immutable
`;
fs.writeFileSync(path.join(outDir, '_headers'), headers);

// Build metadata for verifying deployed revision
const buildInfo = {
  environment: buildEnv,
  commit: process.env.GITHUB_SHA ? process.env.GITHUB_SHA.slice(0, 7) : 'local',
  ref: process.env.GITHUB_REF_NAME || 'local',
  builtAt: new Date().toISOString()
};
fs.writeFileSync(path.join(outDir, 'build-info.json'), JSON.stringify(buildInfo, null, 2) + '\n');

// Report bundle size
function dirSize(dir) {
  let total = 0;
  let count = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = dirSize(full);
      total += sub.total;
      count += sub.count;
    } else {
      total += fs.statSync(full).size;
      count += 1;
    }
  }
  return { total, count };
}

const stats = dirSize(outDir);
console.log(`Built dist/ (${buildEnv}) — ${stats.count} files, ${(stats.total / 1024).toFixed(1)} KB total.`);
