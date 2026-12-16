import { readFileSync, writeFileSync } from 'node:fs';

const directory = new URL('../dist-review/', import.meta.url);
const read = path => readFileSync(new URL(path, directory), 'utf8');
const html = read('index.html');
const script = /<script\b[^>]*src="([^"]+)"[^>]*><\/script>/;
const style = /<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/;
if (!script.test(html) || !style.test(html)) {
  throw new Error('No se encontraron los recursos de la versión de revisión.');
}
const license = read('THIRD-PARTY-LICENSES.md');
const review = html
  .replace(script, (_, path) => '<script type="module">' + read(path).replace(/<\/script/gi, '<\\/script') + '</script>')
  .replace(style, (_, path) => '<style>' + read(path) + '</style>')
  .replace('</body>', () => '<script type="text/plain" id="third-party-licenses">\n' + license + '</script>\n</body>');

writeFileSync(new URL('bazan-a-la-mesa-mensual.html', directory), review);
