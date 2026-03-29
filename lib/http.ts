export async function fetchJson<T>(
  input: RequestInfo | URL,
  init: RequestInit & { timeoutMs?: number } = {}
): Promise<T> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), init.timeoutMs ?? 30000)

  try {
    const response = await fetch(input, {
      ...init,
      signal: init.signal ?? controller.signal,
    })

    if (!response.ok) {
      const body = await response.text()
      throw new Error(`HTTP ${response.status}: ${body.slice(0, 400)}`)
    }

    return (await response.json()) as T
  } finally {
    clearTimeout(timeout)
  }
}
