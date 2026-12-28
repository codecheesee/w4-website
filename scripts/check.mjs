import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const errors = [];
const warnings = [];

function fail(msg) {
  errors.push(msg);
}

function readText(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

function exists(rel) {
  return fs.existsSync(path.join(root, rel));
}

function sha256(rel) {
  const hash = createHash('sha256');
  hash.update(fs.readFileSync(path.join(root, rel)));
  return hash.digest('hex');
}

// 1. Required runtime files exist
for (const file of ['index.html', 'atelier.css', 'planner.js', 'atelier.js', 'report.html', 'report.css', 'report.js']) {
  if (!exists(file)) fail(`Missing required file: ${file}`);
}

if (errors.length === 0) {
  // 2. JavaScript syntax check
  for (const jsFile of ['planner.js', 'atelier.js', 'report.js', 'worker/audit-api.js']) {
    if (!exists(jsFile)) continue;
    try {
      execFileSync(process.execPath, ['--check', jsFile], { stdio: 'pipe' });
    } catch (err) {
      fail(`JS syntax error in ${jsFile}: ${err.stderr?.toString() || err.message}`);
    }
  }

  const html = readText('index.html');
  const css = readText('atelier.css');
  const planner = readText('planner.js');
  const js = readText('atelier.js');
  const reportHtml = readText('report.html');
  const reportCss = readText('report.css');
  const reportJs = readText('report.js');

  // 3. Required HTML document metadata
  if (!/^<!DOCTYPE html>/i.test(html.trim())) fail('index.html missing <!DOCTYPE html>');
  if (!/<html[^>]*\blang=["']en["']/i.test(html)) fail('index.html missing lang="en" on <html>');
  if (!/<meta[^>]*charset=/i.test(html)) fail('index.html missing charset meta');
  if (!/<meta[^>]*name=["']viewport["']/i.test(html)) fail('index.html missing viewport meta');
  if (!/<title>[^<]+<\/title>/i.test(html)) fail('index.html missing <title>');
  if (!/<meta[^>]*name=["']description["']/i.test(html)) fail('index.html missing meta description');

  // 4. Verify local asset references in HTML (href, src, srcset) and CSS (url)
  const assetRefs = new Set();
  for (const m of html.matchAll(/(?:href|src)=["']([^"']+)["']/gi)) {
    const val = m[1].trim();
    if (!val || /^(?:https?:|mailto:|tel:|data:|#)/i.test(val)) continue;
    assetRefs.add(val.split(/[?#]/)[0]);
  }
  for (const m of html.matchAll(/srcset=["']([^"']+)["']/gi)) {
    for (const part of m[1].split(',')) {
      const url = part.trim().split(/\s+/)[0];
      if (!url || /^(?:https?:|data:)/i.test(url)) continue;
      assetRefs.add(url.split(/[?#]/)[0]);
    }
  }
  for (const m of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
    const val = m[1].trim();
    if (!val || /^(?:https?:|data:|#)/i.test(val)) continue;
    assetRefs.add(val.split(/[?#]/)[0]);
  }

  for (const ref of assetRefs) {
    if (!exists(ref)) fail(`Broken local asset reference: ${ref}`);
  }

  // 5. Verify internal fragment anchors resolve
  const ids = new Set([...html.matchAll(/\bid=["']([^"']+)["']/gi)].map(m => m[1]));
  for (const m of html.matchAll(/\bhref=["']#([^"']+)["']/gi)) {
    const id = m[1];
    if (!ids.has(id)) fail(`Broken internal anchor link: #${id}`);
  }

  // 6. Guard against leaked local paths or private reference URLs in runtime files
  const forbidden = [
    { re: /\blocalhost\b/i, label: 'localhost URL' },
    { re: /\b127\.0\.0\.1\b/, label: '127.0.0.1 URL' },
    { re: /file:\/\/\//i, label: 'file:// URL' },
    { re: /[A-Z]:\\/, label: 'Windows absolute path' },
    { re: /chatgpt\.site/i, label: 'private chatgpt.site reference URL' }
  ];
  for (const [name, content] of [['index.html', html], ['atelier.css', css], ['planner.js', planner], ['atelier.js', js], ['report.html', reportHtml], ['report.css', reportCss], ['report.js', reportJs]]) {
    for (const rule of forbidden) {
      if (rule.re.test(content)) fail(`${name} contains forbidden ${rule.label}`);
    }
  }

  // 7. Verify untouched reference assets still match SHA256SUMS.txt
  if (exists('SHA256SUMS.txt')) {
    const evolved = new Set(['index.html', 'atelier.css', 'atelier.js']);
    const lines = readText('SHA256SUMS.txt').split(/\r?\n/).filter(Boolean);
    for (const line of lines) {
      const m = line.match(/^([a-f0-9]{64})\s+(.+)$/);
      if (!m) continue;
      const [, expected, rel] = m;
      if (evolved.has(rel)) continue;
      if (!exists(rel)) {
        fail(`Reference asset missing: ${rel}`);
      } else if (sha256(rel) !== expected) {
        warnings.push(`Reference asset checksum changed: ${rel}`);
      }
    }
  }

  console.log(`Checked ${assetRefs.size} local asset refs and ${ids.size} DOM ids.`);
}

for (const w of warnings) console.warn(`WARN: ${w}`);

if (errors.length > 0) {
  for (const e of errors) console.error(`ERROR: ${e}`);
  process.exit(1);
}

console.log('All W4 static checks passed.');
