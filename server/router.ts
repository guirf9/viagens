import type {
  GuideRequest,
  LodgingSearchRequest,
  SavedFavoriteTrip,
  TransportOption,
  TripQuery,
} from '../src/types/trip.js';
import { diffDays, isDateStr, isTimeStr } from '../src/utils/dates.js';
import { buildGuide, SearchNotFoundError, searchLodging, searchTransport } from './agent.js';
import {
  extractBearerToken,
  generateId,
  hashPassword,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
  type DataStore,
} from './auth.js';
import { geminiConfigured } from './gemini.js';
import { serpApiConfigured } from './serpapi.js';

export interface ApiResponse {
  status: number;
  body: unknown;
}

function validQuery(q: unknown): q is TripQuery {
  if (!q || typeof q !== 'object') return false;
  const t = q as TripQuery;
  if (!t.origin?.trim()) return false;
  if (!Number.isInteger(t.adults) || t.adults < 1 || t.adults > 20) return false;
  if (!Number.isInteger(t.children) || t.children < 0 || t.children > 20) return false;

  if (t.tripType === 'multicity') {
    if (!Array.isArray(t.stops) || t.stops.length < 2) return false;
    if (t.stops.some((s) => !s.city?.trim() || !Number.isInteger(s.nights) || s.nights < 1)) return false;
    if (t.dateMode === 'specific') return isDateStr(t.departureDate);
    return Boolean(t.flexibleMonth);
  }

  if (!t.destination?.trim()) return false;
  if (t.dateMode === 'specific') {
    return isDateStr(t.departureDate) && isDateStr(t.returnDate) && diffDays(t.departureDate, t.returnDate) >= 1;
  }
  if (t.dateMode === 'flexible') {
    return (
      Boolean(t.flexibleMonth) &&
      Number.isInteger(t.flexibleNights) &&
      t.flexibleNights >= 1 &&
      t.flexibleNights <= 60
    );
  }
  return false;
}

function validTransport(o: unknown): o is TransportOption {
  if (!o || typeof o !== 'object') return false;
  const t = o as TransportOption;
  return (
    isDateStr(t.date) &&
    isDateStr(t.arriveDate) &&
    isTimeStr(t.departTime) &&
    isTimeStr(t.arriveTime) &&
    typeof t.priceTotal === 'number'
  );
}

function validLodgingReq(body: unknown): body is LodgingSearchRequest {
  if (!body || typeof body !== 'object') return false;
  const b = body as LodgingSearchRequest;
  if (!validQuery(b.query) || !Array.isArray(b.selectedTransports) || b.selectedTransports.length < 2) {
    return false;
  }
  return b.selectedTransports.every(validTransport);
}

/**
 * Router universal agnóstico de plataforma — usado tanto no Express local como no Cloudflare Worker (fairtryp.com)!
 */
export async function handleApiRequest(args: {
  method: string;
  pathname: string;
  body: unknown;
  authHeader?: string | null;
  store: DataStore;
}): Promise<ApiResponse> {
  const { method, pathname, body, authHeader, store } = args;

  if (method === 'GET' && pathname === '/api/health') {
    return {
      status: 200,
      body: {
        ok: true,
        brand: 'Fairtryp',
        domain: 'fairtryp.com',
        onlineSearch: true,
        serpApiEnabled: serpApiConfigured(),
        geminiEnabled: geminiConfigured(),
      },
    };
  }

  /* ---- AUTH: REGISTAR / LOGIN / PERFIL ---- */
  if (method === 'POST' && pathname === '/api/auth/register') {
    const b = (body || {}) as { name?: string; email?: string; password?: string };
    const name = (b.name || '').trim();
    const email = (b.email || '').trim().toLowerCase();
    const password = b.password || '';

    if (name.length < 2) return { status: 400, body: { error: 'Indique o seu nome (mínimo 2 caracteres).' } };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { status: 400, body: { error: 'Indique um email válido.' } };
    }
    if (password.length < 6) {
      return { status: 400, body: { error: 'A palavra-passe deve ter pelo menos 6 caracteres.' } };
    }

    const existing = await store.findUserByEmail(email);
    if (existing) {
      return { status: 409, body: { error: 'Já existe uma conta registada com este email.' } };
    }

    const passwordHash = await hashPassword(password);
    const user = {
      id: generateId('usr'),
      name,
      email,
      passwordHash,
      createdAt: new Date().toISOString(),
    };
    await store.createUser(user);
    const publicUser = { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt };
    const token = await signAuthToken(publicUser);
    return { status: 201, body: { token, user: publicUser } };
  }

  if (method === 'POST' && pathname === '/api/auth/login') {
    const b = (body || {}) as { email?: string; password?: string };
    const email = (b.email || '').trim().toLowerCase();
    const password = b.password || '';
    const user = await store.findUserByEmail(email);
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return { status: 401, body: { error: 'Email ou palavra-passe incorretos.' } };
    }
    const publicUser = { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt };
    const token = await signAuthToken(publicUser);
    return { status: 200, body: { token, user: publicUser } };
  }

  if (method === 'GET' && pathname === '/api/auth/me') {
    const payload = await verifyAuthToken(extractBearerToken(authHeader));
    if (!payload) return { status: 401, body: { error: 'Sessão inválida ou expirada.' } };
    const user = await store.findUserById(payload.sub);
    if (!user) return { status: 401, body: { error: 'Utilizador não encontrado.' } };
    return {
      status: 200,
      body: { user: { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt } },
    };
  }

  /* ---- FAVORITOS DO PERFIL ---- */
  if (pathname === '/api/favorites' && method === 'GET') {
    const payload = await verifyAuthToken(extractBearerToken(authHeader));
    if (!payload) return { status: 401, body: { error: 'Inicie sessão para ver as suas viagens favoritas.' } };
    const favorites = await store.listFavorites(payload.sub);
    return { status: 200, body: { favorites } };
  }

  if (pathname === '/api/favorites' && method === 'POST') {
    const payload = await verifyAuthToken(extractBearerToken(authHeader));
    if (!payload) return { status: 401, body: { error: 'Inicie sessão para guardar viagens nos favoritos.' } };
    const b = (body || {}) as Partial<SavedFavoriteTrip>;
    if (!b.query || !Array.isArray(b.selectedTransports) || !Array.isArray(b.selectedLodgings) || !b.guide) {
      return { status: 400, body: { error: 'Dados da viagem incompletos para guardar nos favoritos.' } };
    }
    const fav: SavedFavoriteTrip = {
      id: generateId('fav'),
      createdAt: new Date().toISOString(),
      title: b.title || b.guide.title,
      routeLabel: b.routeLabel || b.guide.title,
      datesLabel: b.datesLabel || b.guide.subtitle,
      totalPrice: Number(b.totalPrice) || 0,
      query: b.query,
      selectedTransports: b.selectedTransports,
      selectedLodgings: b.selectedLodgings,
      guide: b.guide,
    };
    await store.saveFavorite(payload.sub, fav);
    return { status: 201, body: { favorite: fav } };
  }

  const favDeleteMatch = pathname.match(/^\/api\/favorites\/([^/]+)$/);
  if (favDeleteMatch && method === 'DELETE') {
    const payload = await verifyAuthToken(extractBearerToken(authHeader));
    if (!payload) return { status: 401, body: { error: 'Inicie sessão para gerir favoritos.' } };
    const ok = await store.deleteFavorite(payload.sub, decodeURIComponent(favDeleteMatch[1]));
    if (!ok) return { status: 404, body: { error: 'Viagem favorita não encontrada.' } };
    return { status: 200, body: { ok: true } };
  }

  /* ---- PESQUISA DE VIAGENS (TRANSPORTES, ALOJAMENTOS, GUIA) ---- */
  if (method === 'POST' && pathname === '/api/transport/search') {
    const query = (body as { query?: unknown })?.query;
    if (!validQuery(query)) {
      return {
        status: 400,
        body: { error: 'Pedido inválido: verifique origem, destino(s), datas e número de pessoas.' },
      };
    }
    try {
      return { status: 200, body: await searchTransport(query) };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível pesquisar transportes online.';
      const links = err instanceof SearchNotFoundError ? err.links : [];
      return { status: 404, body: { error: msg, links } };
    }
  }

  if (method === 'POST' && pathname === '/api/lodging/search') {
    if (!validLodgingReq(body)) {
      return {
        status: 400,
        body: { error: 'Selecione um transporte válido para cada etapa antes de procurar alojamento.' },
      };
    }
    try {
      return { status: 200, body: await searchLodging(body) };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível pesquisar alojamento online.';
      return { status: 404, body: { error: msg } };
    }
  }

  if (method === 'POST' && pathname === '/api/guide') {
    const b = body as GuideRequest;
    if (!validLodgingReq(b) || !Array.isArray(b.selectedLodgings) || b.selectedLodgings.length === 0) {
      return { status: 400, body: { error: 'Faltam transportes ou alojamentos escolhidos.' } };
    }
    try {
      return { status: 200, body: await buildGuide(b) };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível gerar o guia de viagem.';
      return { status: 500, body: { error: msg } };
    }
  }

  return { status: 404, body: { error: 'Endpoint não encontrado.' } };
}
