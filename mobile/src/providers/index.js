/* Provider registry (same contract as background/providers/index.js). */
import mymemory from './mymemory';
import gemini from './gemini';

const providers = [mymemory, gemini];

export function getProvider(id) {
  return providers.find((p) => p.id === id) || mymemory;
}
export function listProviders() {
  return providers.map((p) => ({ id: p.id, name: p.name }));
}
