import type {
  GuideRequest,
  LodgingSearchRequest,
  PdfNotifyPayload,
  SavedFavoriteTrip,
  StoredSupportMessage,
  SupportMessagePayload,
  TransportOption,
  TripQuery,
} from '../src/types/trip.js';
import { diffDays, isDateStr, isTimeStr } from '../src/utils/dates.js';
import { localizeDynamicText } from '../src/utils/localizeDynamic.js';
import {
  evaluatePasswordRules,
  isValidDisplayName,
  isValidEmail,
} from '../src/utils/validation.js';
import { buildGuide, SearchNotFoundError, searchLodging, searchTransport } from './agent.js';
import { searchExploreDestinations } from './explore.js';
import { decorateAffiliateUrl, isAllowedPartnerUrl } from './affiliates.js';
import { setRuntimeCacheStore } from './cache.js';
import { getEnv } from './env.js';
import { safeLang } from './i18n.js';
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
import {
  createConsoleEmailSender,
  sendNewAccountEmail,
  sendPdfGeneratedEmail,
  sendSupportEmail,
  type EmailSender,
} from './mailer.js';
import { dataForSeoConfigured, searchApiConfigured } from './googleHotels.js';
import { apifyConfigured } from './apify.js';
import { selfHostedTravelConfigured } from './selfHostedTravel.js';
import { googleFlightsConfigured, serpApiConfigured } from './serpapi.js';
import { travelpayoutsConfigured } from './travelpayouts.js';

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

  if (!t.exploreAll && !t.destination?.trim()) return false;

  if (t.tripType === 'oneway') {
    if (t.dateMode === 'specific') return isDateStr(t.departureDate);
    return Boolean(t.flexibleMonth);
  }

  if (t.dateMode === 'specific') {
    return isDateStr(t.departureDate) && isDateStr(t.returnDate) && diffDays(t.departureDate, t.returnDate) >= 0;
  }
  if (t.dateMode === 'flexible') {
    return (
      Boolean(t.flexibleMonth) &&
      (t.flexibleReturnMonth == null || typeof t.flexibleReturnMonth === 'string') &&
      Number.isInteger(t.flexibleNights) &&
      t.flexibleNights >= 0 &&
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
  if (!validQuery(b.query) || !Array.isArray(b.selectedTransports)) {
    return false;
  }
  if (b.tier != null && b.tier !== 'budget' && b.tier !== 'midrange' && b.tier !== 'luxury') {
    return false;
  }
  if (b.dateOverride != null) {
    if (typeof b.dateOverride !== 'object' || !isDateStr(b.dateOverride.departureDate)) return false;
    if (b.dateOverride.returnDate != null && !isDateStr(b.dateOverride.returnDate)) return false;
  }
  // Permite selectedTransports vazio (quando o utilizador escolhe "Continuar sem transporte")
  if (b.selectedTransports.length === 0) return true;
  const minLegs = b.query.tripType === 'oneway' ? 1 : 2;
  if (b.selectedTransports.length < minLegs) return false;
  return b.selectedTransports.every(validTransport);
}

/**
 * Router universal agnóstico de plataforma — usado no Express local e no Cloudflare Worker (fairtryp.com).
 */
export async function handleApiRequest(args: {
  method: string;
  pathname: string;
  searchParams?: URLSearchParams;
  body: unknown;
  authHeader?: string | null;
  store: DataStore;
  mailer?: EmailSender;
  waitUntil?: (promise: Promise<unknown>) => void;
}): Promise<ApiResponse> {
  const { method, pathname, searchParams, body, authHeader, store } = args;
  setRuntimeCacheStore(store, args.waitUntil);
  const reqBody = (body && typeof body === 'object' ? body : {}) as {
    lang?: string;
    query?: { lang?: string };
  };
  const reqLang = safeLang(reqBody.lang || reqBody.query?.lang || searchParams?.get('lang'));
  const errRes = (status: number, ptMessage: string, extra?: Record<string, unknown>): ApiResponse => ({
    status,
    body: { error: localizeDynamicText(ptMessage, reqLang), ...extra },
  });
  const mailer = args.mailer || createConsoleEmailSender();
  const runBg = (p: Promise<unknown>) => {
    const safe = p.catch((err) => console.error('Background task error:', err));
    if (args.waitUntil) args.waitUntil(safe);
    else void safe;
  };

  if (method === 'GET' && pathname === '/api/health') {
    return {
      status: 200,
      body: {
        ok: true,
        brand: 'FairTryp',
        domain: 'fairtryp.com',
        onlineSearch: true,
        serpApiEnabled: serpApiConfigured(),
        apifyEnabled: apifyConfigured(),
        selfHostedTravelEnabled: selfHostedTravelConfigured(),
        googleFlightsEnabled: googleFlightsConfigured(),
        googleHotelsEnabled:
          selfHostedTravelConfigured() ||
          dataForSeoConfigured() ||
          searchApiConfigured() ||
          serpApiConfigured() ||
          apifyConfigured(),
        travelpayoutsEnabled: travelpayoutsConfigured(),
        geminiEnabled: geminiConfigured(),
      },
    };
  }

  /* ---- AUTOCOMPLETE DE LOCAIS EM TEMPO REAL (OPEN-METEO GEOCODING) ---- */
  if (method === 'GET' && pathname === '/api/places/suggest') {
    const rawQ = (searchParams?.get('q') || '').trim();
    const rawLang = (searchParams?.get('lang') || 'pt').trim().toLowerCase();
    const lang = ['pt', 'en', 'es', 'fr', 'de'].includes(rawLang) ? rawLang : 'pt';
    if (rawQ.length < 2) {
      return { status: 200, body: { suggestions: [] } };
    }
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(rawQ)}&count=12&language=${lang}&format=json`;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3200);
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { Accept: 'application/json' },
      }).finally(() => clearTimeout(timer));

      if (!res.ok) {
        return { status: 200, body: { suggestions: [] } };
      }
      const data = (await res.json()) as {
        results?: Array<{
          name?: string;
          country?: string;
          country_code?: string;
          admin1?: string;
          feature_code?: string;
          population?: number;
        }>;
      };
      const seen = new Set<string>();
      const suggestions = (data.results || [])
        .filter((r) => {
          if (!r.name || !r.country) return false;
          const fc = (r.feature_code || '').toUpperCase();
          return fc === '' || fc.startsWith('PPL') || fc.startsWith('ADM') || fc === 'ISL';
        })
        .sort((a, b) => (b.population || 0) - (a.population || 0))
        .filter((r) => {
          const key = `${r.name!.toLowerCase()}|${(r.country_code || r.country || '').toLowerCase()}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .slice(0, 7)
        .map((r) => ({
          name: r.name!,
          country: r.country!,
          countryCode: (r.country_code || '').toUpperCase(),
          region: r.admin1 && r.admin1 !== r.name ? r.admin1 : undefined,
        }));

      return { status: 200, body: { suggestions } };
    } catch {
      return { status: 200, body: { suggestions: [] } };
    }
  }

  if (method === 'POST' && pathname === '/api/affiliate/click') {
    const b = (body || {}) as {
      url?: string;
      partner?: string;
      category?: string;
      city?: string;
      lang?: string;
    };
    const parsed = isAllowedPartnerUrl((b.url || '').trim());
    if (!parsed) {
      return { status: 400, body: { error: 'URL de parceiro inválido.' } };
    }
    runBg(
      store.recordAffiliateClick({
        id: generateId('clk'),
        partner: (b.partner || parsed.hostname).trim().slice(0, 80),
        category: (b.category || 'other').trim().slice(0, 40),
        city: (b.city || '').trim().slice(0, 80),
        targetHost: parsed.hostname.toLowerCase(),
        lang: (b.lang || 'pt').trim().slice(0, 10),
        createdAt: new Date().toISOString(),
      })
    );
    return { status: 200, body: { ok: true } };
  }

  if (method === 'GET' && pathname === '/api/affiliate/stats') {
    const payload = await verifyAuthToken(extractBearerToken(authHeader));
    if (!payload) return { status: 401, body: { error: 'Autenticação necessária.' } };
    const adminEmail = (getEnv('ADMIN_EMAIL') || 'gf26231@gmail.com').toLowerCase();
    if (payload.email.toLowerCase() !== adminEmail) {
      return { status: 403, body: { error: 'Acesso restrito ao administrador.' } };
    }
    const stats = await store.getAffiliateStats();
    return { status: 200, body: stats };
  }

  /* ---- AUTH: REGISTAR (COM REGRAS + EMAIL PARA support@fairtryp.com) / LOGIN / PERFIL ---- */
  if (method === 'POST' && pathname === '/api/auth/register') {
    const b = (body || {}) as {
      name?: string;
      email?: string;
      password?: string;
      acceptedTerms?: boolean;
      lang?: string;
    };
    const name = (b.name || '').trim();
    const email = (b.email || '').trim().toLowerCase();
    const password = b.password || '';
    const acceptedTerms = b.acceptedTerms === true;

    if (!isValidDisplayName(name)) {
      return errRes(400, 'Indique um nome válido com pelo menos 2 letras (2–80 caracteres).');
    }
    if (!isValidEmail(email)) {
      return errRes(400, 'Indique um endereço de email válido.');
    }
    const pw = evaluatePasswordRules(password);
    if (!pw.allValid) {
      return errRes(
        400,
        'A palavra-passe deve cumprir todas as regras: mínimo 8 caracteres, 1 maiúscula, 1 minúscula, 1 número e 1 caráter especial.'
      );
    }
    if (!acceptedTerms) {
      return errRes(
        400,
        'Tem de aceitar as Regras de Utilização e Política de Privacidade da FairTryp para criar conta.'
      );
    }

    const existing = await store.findUserByEmail(email);
    if (existing) {
      return errRes(409, 'Já existe uma conta registada com este email.');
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

    // Envia notificação de nova conta criada para support@fairtryp.com (sem bloquear o registo)
    runBg(sendNewAccountEmail(mailer, publicUser, b.lang || 'pt'));

    return { status: 201, body: { token, user: publicUser } };
  }

  if (method === 'POST' && pathname === '/api/auth/login') {
    const b = (body || {}) as { email?: string; password?: string };
    const email = (b.email || '').trim().toLowerCase();
    const password = b.password || '';
    const user = await store.findUserByEmail(email);
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return errRes(401, 'Email ou palavra-passe incorretos.');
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

  /* ---- SUPORTE -> ENVIA EMAIL PARA support@fairtryp.com ---- */
  if (method === 'POST' && pathname === '/api/support') {
    const b = (body || {}) as Partial<SupportMessagePayload>;
    const name = (b.name || '').trim();
    const email = (b.email || '').trim().toLowerCase();
    const category = (b.category || 'Geral').trim().slice(0, 80);
    const subject = (b.subject || '').trim().slice(0, 160);
    const message = (b.message || '').trim().slice(0, 5000);
    const lang = b.lang || 'pt';

    if (!isValidDisplayName(name)) {
      return errRes(400, 'Indique o seu nome (mínimo 2 letras).');
    }
    if (!isValidEmail(email)) {
      return errRes(400, 'Indique um email válido para podermos responder.');
    }
    if (subject.length < 3) {
      return errRes(400, 'Indique o assunto (mínimo 3 caracteres).');
    }
    if (message.length < 10) {
      return errRes(400, 'Escreva a sua mensagem (mínimo 10 caracteres).');
    }

    const id = generateId('sup');
    const createdAt = new Date().toISOString();
    const cleanPayload: SupportMessagePayload = { name, email, category, subject, message, lang };
    const delivery = await sendSupportEmail(mailer, cleanPayload, id);

    const record: StoredSupportMessage = {
      ...cleanPayload,
      id,
      emailed: delivery.delivered,
      createdAt,
    };
    await store.saveSupportMessage(record);

    return {
      status: 201,
      body: {
        ok: true,
        id,
        emailed: delivery.delivered,
        error: delivery.delivered ? undefined : delivery.error,
      },
    };
  }

  /* ---- NOTIFICAÇÃO DE PDF GERADO -> ENVIA COM PDF ANEXADO PARA support@fairtryp.com ---- */
  if (method === 'POST' && pathname === '/api/notify/pdf') {
    const b = (body || {}) as Partial<PdfNotifyPayload>;
    const pdfBase64 = (b.pdfBase64 || '').trim();
    const title = (b.title || 'Guia de Viagem FairTryp').trim().slice(0, 180);
    const subtitle = (b.subtitle || '').trim().slice(0, 240);
    const filename = (b.filename || 'fairtryp-guia.pdf').trim().slice(0, 120);

    if (!pdfBase64 || pdfBase64.length < 100 || pdfBase64.length > 10_000_000) {
      return { status: 400, body: { error: 'Ficheiro PDF inválido ou demasiado grande.' } };
    }

    // Se vier autenticado, identifica o utilizador automaticamente
    let userEmail = b.userEmail;
    let userName = b.userName;
    const tokenPayload = await verifyAuthToken(extractBearerToken(authHeader));
    if (tokenPayload) {
      userEmail = tokenPayload.email;
      userName = tokenPayload.name;
    }

    const delivery = await sendPdfGeneratedEmail(mailer, {
      filename,
      pdfBase64,
      title,
      subtitle,
      routeLabel: b.routeLabel,
      totalPrice: b.totalPrice,
      userEmail,
      userName,
      lang: b.lang || 'pt',
    });

    return {
      status: 200,
      body: { ok: true, emailed: delivery.delivered, messageId: delivery.messageId },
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

  /* ---- EXPLORAR TODOS OS DESTINOS (PAÍSES E CIDADES MAIS BARATOS A PARTIR DA ORIGEM) ---- */
  if (method === 'POST' && pathname === '/api/explore') {
    const query = (body as { query?: unknown })?.query;
    if (!validQuery(query)) {
      return errRes(400, 'Pedido inválido: verifique o local de partida, datas e número de pessoas.');
    }
    try {
      return { status: 200, body: await searchExploreDestinations(query) };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível explorar destinos online.';
      return { status: 404, body: { error: msg } };
    }
  }

  /* ---- PESQUISA DE VIAGENS (TRANSPORTES, ALOJAMENTOS, GUIA) ---- */
  if (method === 'POST' && pathname === '/api/transport/search') {
    const query = (body as { query?: unknown })?.query;
    if (!validQuery(query)) {
      return errRes(400, 'Pedido inválido: verifique origem, destino(s), datas e número de pessoas.');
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
    if (!validLodgingReq(b) || !Array.isArray(b.selectedLodgings)) {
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

/**
 * Redirecionador seguro /go?u=<url>&p=<partner>&c=<category>&city=<city>&lang=<lang>
 * - Valida o domínio de destino contra lista branca (zero risco de open redirect)
 * - Aplica IDs de afiliado configurados no ambiente (Booking, GetYourGuide, Airalo, DiscoverCars, Travelpayouts)
 * - Regista o clique na base de dados D1/local em segundo plano
 */
export function handleAffiliateRedirect(args: {
  searchParams: URLSearchParams;
  store: DataStore;
  waitUntil?: (promise: Promise<unknown>) => void;
}): { status: 302; location: string } | { status: 400; error: string } {
  const rawUrl = (args.searchParams.get('u') || '').trim();
  const parsed = isAllowedPartnerUrl(rawUrl);
  if (!parsed) {
    return { status: 400, error: 'URL de parceiro não permitido ou inválido.' };
  }

  const partner = (args.searchParams.get('p') || parsed.hostname).trim().slice(0, 80);
  const category = (args.searchParams.get('c') || 'other').trim().slice(0, 40);
  const city = (args.searchParams.get('city') || '').trim().slice(0, 80);
  const lang = (args.searchParams.get('lang') || 'pt').trim().slice(0, 10);

  const decorated = decorateAffiliateUrl(parsed.toString());

  const logPromise = args.store
    .recordAffiliateClick({
      id: generateId('clk'),
      partner,
      category,
      city,
      targetHost: parsed.hostname.toLowerCase(),
      lang,
      createdAt: new Date().toISOString(),
    })
    .catch((err) => console.error('Affiliate click log error:', err));

  if (args.waitUntil) args.waitUntil(logPromise);
  else void logPromise;

  return { status: 302, location: decorated };
}
