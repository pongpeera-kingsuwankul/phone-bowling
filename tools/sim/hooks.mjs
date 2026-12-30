import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const require = createRequire(import.meta.url);
const rapierDir = path.dirname(require.resolve('@dimforge/rapier3d-compat/package.json'));
export async function resolve(spec, ctx, next) {
  if (spec === 'rapier') return { url: pathToFileURL(path.join(rapierDir, 'rapier.es.js')).href, shortCircuit: true, format: 'module' };
  return next(spec, ctx);
}
