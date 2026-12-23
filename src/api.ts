import type {
  GuideRequest,
  LodgingSearchRequest,
  LodgingSearchResult,
  SourceLink,
  TransportSearchResult,
  TripGuide,
  TripQuery,
} from './types/trip';

export class ApiError extends Error {
  links: SourceLink[];
  constructor(message: string, links: SourceLink[] = []) {
    super(message);
    this.links = links;
  }
}

async function post<T>(url: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Não foi possível contactar o servidor. Verifique se está a correr (npm run dev).');
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string; links?: SourceLink[] };
    throw new ApiError(data.error || `Erro do servidor (${res.status}).`, data.links || []);
  }
  return (await res.json()) as T;
}

export const searchTransport = (query: TripQuery) =>
  post<TransportSearchResult>('/api/transport/search', { query });

export const searchLodging = (req: LodgingSearchRequest) =>
  post<LodgingSearchResult>('/api/lodging/search', req);

export const createGuide = (req: GuideRequest) => post<TripGuide>('/api/guide', req);
