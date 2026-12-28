/**
 * Tests for what ACTUALLY exists in this repo: the static public-site
 * fragment (index.html + site.css/js). The backend described in README.md
 * (server/, portals, tests/journeys) is not present in this checkout, so
 * these tests deliberately cover only the fragment + the Netlify build —
 * and say so. They replace the previous false-green `npm test`
 * (0 tests, exit 0) flagged in PHASE1-STILL-FORM-AUDIT.md.
 */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('frontend fragment files exist and are non-trivial', () => {
  for (const f of ['index.html', 'site.css', 'site.js', 'home.css', 'home.js']) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} missing`);
    assert.ok(read(f).length > 1000, `${f} suspiciously small`);
  }
  for (const f of ['sitemap.xml', 'robots.txt']) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} missing`);
    assert.ok(read(f).length > 100, `${f} suspiciously small`);
  }
});

test('site.js and home.js parse as valid scripts', () => {
  for (const f of ['site.js', 'home.js']) {
    assert.doesNotThrow(() => new vm.Script(read(f), { filename: f }), `${f} has a syntax error`);
  }
});

test('index.html wires site.css/site.js and exposes the hooks site.js needs', () => {
  const html = read('index.html');
  assert.match(html, /href="\/site\.css"/);
  assert.match(html, /src="\/site\.js"/);
  for (const hook of ['id="siteSearch"', 'id="siteSearchInput"', 'id="locateForm"', 'id="mobileMenu"', 'id="motionToggle"', 'data-location-label', 'data-reveal']) {
    assert.ok(html.includes(hook), `index.html missing hook ${hook} that site.js expects`);
  }
});

test('every local asset index.html depends on exists in the repo (known gaps fail here)', () => {
  const html = read('index.html');
  const siteCss = read('site.css');
  const refs = new Set();
  for (const m of html.matchAll(/(?:src|href)="(\/(?:public|delivery)\/[^"]+)"/g)) refs.add(m[1]);
  for (const m of siteCss.matchAll(/url\('(\/(?:public|delivery)\/[^']+)'\)/g)) refs.add(m[1]);
  // These assets were referenced but never uploaded (see audit B5).
  // The test names them explicitly so the gap is visible, not silent:
  // if an asset gets added, this test FAILS until the list is updated —
  // by design, so nobody "fixes" the audit by accident.
  const knownMissing = new Set([
    '/delivery/fonts/dm-sans-latin-wght-normal.woff2',
    '/public/assets/brand.css',
    '/public/assets/fonts/dm-sans-latin-ext.woff2',
    '/public/assets/fonts/fraunces-latin-wght-italic.woff2',
    '/public/assets/fonts/fraunces-latin-wght-normal.woff2',
    '/public/assets/fonts/noto-devanagari-400.woff2',
    '/public/assets/fonts/noto-devanagari-700.woff2',
    '/public/assets/nearbuy-logo.png',
    '/public/assets/site/courier.jpg',
    '/public/assets/site/hero-street.jpg',
    '/public/assets/site/shopkeeper.jpg',
  ]);
  const actuallyMissing = [...refs].filter((a) => !fs.existsSync(path.join(ROOT, a))).sort();
  assert.deepEqual(
    actuallyMissing,
    [...knownMissing].sort(),
    'missing-asset set changed — update this list and PHASE1-STILL-FORM-AUDIT.md (B5) together',
  );
});

test('netlify build: fails without NEARBUY_API_ORIGIN, publishes allowlist only', () => {
  const tool = path.join(ROOT, 'tools/build-netlify.cjs');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'nbdist-'));
  try {
    assert.throws(
      () => execFileSync(process.execPath, [tool, out], { env: { ...process.env, NEARBUY_API_ORIGIN: '' }, stdio: 'pipe' }),
      /NEARBUY_API_ORIGIN/,
    );
    execFileSync(process.execPath, [tool, out], {
      env: { ...process.env, NEARBUY_API_ORIGIN: 'https://backend.example.test' },
      stdio: 'pipe',
    });
    const published = fs.readdirSync(out).sort();
    assert.deepEqual(published, ['_redirects', 'home.css', 'home.js', 'index.html', 'robot.txt'.replace('robot', 'robots'), 'site.css', 'site.js', 'sitemap.xml'].sort());
    const redirects = fs.readFileSync(path.join(out, '_redirects'), 'utf8');
    assert.match(redirects, /\/api\/\* {2}https:\/\/backend\.example\.test\/api\/:splat {2}200/);
    assert.ok(!published.includes('package.json'), 'package.json must not be published');
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});
