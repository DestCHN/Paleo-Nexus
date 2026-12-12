"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "js", "app.js"), "utf8");
const css = fs.readFileSync(path.join(root, "css", "theme-13.css"), "utf8");

 test("genetics stage transition uses complementary DNA base pairing, not identical characters", () => {
    assert.match(app, /const mismatchCount = \[\.\.\.sample\.currentSequence\]\.reduce\(\(sum, base, index\) => sum \+ Number\(!isComplementaryPair\(sample\.referenceSequence\[index\], base\)\), 0\)/);
    assert.doesNotMatch(app, /base !== sample\.referenceSequence\[index\]/);
});

test("fully paired DNA does not show a fake active nucleotide at position 01", () => {
    assert.match(app, /const hasMismatches = mismatches\.length > 0/);
    assert.match(app, /state\.selectedBaseIndex = null/);
    assert.match(app, /\$\{paired\}\/\$\{bases\.length\} baz çifti doğru eşleşti/);
    assert.match(app, /Dizi kalite kontrolüne geç/);
});

test("RNA transcript shows both antiparallel DNA strands and correctly transcribed mRNA", () => {
    assert.match(app, /function rnaComplementaryBase\(templateBase\)/);
    assert.match(app, /const rna = templateStrand\.map\(\(base\) => rnaComplementaryBase\(base\)\)/);
    assert.match(app, /DNA KODLAYAN İPLİK/);
    assert.match(app, /DNA KALIP İPLİĞİ/);
    assert.match(app, /mRNA TRANSKRİPTİ/);
    assert.match(app, /5′ → 3′/);
    assert.match(app, /3′ → 5′/);
    assert.match(app, /kodlayan DNA ipliğiyle T yerine U kullanımı dışında tutarlı/);
});

test("DNA and RNA information button opens a structured scientific hint guide", () => {
    assert.match(app, /data-action="open-dna-rna-help"/);
    assert.match(app, /if \(action === "open-dna-rna-help"\) return openDnaRnaHelp\(\)/);
    for (const phrase of ["Hızlı ipucu", "antiparalel", "fosfodiester", "RNA polimeraz", "mRNA", "tRNA", "rRNA", "24 baz"]) assert.ok(app.includes(phrase), `missing DNA/RNA guide phrase: ${phrase}`);
    assert.match(css, /\.dna-rna-help-dialog/);
    assert.match(css, /\.dna-sequence-complete/);
});
