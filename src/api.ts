import type { GuideRequest, LodgingSearchRequest, LodgingSearchResult, TransportSearchResult, TripGuide, TripQuery } from './types/trip';

async function post<T>(url: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Não foi possível contactar o servidor. Verifique se está a correr (npm run dev).');
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || `Erro do servidor (${res.status}).`);
  }
  return (await res.json()) as T;
}

export const searchTransport = (query: TripQuery) =>
  post<TransportSearchResult>('/api/transport/search', { query });

export const searchLodging = (req: LodgingSearchRequest) =>
  post<LodgingSearchResult>('/api/lodging/search', req);

export const createGuide = (req: GuideRequest) => post<TripGuide>('/api/guide', req);
