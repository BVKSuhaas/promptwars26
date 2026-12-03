// The existing career generators retry once after 4.5 seconds. Cancel the
// previous SDK request before retrying, rather than leaving it running/billable.
export async function withProviderTimeout<T>(operation: (signal: AbortSignal) => Promise<T>, timeoutMs = 4500): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation(controller.signal),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(new Error("request timed out")); }, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}
