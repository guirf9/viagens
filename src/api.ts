import type {
  AppLanguage,
  AuthUser,
  ExploreSearchResult,
  GuideRequest,
  LodgingOption,
  LodgingSearchRequest,
  LodgingSearchResult,
  PdfNotifyPayload,
  SavedFavoriteTrip,
  SourceLink,
  SupportMessagePayload,
  TransportOption,
  TransportSearchResult,
  TripGuide,
  TripQuery,
} from './types/trip';

const TOKEN_STORAGE_KEY = 'fairtryp_auth_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

export class ApiError extends Error {
  status: number;
  links: SourceLink[];
  constructor(message: string, status = 500, links: SourceLink[] = []) {
    super(message);
    this.status = status;
    this.links = links;
  }
}

const NETWORK_ERROR_BY_LANG: Record<AppLanguage, string> = {
  pt: 'Não foi possível contactar o servidor FairTryp. Verifique a ligação ou se o servidor está ativo.',
  en: 'Could not reach the FairTryp server. Please check your internet connection and try again.',
  es: 'No se pudo contactar con el servidor de FairTryp. Comprueba tu conexión e inténtalo de nuevo.',
  fr: 'Impossible de joindre le serveur FairTryp. Vérifiez votre connexion internet et réessayez.',
  de: 'FairTryp-Server nicht erreichbar. Bitte Internetverbindung prüfen und erneut versuchen.',
};

const SERVER_ERROR_BY_LANG: Record<AppLanguage, (status: number) => string> = {
  pt: (s) => `Erro do servidor (${s}).`,
  en: (s) => `Server error (${s}).`,
  es: (s) => `Error del servidor (${s}).`,
  fr: (s) => `Erreur du serveur (${s}).`,
  de: (s) => `Serverfehler (${s}).`,
};

function getStoredLang(): AppLanguage {
  try {
    const raw = (localStorage.getItem('fairtryp_lang') || '').toLowerCase();
    if (raw === 'en' || raw === 'es' || raw === 'fr' || raw === 'de' || raw === 'pt') return raw;
  } catch {
    // ignore
  }
  return 'pt';
}

async function request<T>(method: 'GET' | 'POST' | 'DELETE', url: string, body?: unknown): Promise<T> {
  const lang = getStoredLang();
  const headers: Record<string, string> = {
    'X-FairTryp-Lang': lang,
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getStoredToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(NETWORK_ERROR_BY_LANG[lang], 0);
  }

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string; links?: SourceLink[] };
    throw new ApiError(data.error || SERVER_ERROR_BY_LANG[lang](res.status), res.status, data.links || []);
  }
  return (await res.json()) as T;
}

export interface PlaceSuggestion {
  name: string;
  country: string;
  countryCode: string;
  region?: string;
  iata?: string;
}

export const suggestPlaces = async (q: string, lang: AppLanguage = 'pt'): Promise<PlaceSuggestion[]> => {
  const clean = q.trim();
  if (clean.length < 2) return [];
  try {
    const data = await request<{ suggestions: PlaceSuggestion[] }>(
      'GET',
      `/api/places/suggest?q=${encodeURIComponent(clean)}&lang=${encodeURIComponent(lang)}`
    );
    return data.suggestions || [];
  } catch {
    return [];
  }
};

/* ---- Viagens ---- */
export const searchExplore = (query: TripQuery) =>
  request<ExploreSearchResult>('POST', '/api/explore', { query });

export const searchTransport = (query: TripQuery) =>
  request<TransportSearchResult>('POST', '/api/transport/search', { query });

export const searchLodging = (req: LodgingSearchRequest) =>
  request<LodgingSearchResult>('POST', '/api/lodging/search', req);

export const createGuide = (req: GuideRequest) =>
  request<TripGuide>('POST', '/api/guide', req);

/* ---- Autenticação ---- */
export const registerUser = async (payload: {
  name: string;
  email: string;
  password: string;
  acceptedTerms: boolean;
  lang?: AppLanguage;
}): Promise<{ token: string; user: AuthUser }> => {
  const data = await request<{ token: string; user: AuthUser }>('POST', '/api/auth/register', payload);
  setStoredToken(data.token);
  return data;
};

export const loginUser = async (payload: {
  email: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> => {
  const data = await request<{ token: string; user: AuthUser }>('POST', '/api/auth/login', payload);
  setStoredToken(data.token);
  return data;
};

export const fetchMe = async (): Promise<AuthUser | null> => {
  if (!getStoredToken()) return null;
  try {
    const data = await request<{ user: AuthUser }>('GET', '/api/auth/me');
    return data.user;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      setStoredToken(null);
      return null;
    }
    return null;
  }
};

export const logoutUser = (): void => {
  setStoredToken(null);
};

/* ---- Suporte & Notificação PDF ---- */
export const sendSupportMessage = (payload: SupportMessagePayload) =>
  request<{ ok: boolean; id: string; emailed: boolean }>('POST', '/api/support', payload);

export const notifyPdfGenerated = (payload: PdfNotifyPayload) =>
  request<{ ok: boolean; emailed: boolean }>('POST', '/api/notify/pdf', payload);

/* ---- Viagens Favoritas ---- */
export const listFavorites = async (): Promise<SavedFavoriteTrip[]> => {
  const data = await request<{ favorites: SavedFavoriteTrip[] }>('GET', '/api/favorites');
  return data.favorites;
};

export const saveFavoriteTrip = async (payload: {
  title: string;
  routeLabel: string;
  datesLabel: string;
  totalPrice: number;
  query: TripQuery;
  selectedTransports: TransportOption[];
  selectedLodgings: LodgingOption[];
  guide: TripGuide;
}): Promise<SavedFavoriteTrip> => {
  const data = await request<{ favorite: SavedFavoriteTrip }>('POST', '/api/favorites', payload);
  return data.favorite;
};

export const deleteFavoriteTrip = async (id: string): Promise<void> => {
  await request<{ ok: boolean }>('DELETE', `/api/favorites/${encodeURIComponent(id)}`);
};
