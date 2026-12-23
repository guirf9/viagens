/**
 * Bridge simples de variáveis de ambiente para que o mesmo código funcione
 * em Node/Express (process.env) e em Cloudflare Workers (env binding).
 */
let runtimeEnv: Record<string, string | undefined> = {};

export function setRuntimeEnv(env: Record<string, string | undefined>): void {
  runtimeEnv = env;
}

export function getEnv(key: string): string | undefined {
  if (runtimeEnv[key] !== undefined) return runtimeEnv[key];
  if (typeof process !== 'undefined' && process.env) {
    return process.env[key];
  }
  return undefined;
}
