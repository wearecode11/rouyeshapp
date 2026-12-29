import ZAI from "z-ai-web-dev-sdk";

let _client: ZAI | null = null;
let _initPromise: Promise<ZAI> | null = null;
let _initError: Error | null = null;

export async function getAIClient(): Promise<ZAI> {
  if (_client) return _client;
  if (_initPromise) return _initPromise;
  _initPromise = ZAI.create()
    .then((c) => {
      _client = c;
      return c;
    })
    .catch((e) => {
      _initError = e as Error;
      _initPromise = null;
      throw e;
    });
  return _initPromise;
}

export async function isAIAvailable(): Promise<boolean> {
  try {
    await getAIClient();
    return true;
  } catch {
    return false;
  }
}

export async function getAIError(): Promise<string | null> {
  if (_initError) return _initError.message;
  try {
    await getAIClient();
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}
