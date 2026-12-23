import { setRuntimeEnv } from '../server/env.js';
import { handleApiRequest } from '../server/router.js';
import { createD1Store } from './d1Store.js';
import type { WorkerEnv } from './types.js';

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed =
    origin &&
    /^https?:\/\/(localhost(:\d+)?|127\.0\.0\.1(:\d+)?|(www\.)?fairtryp\.com)$/i.test(origin)
      ? origin
      : 'https://fairtryp.com';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    setRuntimeEnv({
      SERPAPI_KEY: env.SERPAPI_KEY,
      GEMINI_API_KEY: env.GEMINI_API_KEY,
      GEMINI_MODEL: env.GEMINI_MODEL,
      AUTH_SECRET: env.AUTH_SECRET,
    });

    const url = new URL(request.url);
    const origin = request.headers.get('Origin');

    // Redireciona www.fairtryp.com para o domínio canónico fairtryp.com
    if (url.hostname === 'www.fairtryp.com') {
      url.hostname = 'fairtryp.com';
      return Response.redirect(url.toString(), 301);
    }

    if (url.pathname.startsWith('/api/')) {
      const headers = corsHeaders(origin);

      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers });
      }

      if (!env.DB) {
        return new Response(
          JSON.stringify({
            error:
              'Base de dados D1 (binding DB) não configurada no Cloudflare Worker. Configure wrangler.toml e execute o schema.sql.',
          }),
          {
            status: 500,
            headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
          }
        );
      }

      let body: unknown = undefined;
      if (request.method === 'POST' || request.method === 'PUT' || request.method === 'PATCH') {
        try {
          body = await request.json();
        } catch {
          body = {};
        }
      }

      const result = await handleApiRequest({
        method: request.method,
        pathname: url.pathname,
        body,
        authHeader: request.headers.get('Authorization'),
        store: createD1Store(env.DB),
      });

      return new Response(JSON.stringify(result.body), {
        status: result.status,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          ...headers,
        },
      });
    }

    // Serve o frontend estático (dist/) via Cloudflare Workers Static Assets
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Fairtryp API ativa em fairtryp.com', { status: 200 });
  },
};
