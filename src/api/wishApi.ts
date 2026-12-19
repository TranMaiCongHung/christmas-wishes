import {
  CLIENT_ID_HEADER,
  type ApiErrorBody,
  type MyWishWithReplies,
  type NewReplyBody,
  type NewWishBody,
  type Wish,
  type WishReply,
} from '../../shared/wish';
import type { SiteStats } from '../../shared/stats';
import { WISH_CONFIG } from '../config/constants';
import type { WishApi } from '../types';

/** Lỗi có thông báo tiếng Việt hiển thị được cho người dùng. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

export function createWishApi(clientId: string, networkMessage: string): WishApi {
  async function request<T>(path: string, init: RequestInit): Promise<T> {
    let response: Response;
    let body: unknown;
    try {
      response = await fetch(WISH_CONFIG.apiBase + path, {
        ...init,
        headers: { 'Content-Type': 'application/json', [CLIENT_ID_HEADER]: clientId },
        cache: 'no-store',
        signal: AbortSignal.timeout(WISH_CONFIG.requestTimeoutMs),
      });
      // Không phải JSON (vd. chạy `vite` không có API, trả về HTML) cũng là lỗi kết nối.
      body = await response.json();
    } catch {
      throw new ApiError(networkMessage);
    }
    if (!response.ok) {
      const err = (body as Partial<ApiErrorBody> | null)?.error;
      throw new ApiError(err?.message ?? networkMessage, err?.code);
    }
    return body as T;
  }

  return {
    async fetchRandom() {
      const body = await request<{ wish?: Wish | null }>('/wishes/random', { method: 'GET' });
      if (body.wish === undefined) throw new ApiError(networkMessage);
      return body.wish;
    },
    async fetchMine() {
      const body = await request<{ wishes?: unknown }>('/wishes/mine', { method: 'GET' });
      if (!Array.isArray(body.wishes)) throw new ApiError(networkMessage);
      return body.wishes as MyWishWithReplies[];
    },
    async send(wish: NewWishBody) {
      await request('/wishes', { method: 'POST', body: JSON.stringify(wish) });
    },
    async report(id: string) {
      await request(`/wishes/${encodeURIComponent(id)}/report`, { method: 'POST' });
    },
    async reply(id: string, body: NewReplyBody) {
      const response = await request<{ reply?: Partial<WishReply> }>(
        `/wishes/${encodeURIComponent(id)}/reply`,
        { method: 'POST', body: JSON.stringify(body) },
      );
      const reply = response.reply;
      if (
        !reply ||
        typeof reply.id !== 'string' ||
        typeof reply.content !== 'string' ||
        typeof reply.createdAt !== 'number'
      ) {
        throw new ApiError(networkMessage);
      }
      return { id: reply.id, content: reply.content, createdAt: reply.createdAt };
    },
    async heartbeat() {
      const body = await request<Partial<SiteStats>>('/stats/heartbeat', { method: 'POST' });
      if (
        typeof body.online !== 'number' ||
        typeof body.wishes !== 'number' ||
        typeof body.delivered !== 'number'
      ) {
        throw new ApiError(networkMessage);
      }
      return { online: body.online, wishes: body.wishes, delivered: body.delivered };
    },
  };
}
