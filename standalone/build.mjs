/* ============================================================
   THE STANDALONE BUILD
   The same game as the artifact, made into one page that asks
   nobody else for anything: three, the fonts and every module are
   inside index.html. It opens from a disk by double-clicking, or
   from any web address, where it can be installed as an app too.

     cd standalone && npm install && npm run build

   out: standalone/dist/  (index.html alone is enough to play)
   ============================================================ */
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';

const here = f => new URL(f, import.meta.url);
const read = (f, as = 'utf8') => readFileSync(here(f), as);

/** Swap one thing for another, and stop if the page has changed under us. */
const swap = (s, from, to) => {
  const parts = s.split(from);
  if (parts.length !== 2) throw new Error(`index.html: expected one match for ${from}, found ${parts.length - 1}`);
  return parts.join(to);
};

const bundle = async entry => {
  const out = await build({
    entryPoints: [here(entry).pathname], bundle: true, format: 'esm', target: 'es2022',
    minify: true, write: false, legalComments: 'none', nodePaths: [here('node_modules').pathname],
  });
  // nothing in the code may look like the end of the script it stands in
  return out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
};

const FONTS = [['Cinzel', 'cinzel', [500, 600, 700]], ['Barlow Semi Condensed', 'barlow-semi-condensed', [400, 500, 600, 700]]];
const fonts = FONTS.flatMap(([family, id, weights]) => weights.map(w => {
  const data = read(`node_modules/@fontsource/${id}/files/${id}-latin-${w}-normal.woff2`, 'base64');
  return `@font-face{font-family:'${family}';font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${data}) format('woff2')}`;
})).join('\n');

const head = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<!-- Unofficial fan work, not for sale. Licences of three.js and the fonts: licences.txt -->
<meta name="robots" content="noindex">
<meta name="theme-color" content="#070a0e">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Four Corners">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="manifest" href="app.webmanifest">
<link rel="icon" href="icon-192.png">
<link rel="apple-touch-icon" href="icon-180.png">
`;

let page = read('../index.html');
page = swap(page, /<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/, `<style>\n${fonts}\n#homeNote{margin:0 auto 22px;max-width:44ch;font-size:14px;line-height:1.5;color:var(--ink-dim)}\n</style>`);
page = swap(page, /<script type="importmap">[\s\S]*?<\/script>/, '');
const [wrap, game] = [await bundle('wrap.js'), await bundle('../main.js')];
page = swap(page, '<script type="module" src="./main.js"></script>',
  `<script type="module">const BUILD='%BUILD%';${wrap}</script>\n<script type="module">${game}</script>`);
page = swap(page, '<canvas id="stage"></canvas>', '</head>\n<body>\n<canvas id="stage"></canvas>');
page = `${head}${page}\n</body>\n</html>\n`;

const version = createHash('sha256').update(page).digest('hex').slice(0, 12);
page = swap(page, '%BUILD%', version);

const left = page.match(/(?:src|href)="https?:[^"]*"|cdn\.jsdelivr|fonts\.g(?:oogleapis|static)/);
if (left) throw new Error(`still asks for ${left[0]}`);

rmSync(here('dist'), { recursive: true, force: true });
mkdirSync(here('dist'));
writeFileSync(here('dist/index.html'), page);
writeFileSync(here('dist/version.txt'), version + '\n');
// without one, some hosts answer every wrong address with the whole game
writeFileSync(here('dist/404.html'), '<!DOCTYPE html><meta charset="utf-8"><title>The Four Corners</title><p>Nothing down this road. <a href="/">Back to the Four Corners</a></p>\n');
for (const f of ['sw.js', 'app.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png']) copyFileSync(here(f), here('dist/' + f));
writeFileSync(here('dist/licences.txt'), [['three.js', 'three'], ['Cinzel', '@fontsource/cinzel'], ['Barlow Semi Condensed', '@fontsource/barlow-semi-condensed']]
  .map(([name, dir]) => `${name}\n${'='.repeat(name.length)}\n\n${read(`node_modules/${dir}/LICENSE`)}`).join('\n\n'));
console.log(`dist/index.html ${version} ${(page.length / 1e6).toFixed(2)} MB`);
