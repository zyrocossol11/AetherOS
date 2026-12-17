import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleProxyRequest } from '../src/server/proxyHandler';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await handleProxyRequest(req, res);
}
