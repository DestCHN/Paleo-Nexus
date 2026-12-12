const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const app = fs.readFileSync(path.join(root, "js", "app.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css", "theme-16-2-5-health-genetics.css"), "utf8");

test("health genetics is registered as a standalone app view", () => {
  assert.match(html, /data-view="healthGenetics"/);
  assert.match(app, /healthGenetics:\s*renderHealthGenetics/);
  assert.match(app, /healthGenetics:\s*"SAĞLIK GENETİĞİ"/);
});

test("health genetics includes four case studies and an interactive inheritance check", () => {
  for (const id of ["cystic-fibrosis", "sickle-cell", "familial-hypercholesterolemia", "huntington"]) {
    assert.match(app, new RegExp(`"${id}"`));
  }
  assert.match(app, /data-action="select-health-condition"/);
  assert.match(app, /data-action="answer-health-quiz"/);
  assert.match(css, /\.health-genetics-layout/);
});
