import type { SourceLink, TransportOption } from '../src/types/trip.js';
import { classifyTravelers } from '../src/utils/travelers.js';
import type { GeoPlace } from './geo.js';
import { normalizeText } from './geo.js';

const RJ_BASE = 'https://brn-ybus-pubapi.sa.cz/restapi';
const RJ_HEADERS = {
  'X-Lang': 'en',
  'X-Currency': 'EUR',
  'User-Agent': 'FairTryp/1.0 (https://fairtryp.com)',
};

interface RjCity {
  id: number;
  name: string;
  country: string;
  aliases: string[];
}

const CITY_ALIASES_PT_EN: Record<string, string> = {
  praga: 'prague',
  viena: 'vienna',
  budapeste: 'budapest',
  berlim: 'berlin',
  munique: 'munich',
  cracovia: 'krakow',
  varsovia: 'warsaw',
  amesterdao: 'amsterdam',
  bruxelas: 'brussels',
  zurique: 'zurich',
  milao: 'milan',
  roma: 'rome',
  veneza: 'venice',
  florenca: 'florence',
  londres: 'london',
  colonia: 'cologne',
  francoforte: 'frankfurt',
  hamburgo: 'hamburg',
  estugarda: 'stuttgart',
  nuremberga: 'nuremberg',
  basileia: 'basel',
  genebra: 'geneva',
  salzburgo: 'salzburg',
  liubliana: 'ljubljana',
  zagrebe: 'zagreb',
};

let rjCitiesPromise: Promise<RjCity[]> | null = null;

async function getRjCities(): Promise<RjCity[]> {
  if (!rjCitiesPromise) {
    rjCitiesPromise = (async () => {
      try {
        const res = await fetch(`${RJ_BASE}/consts/locations`, {
          headers: RJ_HEADERS,
          signal: AbortSignal.timeout(7000),
        });
        if (!res.ok) return [];
        const countries = (await res.json()) as Array<{
          country?: string;
          cities?: Array<{ id?: number; name?: string; aliases?: string[] }>;
        }>;
        const out: RjCity[] = [];
        for (const c of countries) {
          for (const ci of c.cities || []) {
            if (ci.id && ci.name) {
              out.push({
                id: ci.id,
                name: ci.name,
                country: c.country || '',
                aliases: Array.isArray(ci.aliases) ? ci.aliases : [],
              });
            }
          }
        }
        return out;
      } catch {
        return [];
      }
    })();
  }
  return rjCitiesPromise;
}

export async function resolveRegioJetCity(city: string, geo?: GeoPlace | null): Promise<RjCity | null> {
  const cities = await getRjCities();
  if (cities.length === 0) return null;

  const norm = normalizeText(city);
  const mapped = CITY_ALIASES_PT_EN[norm] || norm;
  const geoNorm = geo ? normalizeText(geo.name) : '';

  const targets = new Set([norm, mapped, geoNorm].filter(Boolean));
  for (const c of cities) {
    const cn = normalizeText(c.name);
    if (targets.has(cn)) return c;
    if (c.aliases.some((a) => targets.has(normalizeText(a)))) return c;
  }
  return null;
}

interface RjRouteItem {
  id?: string;
  departureTime?: string;
  arrivalTime?: string;
  vehicleTypes?: string[];
  priceFrom?: number;
  freeSeatsCount?: number;
  transfersCount?: number;
  travelTime?: string;
}

function parseIsoLocal(iso: string): { date: string; time: string } {
  const m = iso.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  return m ? { date: m[1], time: m[2] } : { date: '', time: '00:00' };
}

function formatDurationMinutes(startIso: string, endIso: string): string {
  const ms = new Date(endIso).getTime() - new Date(startIso).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return '—';
  const mins = Math.round(ms / 60000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h${m ? ` ${String(m).padStart(2, '0')}m` : ''}`;
}

export function buildRegioJetBookingUrl(args: {
  fromCity: RjCity;
  toCity: RjCity;
  date: string;
}): string {
  const p = new URLSearchParams({
    departureDate: args.date,
    tariffs: 'REGULAR',
    fromLocationId: String(args.fromCity.id),
    fromLocationType: 'CITY',
    toLocationId: String(args.toCity.id),
    toLocationType: 'CITY',
  });
  return `https://regiojet.com/?${p.toString()}`;
}

export async function fetchRegioJetLeg(args: {
  legIndex: number;
  direction: 'ida' | 'intercidades' | 'volta';
  fromCity: RjCity;
  toCity: RjCity;
  date: string;
  adults: number;
  children: number;
  childAges?: number[];
}): Promise<{ options: TransportOption[]; source?: SourceLink }> {
  const tb = classifyTravelers(args.adults, args.children, args.childAges);
  const paxCount = tb.transitPaidPax;
  const freeKidsBit = tb.transitFreeKids > 0 ? ` + ${tb.transitFreeKids} grátis (<4 anos)` : '';
  const params = new URLSearchParams({
    departureDate: args.date,
    fromLocationId: String(args.fromCity.id),
    fromLocationType: 'CITY',
    toLocationId: String(args.toCity.id),
    toLocationType: 'CITY',
  });
  for (let i = 0; i < paxCount; i++) {
    params.append('tariffs', 'REGULAR');
  }

  try {
    const res = await fetch(`${RJ_BASE}/routes/search/simple?${params.toString()}`, {
      headers: RJ_HEADERS,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { options: [] };
    const data = (await res.json()) as { routes?: RjRouteItem[] };
    const bookingUrl = buildRegioJetBookingUrl({
      fromCity: args.fromCity,
      toCity: args.toCity,
      date: args.date,
    });

    const rawValid = (data.routes || [])
      .filter((r) => {
        if (
          typeof r.priceFrom !== 'number' ||
          r.priceFrom <= 0 ||
          (r.freeSeatsCount ?? 0) < paxCount ||
          !r.departureTime ||
          !r.arrivalTime
        ) {
          return false;
        }
        return parseIsoLocal(r.departureTime).date === args.date;
      })
      .sort((a, b) => (a.priceFrom || 99999) - (b.priceFrom || 99999));

    // Deduplica por modo + horário e mantém até 4 comboios + 4 autocarros mais baratos
    const trains: RjRouteItem[] = [];
    const buses: RjRouteItem[] = [];
    const seen = new Set<string>();
    for (const r of rawValid) {
      const isTrain = Array.isArray(r.vehicleTypes) && r.vehicleTypes.includes('TRAIN');
      const dep = parseIsoLocal(r.departureTime!);
      const arr = parseIsoLocal(r.arrivalTime!);
      const key = `${isTrain ? 'T' : 'B'}|${dep.time}|${arr.time}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (isTrain && trains.length < 4) trains.push(r);
      else if (!isTrain && buses.length < 4) buses.push(r);
    }
    const valid = [...trains, ...buses].sort((a, b) => (a.priceFrom || 99999) - (b.priceFrom || 99999));

    if (valid.length === 0) return { options: [] };

    const options: TransportOption[] = valid.map((r, idx) => {
      const dep = parseIsoLocal(r.departureTime!);
      const arr = parseIsoLocal(r.arrivalTime!);
      const isTrain = Array.isArray(r.vehicleTypes) && r.vehicleTypes.includes('TRAIN');
      const total = Math.round(r.priceFrom! * 100) / 100;
      const perPerson = Math.round((total / paxCount) * 100) / 100;
      const transfers = r.transfersCount ?? 0;

      return {
        id: `rj-${args.legIndex}-${args.date}-${idx}-${r.id || idx}`,
        legIndex: args.legIndex,
        direction: args.direction,
        mode: isTrain ? 'comboio' : 'autocarro',
        provider: isTrain ? 'RegioJet (Comboio)' : 'RegioJet (Autocarro)',
        from: args.fromCity.name,
        to: args.toCity.name,
        date: dep.date || args.date,
        departTime: dep.time,
        arriveDate: arr.date || args.date,
        arriveTime: arr.time,
        durationLabel: formatDurationMinutes(r.departureTime!, r.arrivalTime!),
        stopsLabel: transfers === 0 ? 'Direto' : `${transfers} transbordo${transfers > 1 ? 's' : ''}`,
        priceTotal: total,
        pricePerPerson: tb.infants > 0 ? undefined : perPerson,
        approximate: false,
        notes: `Tarifa real RegioJet (${perPerson.toFixed(2)}€/lugar × ${paxCount}${freeKidsBit} = ${total.toFixed(2)}€) · ${r.freeSeatsCount} lugares livres.`,
        bookingUrl,
      };
    });

    return {
      options,
      source: {
        title: `RegioJet (${args.fromCity.name} → ${args.toCity.name})`,
        url: bookingUrl,
      },
    };
  } catch {
    return { options: [] };
  }
}
