export class ProviderError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function mapProviderStatus(status: number): { status: number; code: string } {
  if (status === 400) return { status: 400, code: "invalid_input" };
  if (status === 401) return { status: 401, code: "unauthorized" };
  if (status === 403) return { status: 403, code: "forbidden" };
  if (status === 429) return { status: 429, code: "rate_limited" };
  return { status: 500, code: "provider_failure" };
}
