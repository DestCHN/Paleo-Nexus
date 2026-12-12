"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const app = read("js/app.js");
const css = read("css/theme-16-2-3-clarity.css");
const pkg = JSON.parse(read("package.json"));

test("living animal photos are displayed in ZooPedia before a fossil specimen is selected", () => {
  assert.match(app, /function renderZoopediaLivingLibrary\(\)/);
  assert.match(app, /if \(!species\) return renderZoopediaLivingLibrary\(\)/);
  assert.match(app, /makeRelativeImage\(relative, "zoopedia-card-art"\)/);
  assert.match(app, /linkedFossils/);
  assert.match(app, /YAŞAYAN REFERANS/);
  assert.match(css, /zoopedia-library-grid/);
});

test("photo captions use a high-contrast dark plate so white images do not wash out species names", () => {
  assert.match(app, /source-photo-caption/);
  assert.match(app, /species-image-caption/);
  assert.match(css, /source-photo-caption/);
  assert.match(css, /background: rgba\(5, 11, 16, \.91\)/);
  assert.match(css, /color: #ffffff/);
});

test("completed and archived relative research reports are paged one evidence item at a time", () => {
  assert.match(app, /relative-report-index/);
  assert.match(app, /data-action="relative-report-prev"/);
  assert.match(app, /data-action="relative-report-next"/);
  assert.match(app, /data-action="relative-report-index"/);
  assert.match(app, /reportPageIndex/);
  assert.match(css, /relative-report-paged/);
  assert.match(css, /relative-report-pager/);
});

test("readability layer is the final stylesheet and package version is aligned", () => {
  assert.equal(pkg.version, "16.3.0");
  assert.match(read("index.html"), /theme-16-2-3-clarity\.css/);
  assert.match(read("index.html"), /theme-16-2-4-full-species-art\.css/);
  assert.match(read("index.html"), /theme-16-2-5-health-genetics\.css/);
  assert.match(read("preview.html"), /PN \/ 16\.3\.0/);
  assert.match(css, /genome-library-card h3 \{ font-size: 17px/);
});
