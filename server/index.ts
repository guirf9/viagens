import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import type {
  GuideRequest,
  LodgingSearchRequest,
  TransportOption,
  TripQuery,
} from '../src/types/trip.js';
import { diffDays, isDateStr, isTimeStr } from '../src/utils/dates.js';
import { buildGuide, SearchNotFoundError, searchLodging, searchTransport } from './agent.js';
import { geminiConfigured } from './gemini.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

function validQuery(q: unknown): q is TripQuery {
  if (!q || typeof q !== 'object') return false;
  const t = q as TripQuery;
  if (!t.origin?.trim() || !t.destination?.trim()) return false;
  if (!Number.isInteger(t.adults) || t.adults < 1 || t.adults > 20) return false;
  if (!Number.isInteger(t.children) || t.children < 0 || t.children > 20) return false;
  if (t.dateMode === 'specific') {
    return isDateStr(t.departureDate) && isDateStr(t.returnDate) && diffDays(t.departureDate, t.returnDate) >= 1;
  }
  if (t.dateMode === 'flexible') {
    return Boolean(t.flexibleMonth) && Number.isInteger(t.flexibleNights) && t.flexibleNights >= 1 && t.flexibleNights <= 60;
  }
  return false;
}

function validTransport(o: unknown, direction: 'ida' | 'volta'): o is TransportOption {
  if (!o || typeof o !== 'object') return false;
  const t = o as TransportOption;
  return (
    t.direction === direction &&
    isDateStr(t.date) &&
    isDateStr(t.arriveDate) &&
    isTimeStr(t.departTime) &&
    isTimeStr(t.arriveTime) &&
    typeof t.priceTotal === 'number'
  );
}

function validTrip(body: unknown): body is LodgingSearchRequest {
  if (!body || typeof body !== 'object') return false;
  const b = body as LodgingSearchRequest;
  return (
    validQuery(b.query) &&
    validTransport(b.outbound, 'ida') &&
    validTransport(b.inbound, 'volta') &&
    diffDays(b.outbound.arriveDate, b.inbound.date) >= 1
  );
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, onlineSearch: true, geminiEnabled: geminiConfigured() });
});

app.post('/api/transport/search', async (req, res) => {
  const query = (req.body as { query?: unknown })?.query;
  if (!validQuery(query)) {
    res.status(400).json({ error: 'Pedido inválido: verifique origem, destino, datas e número de pessoas.' });
    return;
  }
  try {
    res.json(await searchTransport(query));
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Não foi possível pesquisar transportes online.';
    const links = err instanceof SearchNotFoundError ? err.links : [];
    console.error(err);
    res.status(404).json({ error: msg, links });
  }
});

app.post('/api/lodging/search', async (req, res) => {
  if (!validTrip(req.body)) {
    res.status(400).json({
      error: 'Escolha uma ida e uma volta válidas (com pelo menos 1 noite entre a chegada e a partida de regresso).',
    });
    return;
  }
  try {
    res.json(await searchLodging(req.body));
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Não foi possível pesquisar alojamento online.';
    console.error(err);
    res.status(404).json({ error: msg });
  }
});

app.post('/api/guide', async (req, res) => {
  const body = req.body as GuideRequest;
  if (!validTrip(body) || !body.lodging || typeof body.lodging.name !== 'string' || !isTimeStr(body.lodging.checkInTime) || !isTimeStr(body.lodging.checkOutTime)) {
    res.status(400).json({ error: 'Faltam transportes ou alojamento escolhidos.' });
    return;
  }
  try {
    res.json(await buildGuide(body));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Não foi possível gerar o guia de viagem.' });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor RotaIA ativo em http://localhost:${PORT} (pesquisa 100% online; Gemini: ${geminiConfigured() ? 'ativo' : 'opcional'})`);
});
