# FairTryp Travel API (Self-Hosted Google Flights & Google Hotels)

API própria em **Node.js + TypeScript + Playwright + Docker** que pesquisa voos no **Google Flights** (via codificador Protobuf `tfs=`) e hotéis no **Google Hotels** (com suporte às 3 gamas: `budget`, `midrange` e `luxury`), com cache persistente em disco + memória e proteção por `X-API-Key`.

## Endpoints

- `GET /health` — estado do serviço, cache e estatísticas
- `GET` ou `POST /v1/flights`
  - Parâmetros: `origin` (IATA ex. `LIS`), `destination` (IATA ex. `MAD`), `departureDate` (`YYYY-MM-DD`), `returnDate` (opcional), `adults`, `children`, `infantsInSeat`, `infantsOnLap`, `cabin` (`economy`|`premium`|`business`|`first`), `currency` (`EUR`), `maxResults`
- `GET` ou `POST /v1/hotels`
  - Parâmetros: `city`, `country` (opcional), `checkIn` (`YYYY-MM-DD`), `checkOut` (`YYYY-MM-DD`), `adults`, `childrenAges`, `tier` (`budget`|`midrange`|`luxury`), `currency` (`EUR`), `maxResults`

> **Nota sobre limites da Google:** se a Google devolver limite de pedidos ou página de verificação (`/sorry` / CAPTCHA), a API devolve imediatamente `HTTP 429` sem tentar contornar verificações, para que o **FairTryp** passe automaticamente ao próximo fornecedor da cascata (Apify / SearchApi / SerpApi / Xotelo).

## Correr localmente

```bash
cd travel-api
npm install
npm start
```

Exemplo de testes rápidos:
```bash
curl "http://localhost:4010/health"
curl "http://localhost:4010/v1/flights?origin=LIS&destination=MAD&departureDate=2027-02-12&adults=2"
curl "http://localhost:4010/v1/hotels?city=Roma&checkIn=2027-02-12&checkOut=2027-02-15&adults=2&tier=budget"
```

## Deploy com Docker (VPS Hetzner, Oracle Free Tier, Railway, Render, Fly.io)

### Docker Compose (VPS)
```bash
cd travel-api
API_KEY="escolhe-uma-chave-forte" docker compose up -d --build
```

### Railway / Render (Deploy direto do GitHub)
1. Cria um novo serviço apontado a este repositório com **Root Directory = `travel-api`** e **Builder = Dockerfile**.
2. Define a variável de ambiente `API_KEY` (uma chave secreta aleatória).
3. Copia o URL público (ex.: `https://fairtryp-travel-api.up.railway.app`).

## Ligar ao FairTryp (`fairtryp.com`)

Configura estes dois segredos no Cloudflare Worker `viagens` (ou no `.env` local):

```env
SELF_HOSTED_TRAVEL_API_URL=https://o-teu-dominio-da-api
SELF_HOSTED_TRAVEL_API_KEY=a-tua-chave-forte
```

A partir desse momento o FairTryp usa automaticamente a tua API como **Fornecedor #1 (0 €)** para Google Flights e Google Hotels, com *circuit breaker* e *fallback* automático para **SearchApi / SerpApi / Apify / Xotelo** caso a API esteja desligada ou limitada.
