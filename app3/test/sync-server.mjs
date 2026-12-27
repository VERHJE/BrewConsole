// Een echte (lokale) sync-server voor de schermtests, met dezelfde code als de Worker.
import http from 'node:http';
import { webcrypto } from 'node:crypto';
import { handleRequest, MemoryStore, sha256Hex } from '../../engine3/sync/server.ts';

const TOKEN = 'token-voor-de-test-0123456789';

export async function startSync() {
  const store = new MemoryStore();
  const env = { store, photos: new MemoryStore(), tokenHashes: [await sha256Hex(webcrypto.subtle, TOKEN)], subtle: webcrypto.subtle, allowOrigin: '*' };
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = chunks.length && req.method !== 'GET' && req.method !== 'DELETE' ? Buffer.concat(chunks) : undefined;
    const r = await handleRequest(new Request(`http://127.0.0.1${req.url}`, { method: req.method, headers: req.headers, body }), env);
    res.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  return { store, url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

/** Vult het scherm Synchroniseren in en drukt op Verbinden. */
export async function connect(page, base, url, phrase = 'correct paard batterij') {
  await page.goto(base + '#/meer/sync');
  await page.fill('input[name=url]', url);
  await page.fill('input[name=token]', TOKEN);
  await page.fill('input[name=phrase]', phrase);
  await page.click('button:text-is("Verbinden")');
}
/** Het afleiden van de sleutel duurt op een trage machine even. */
export const SLOW = { timeout: 60_000 };
