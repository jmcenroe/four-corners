/* Everybody's face is his own. J: "They all look the same and none fit the theme." */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready, A, H } from './figures.mjs';

const skip = ready ? false : 'needs three: npm --prefix standalone ci';
/** A face as numbers: how far out it is over a patch from brow to chin, in heads. */
const mask = look => {
  const at = H.onFace(look, { hr: 1, yHead: 0 }), out = [];
  for (let y = 0.2; y > -1.1; y -= 0.06) for (let a = 0; a <= 0.9; a += 0.09) out.push(...at(a, y));
  return out;
};
const apart = (a, b) => Math.sqrt(a.reduce((n, v, i) => n + (v - b[i]) ** 2, 0) / a.length);

test('no two in a row have the same face, the same hair or the same bones', { skip }, () => {
  for (const kin of ['folk', 'labour', 'noble', 'scholar', 'adem', 'outlaw']) for (const woman of [false, true]) {
    if (woman && (kin === 'labour' || kin === 'outlaw')) continue;
    const all = Array.from({ length: 24 }, (_, i) => H.looks(i, kin, { woman })), shapes = all.map(mask);
    assert.deepEqual(H.looks(7, kin, { woman }), all[7], 'a face has to be the same tomorrow');
    for (let i = 1; i < all.length; i++) assert.ok(apart(shapes[i], shapes[i - 1]) > 0.008, `${kin} ${i} and the one before: ${apart(shapes[i], shapes[i - 1]).toFixed(4)}`);
    const heads = new Set(all.map(o => `${o.hairStyle} ${o.hair} ${o.beardStyle} ${!!o.beard}`));
    assert.ok(heads.size >= 12, `${kin}: ${heads.size} heads of hair in 24`);
  }
});

test('the crowd is more than five people, and people with names are nobody else', { skip }, () => {
  const heads = make => { const g = []; make().traverse(m => { if (m.isSkinnedMesh && !g.length) g.push(...m.geometry.attributes.position.array); }); return g.reduce((n, v, i) => (n * 31 + Math.round(v * 1e4) * (i % 7 + 1)) % 1e9, 7); };
  assert.equal(new Set(Array.from({ length: 30 }, (_, i) => heads(() => A.makeTraveller(i, false, true)))).size, 30);
  assert.notEqual(heads(() => A.makeNoble(2, true, 'ambrose')), heads(() => A.makeNoble(2, true)));
});

test('eyes, nose and mouth are where a grown person has them', { skip }, () => {
  for (let i = 0; i < 40; i++) {
    const at = H.onFace(H.looks(i, 'folk'), { hr: 1, yHead: 0 }), ridge = y => at(0, y)[2];
    let tip = 0; for (let y = 0; y > -0.7; y -= 0.01) if (ridge(y) > ridge(tip)) tip = y;
    assert.ok(tip < -0.24 && tip > -0.50, `the tip of nose ${i} is at ${tip.toFixed(2)}`);
    assert.ok(ridge(tip) - at(0.335, 0)[2] > 0.2, `nose ${i} hardly stands out`);
  }
});
