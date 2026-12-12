import type { ApiErrorBody } from '../shared/wish';
import { ERROR_MESSAGES, SERVER_CONFIG } from './config';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

/** Chạy handler; chỉ HttpError được trả chi tiết, mọi lỗi khác thành 500 chung chung (không lộ nội bộ). */
export async function guard(handler: () => Promise<Response>): Promise<Response> {
  try {
    return await handler();
  } catch (error) {
    const known = error instanceof HttpError ? error : new HttpError(500, 'server', ERROR_MESSAGES.server);
    const body: ApiErrorBody = { error: { code: known.code, message: known.message } };
    return json(body, known.status);
  }
}

/** Đọc body theo luồng và dừng ngay khi vượt trần (không tin Content-Length). */
async function readLimited(request: Request, maxBytes: number): Promise<string> {
  const tooLarge = new HttpError(413, 'too_large', ERROR_MESSAGES.tooLarge);
  if (Number(request.headers.get('Content-Length') ?? 0) > maxBytes) throw tooLarge;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw tooLarge;
    }
    text += decoder.decode(value, { stream: true });
  }
}

export async function readJson(request: Request): Promise<unknown> {
  const type = (request.headers.get('Content-Type') ?? '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') throw new HttpError(415, 'content_type', ERROR_MESSAGES.contentType);
  const text = await readLimited(request, SERVER_CONFIG.maxBodyBytes);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new HttpError(400, 'bad_json', ERROR_MESSAGES.badJson);
  }
}
