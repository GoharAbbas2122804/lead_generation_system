// lib/resilience/fetch-with-timeout.ts — Guaranteed timeout wrapper so upstream APIs never hang

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 5_000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error(`Request timed out after ${timeoutMs}ms`)), timeoutMs);

  const callerSignal = init.signal;
  const onCallerAbort = () => controller.abort(callerSignal?.reason);
  if (callerSignal) {
    if (callerSignal.aborted) {
      clearTimeout(timer);
      throw callerSignal.reason ?? new Error('Request aborted');
    }
    callerSignal.addEventListener('abort', onCallerAbort, { once: true });
  }

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
    if (callerSignal) {
      callerSignal.removeEventListener('abort', onCallerAbort);
    }
  }
}
