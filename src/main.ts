import './styles.css';
import { app } from './app';
import { sha256 } from './data/export';
import { indexManifest, loadManifest, validateManifest } from './stimuli/manifest';
import { renderMonitor } from './ui/monitor';
import { renderResearcher } from './ui/researcher';
import { renderResults } from './ui/results';
import { renderRun } from './ui/run';

const root = document.getElementById('app')!;

async function boot() {
  if (location.hash.startsWith('#/monitor')) return renderMonitor(root);
  try {
    const manifest = await loadManifest();
    app.manifestErrors = validateManifest(manifest);
    app.manifestHash = await sha256(JSON.stringify(manifest));
    app.idx = indexManifest(manifest);
  } catch (err) {
    root.innerHTML = `<div class="fatal"><h1>No se pudo cargar el manifiesto de estímulos</h1><p>${(err as Error).message}</p>
      <p>Ejecuta la aplicación con <code>npm run dev</code> o <code>npm run preview</code> (no abrir index.html directamente).</p></div>`;
    return;
  }
  route();
  window.addEventListener('hashchange', route);
}

function route() {
  const r = location.hash.replace(/^#\/?/, '');
  if (r.startsWith('run')) void renderRun(root);
  else if (r.startsWith('results')) renderResults(root);
  else if (r.startsWith('monitor')) renderMonitor(root);
  else renderResearcher(root);
}

void boot();
