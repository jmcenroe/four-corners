/* The code hangs together: it parses, every name a module asks another for
   is there, and the debug hook is not on its way to the live game. The
   modules that draw need three and a browser, so these read the text. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const root = new URL('../', import.meta.url);
const files = readdirSync(root).filter(f => f.endsWith('.js'));
const text = Object.fromEntries(files.map(f => [f, readFileSync(new URL(f, root), 'utf8')]));
const bare = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const names = list => list.split(',').map(s => s.trim()).filter(Boolean);

test('every module parses', () => {
  for (const f of files) {
    const r = spawnSync(process.execPath, ['--check', '--input-type=module'], { input: text[f], encoding: 'utf8' });
    assert.equal(r.status, 0, `${f}\n${r.stderr}`);
  }
});

test('every import names something its module exports', () => {
  const out = {};
  for (const f of files) {
    const s = bare(text[f]);
    out[f] = new Set([...s.matchAll(/^export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([\w$]+)/gm)].map(m => m[1]));
    for (const m of s.matchAll(/^export\s*\{([^}]*)\}/gm)) for (const n of names(m[1])) out[f].add(n.split(/\s+as\s+/).pop());
  }
  let seen = 0;
  for (const f of files) {
    for (const m of bare(text[f]).matchAll(/^import\s*\{([^}]*)\}\s*from\s*'\.\/([\w.-]+)'/gm)) {
      assert.ok(out[m[2]], `${f} imports from ${m[2]}, which does not exist`);
      for (const n of names(m[1])) {
        seen++;
        const want = n.split(/\s+as\s+/)[0];
        assert.ok(out[m[2]].has(want), `${f} imports ${want}, which ${m[2]} does not export`);
      }
    }
  }
  assert.ok(seen > 50, `only ${seen} imports found: this check has stopped reading them`);
});

test('the debug hook is not in main.js', () => {
  assert.doesNotMatch(bare(text['main.js']), /__g\b/);
});

test('nothing asks through a box the artifact frame refuses', () => {
  for (const f of files) assert.doesNotMatch(bare(text[f]), /(?<![\w.$])(?:confirm|alert|prompt)\(/, f);
});

test('every door that opens has a room behind it, and somebody to ask', () => {
  const town = bare(text['town.js'] + text['severen.js']);
  const kinds = [...town.matchAll(/\bopens\([^;]*?'([a-z]+)',/g), ...town.matchAll(/\btavern\((?:-?\d+, -?\d+|\.\.\.fromQuay\(-?\d+, -?\d+\)), '([a-z]+)'/g)].map(m => m[1]);
  assert.ok(new Set(kinds).size >= 9, `only ${kinds} found: this check has stopped reading them`);
  const hosts = text['indoors.js'].match(/const HOSTS = \{([\s\S]*?)\n\};/)[1];
  for (const k of kinds) {
    assert.match(text['rooms.js'], new RegExp(`\\n  ${k}: \\{|'${k}'`), `no room for ${k}`);
    assert.match(hosts, new RegExp(`\\n  ${k}: \\{ who:`), `nobody at the bar in ${k}`);
  }
});

test('nothing one part of the game calls itself is taken by another', () => {
  const out = Object.create(null);
  for (const f of ['pace.js', 'folk.js', 'fight.js', 'bounds.js', 'wreck.js', 'indoors.js', 'trade.js', 'shops.js', 'goals.js', 'student.js', 'lifts.js', 'sympathy.js', 'door.js']) {
    for (const m of bare(text[f]).split(/^export const \w+ = \{$/m).pop().matchAll(/^  (?:get )?([a-zA-Z_]+)\([^)]*\) \{/gm)) {
      assert.ok(!out[m[1]], `${m[1]} is in ${out[m[1]]} and ${f}`);
      out[m[1]] = f;
    }
  }
  const game = bare(text['game.js']);
  assert.ok(Object.keys(out).length > 50, 'this check has stopped reading them');
  for (const n of Object.keys(out)) assert.doesNotMatch(game, new RegExp(`^  (?:async |get )?${n}\\(.*\\{|this\\.${n} = `, 'm'), `${n} is in game.js and ${out[n]}`);
});
