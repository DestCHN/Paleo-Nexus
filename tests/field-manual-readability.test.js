const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css/theme-16-2-2-readability.css'), 'utf8');

test('field preservation protocol shows one evidence question per page with previous and next controls', () => {
  assert.match(app, /function renderPreservationProtocol\(guide, discoveries\)/);
  assert.match(app, /const pageIndex = Math\.max\(0, Math\.min\(entries\.length - 1/);
  assert.match(app, /class="preservation-task-page preservation-task/);
  assert.match(app, /data-action="preservation-page"/);
  assert.match(app, /Sonraki kanıt/);
  assert.match(app, /guide\.preservationPage = pageIndex/);
  assert.match(css, /\.preservation-task-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(css, /\.preservation-pager\s*\{/);
});

test('field manual dialog is widened, balanced and responsive rather than squeezing copy', () => {
  assert.match(css, /width:\s*min\(1360px,\s*calc\(100vw - 40px\)\)\s*!important/);
  assert.match(css, /grid-template-columns:\s*minmax\(320px,\s*\.38fr\)\s*minmax\(0,\s*\.62fr\)/);
  assert.match(css, /@media\s*\(max-width:\s*1120px\)/);
  assert.match(css, /@media\s*\(max-width:\s*720px\)/);
  assert.match(css, /\.field-guide-step-copy small[\s\S]*?font-size:\s*12px/);
});

test('research and genome explanatory copy uses readable type sizes and distinct local bioreactor illustrations', () => {
  assert.match(css, /\.lab-station-description[\s\S]*?font-size:\s*12px/);
  assert.match(css, /\.genome-library-record-line strong[\s\S]*?font-size:\s*11px/);
  const details = app.slice(app.indexOf('function openIncubationSettingHelp'), app.indexOf('function updateIncubationPreview'));
  assert.match(details, /thermal-stability\.svg/);
  assert.match(details, /resource-balance\.svg/);
  assert.match(details, /development-tempo\.svg/);
  for (const file of ['thermal-stability.svg', 'resource-balance.svg', 'development-tempo.svg']) {
    const svg = fs.readFileSync(path.join(root, 'assets/illustrations', file), 'utf8');
    assert.match(svg, /<svg[\s>]/);
    assert.match(svg, /viewBox=/);
  }
});
