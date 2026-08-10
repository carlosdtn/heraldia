export class ApiRequestError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly retryAfterSeconds: number | null,
  ) {
    super(message);
  }
}

export async function responseJson(response: Response): Promise<unknown> {
  const body = (await response.json()) as { code?: string; message?: string };
  if (!response.ok) {
    const retryAfter = Number(response.headers.get("Retry-After"));
    throw new ApiRequestError(
      body.code ?? "REQUEST_FAILED",
      body.message ?? "The request could not be completed.",
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
    );
  }
  return body;
}

export function isRateLimitError(error: unknown): error is ApiRequestError {
  return (
    error instanceof ApiRequestError &&
    [
      "DAILY_LIMIT",
      "COOLDOWN",
      "CONCURRENT_LIMIT",
      "RATE_LIMIT_UNAVAILABLE",
    ].includes(error.code)
  );
}
