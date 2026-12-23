import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const dir = new URL('../js/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.js'));
const code = Object.fromEntries(files.map((f) => [f, readFileSync(new URL(f, dir), 'utf8')]));

// main.js and the lazy screens need a DOM, so no test imports them: check their names here.
test('every named import exists in the module it comes from', () => {
  const exported = (f) => new Set([
    ...[...code[f].matchAll(/^export (?:async )?(?:function|const|let|class) (\w+)/gm)].map((m) => m[1]),
    ...[...code[f].matchAll(/^export \{([^}]*)\}/gm)].flatMap((m) => m[1].split(',').map((n) => n.trim().split(' as ').pop())),
  ]);
  for (const f of files) {
    for (const [, names, from] of code[f].matchAll(/import \{([^}]*)\} from '\.\/([^']+)'/g)) {
      assert.ok(code[from], `${f} imports missing file ${from}`);
      const has = exported(from);
      for (const n of names.split(',').map((x) => x.trim().split(' as ')[0]).filter(Boolean)) {
        assert.ok(has.has(n), `${f}: ${from} has no export "${n}"`);
      }
    }
  }
});

test('shorthand dependencies handed to lazy screens are defined in main.js', () => {
  const src = code['main.js'];
  for (const [, args] of src.matchAll(/init\w+Ui\(\{([^}]*)\}\)/g)) {
    for (const n of args.split(',').map((x) => x.trim()).filter((x) => /^\w+$/.test(x))) {
      assert.match(src, new RegExp(`(function|const|let) ${n}\\b|import \\{[^}]*\\b${n}\\b[^}]*\\}`), `main.js passes undefined "${n}"`);
    }
  }
});
