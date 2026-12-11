// Build usado pela Vercel (ver vercel.json).
// 1) Copia o site estático da raiz para dist/, sem mudar nada.
// 2) Gera o blog com o Astro em dist/blog/.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dist = path.join(root, 'dist');

// O que NÃO vai para o site publicado.
const SKIP = new Set([
  '.git', '.github', '.vercel', '.astro', '.vscode', 'node_modules', 'dist', '_blog', 'scripts',
  'package.json', 'package-lock.json', 'astro.config.mjs', 'cms.config.mjs', 'keystatic.config.ts', 'tsconfig.json',
  'vercel.json', '.gitignore', 'README.md', 'CLAUDE.md', 'blog',
]);

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
for (const name of fs.readdirSync(root)) {
  if (SKIP.has(name) || name.startsWith('.')) continue;
  fs.cpSync(path.join(root, name), path.join(dist, name), { recursive: true });
}
console.log('✓ site estático copiado para dist/');

execSync('npx astro build', { cwd: root, stdio: 'inherit' });
console.log('✓ blog gerado em dist/blog/');

// 3) Versiona os arquivos compartilhados de /assets (CSS e JS) pelo conteúdo.
// O Cloudflare guarda /assets/* por um ano como "immutable": sem versão na URL,
// um nó da borda pode seguir servindo um visual.css antigo depois de um deploy.
// Foi o que aconteceu em dez/2026: o HTML novo chegava com a folha de estilo
// antiga, os links "Entrar"/"Começar grátis" do menu do celular apareciam no
// desktop e o topo da home perdia o layout. Com ?v=<hash>, cada versão do
// arquivo tem uma URL própria.
import crypto from 'node:crypto';
const VERSIONED = ['assets/visual.css', 'assets/consent.js', 'assets/track.js'];
const versions = Object.fromEntries(VERSIONED.map((rel) => {
  const buf = fs.readFileSync(path.join(dist, rel));
  return ['/' + rel, crypto.createHash('sha256').update(buf).digest('hex').slice(0, 10)];
}));
let touched = 0;
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { walk(full); continue; }
    if (!entry.name.endsWith('.html')) continue;
    let html = fs.readFileSync(full, 'utf8');
    let changed = false;
    for (const [url, v] of Object.entries(versions)) {
      const re = new RegExp(`(["'])${url.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?:\\?v=[0-9a-f]+)?\\1`, 'g');
      const next = html.replace(re, `$1${url}?v=${v}$1`);
      if (next !== html) { html = next; changed = true; }
    }
    if (changed) { fs.writeFileSync(full, html); touched++; }
  }
})(dist);
console.log(`✓ ${touched} páginas com /assets versionado`);
