export type ApiError = {
  status: number;
  code: string;
  message: string;
  details?: Record<string, unknown>;
};

export function errorResponse(err: ApiError) {
  return { error: { code: err.code, message: err.message, details: err.details } };
}
