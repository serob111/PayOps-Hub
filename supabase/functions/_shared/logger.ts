export function logSafe(message: string, meta?: Record<string, unknown>) {
  const payload = meta ? { message, ...meta } : { message };
  console.log(JSON.stringify(payload));
}
