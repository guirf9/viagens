import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { generateTripPlan } from './aiTravelAgent.js';
import type { TripSearchRequest } from '../src/types/travel.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post('/api/plan-trip', async (req, res) => {
  try {
    const body = req.body as TripSearchRequest;

    if (!body || !body.origin || !body.mainDestination) {
      res.status(400).json({ error: 'Indique o local de partida e o destino principal.' });
      return;
    }

    if (!Array.isArray(body.travelers) || body.travelers.length === 0) {
      res.status(400).json({ error: 'Indique pelo menos 1 viajante com idade.' });
      return;
    }

    const plan = await generateTripPlan(body);
    res.json(plan);
  } catch (err) {
    console.error('Erro ao gerar plano de viagem:', err);
    res.status(500).json({ error: 'Não foi possível gerar as propostas de viagem.' });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor RotaIA ativo em http://localhost:${PORT}`);
});
