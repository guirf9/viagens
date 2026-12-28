export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface AssetsFetcher {
  fetch(input: Request | string): Promise<Response>;
}

export interface CfEmailAddress {
  email: string;
  name: string;
}

export interface CfEmailAttachment {
  content: string;
  filename: string;
  type: string;
  disposition: 'attachment' | 'inline';
}

export interface CfEmailMessageBuilder {
  to: string | CfEmailAddress | Array<string | CfEmailAddress>;
  from: string | CfEmailAddress;
  replyTo?: string | CfEmailAddress;
  subject: string;
  html?: string;
  text?: string;
  attachments?: CfEmailAttachment[];
  headers?: Record<string, string>;
}

export interface SendEmailBinding {
  send(message: CfEmailMessageBuilder): Promise<{ messageId?: string }>;
}

export interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

export interface WorkerEnv {
  DB: D1Database;
  ASSETS?: AssetsFetcher;
  EMAIL?: SendEmailBinding;
  SUPPORT_EMAIL_TO?: string;
  SUPPORT_EMAIL_FALLBACK?: string;
  ADMIN_EMAIL?: string;
  SERPAPI_KEY?: string;
  SEARCHAPI_KEY?: string;
  HASDATA_KEY?: string;
  APIFY_TOKEN?: string;
  SELF_HOSTED_TRAVEL_API_URL?: string;
  SELF_HOSTED_TRAVEL_API_KEY?: string;
  DATAFORSEO_LOGIN?: string;
  DATAFORSEO_PASSWORD?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  AUTH_SECRET?: string;
  AFFILIATE_BOOKING_AID?: string;
  AFFILIATE_TRAVELPAYOUTS_MARKER?: string;
  TRAVELPAYOUTS_API_TOKEN?: string;
  AFFILIATE_GETYOURGUIDE_ID?: string;
  AFFILIATE_AIRALO_REF?: string;
  AFFILIATE_AIRALO_URL?: string;
  AFFILIATE_YESIM_URL?: string;
  AFFILIATE_DISCOVERCARS_ID?: string;
  AFFILIATE_INSURANCE_URL?: string;
  AFFILIATE_TRANSFER_URL?: string;
  AFFILIATE_KLOOK_URL?: string;
}
