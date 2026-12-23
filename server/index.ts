import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { handleApiRequest } from './router.js';
import { localStore } from './localStore.js';
import { createConsoleEmailSender } from './mailer.js';
import { serpApiConfigured } from './serpapi.js';
import { geminiConfigured } from './gemini.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const localMailer = createConsoleEmailSender();

app.use(cors());
app.use(express.json({ limit: '12mb' }));

app.all('/api/*', async (req, res) => {
  try {
    const result = await handleApiRequest({
      method: req.method,
      pathname: req.path,
      body: req.body,
      authHeader: req.headers.authorization,
      store: localStore,
      mailer: localMailer,
    });
    res.status(result.status).json(result.body);
  } catch (err) {
    console.error('Erro inesperado na API:', err);
    res.status(500).json({ error: 'Erro interno do servidor.' });
  }
});

app.listen(PORT, () => {
  console.log(
    `Servidor FairTryp ativo em http://localhost:${PORT} (SerpApi: ${serpApiConfigured() ? 'ativo' : 'inativo'} · Gemini: ${geminiConfigured() ? 'ativo' : 'opcional'})`
  );
});
