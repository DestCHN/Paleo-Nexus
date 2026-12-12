const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');

test('16.2.4 full-species-art layer follows the 16.2.3 clarity and other UI themes', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const previous = html.indexOf('css/theme-13.css');
  const compact = html.indexOf('css/theme-14-compact.css');
  const laboratory = html.indexOf('css/theme-16-2-0-research-complex.css');
  const audio = html.indexOf('css/theme-16-2-1-audio.css');
  const readability = html.indexOf('css/theme-16-2-2-readability.css');
  const clarity = html.indexOf('css/theme-16-2-3-clarity.css');
  const fullArt = html.indexOf('css/theme-16-2-4-full-species-art.css');
  const health = html.indexOf('css/theme-16-2-5-health-genetics.css');
  assert.ok(previous >= 0 && compact > previous && laboratory > compact && audio > laboratory && readability > audio && clarity > readability && fullArt > clarity && health > fullArt, 'health genetics layer must follow the full species art layer');
  assert.match(html, /PN \/ 16\.3\.0/);
  assert.doesNotMatch(html, /AUDIO CONTINUITY|RESEARCH FIX/i);
});

test('compact UI provides a viewport-bound shell and independent content scrolling', () => {
  const css = fs.readFileSync(path.join(root, 'css/theme-14-compact.css'), 'utf8');
  assert.match(css, /height:\s*100dvh\s*!important/);
  assert.match(css, /#view-root\s*\{[\s\S]*?overscroll-behavior:\s*contain/);
  assert.match(css, /\.sidebar\s*\{[\s\S]*?overflow-y:\s*auto/);
  assert.match(css, /\.dialog-card\s*\{[\s\S]*?max-height:\s*calc\(100dvh - 24px\)/);
  assert.match(css, /\.dialog-content\s*\{[\s\S]*?overflow-y:\s*auto/);
});

test('compact UI reflows catalogs and laboratory layouts at smaller widths', () => {
  const css = fs.readFileSync(path.join(root, 'css/theme-14-compact.css'), 'utf8');
  assert.match(css, /\.paleo-dossier-grid\s*\{[\s\S]*?repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css, /@media\s*\(max-width:\s*1220px\)/);
  assert.match(css, /@media\s*\(max-width:\s*1020px\)/);
  assert.match(css, /@media\s*\(max-height:\s*820px\)/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
});

test("16.2.1 audio engine and 16.2.4 full-art stylesheet loads before the app", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.match(html, /theme-16-2-1-audio\.css/);
  assert.match(html, /theme-16-2-2-readability\.css/);
  assert.match(html, /theme-16-2-3-clarity\.css/);
  assert.match(html, /theme-16-2-4-full-species-art\.css/);
  assert.ok(html.indexOf("js/audio-engine.js") < html.indexOf("js/app.js"));
});
