import { codePointLength, sanitizeText, WISH_LIMITS } from '../shared/wish';
import { ERROR_MESSAGES, SERVER_CONFIG } from './config';
import { HttpError } from './http';
import { findViolation } from './moderation';

export interface ValidWish {
  readonly content: string;
  readonly author: string | null;
  readonly turnstileToken: string;
}

export interface ValidReply {
  readonly content: string;
}

const invalid = (code: string, message: string): HttpError => new HttpError(400, code, message);

function optionalString(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw invalid('bad_json', ERROR_MESSAGES.badJson);
  return value;
}

function checkModeration(text: string): void {
  const violation = findViolation(text);
  if (violation) throw invalid(violation, ERROR_MESSAGES[violation]);
}

export function parseNewWish(body: unknown): ValidWish {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw invalid('bad_json', ERROR_MESSAGES.badJson);
  }
  const fields = body as Record<string, unknown>;
  const content = sanitizeText(optionalString(fields.content));
  const author = sanitizeText(optionalString(fields.author));
  const turnstileToken = optionalString(fields.turnstileToken);
  if (turnstileToken.length > SERVER_CONFIG.maxTurnstileTokenLength) {
    throw invalid('turnstile', ERROR_MESSAGES.turnstile);
  }
  if (!content) throw invalid('content_required', ERROR_MESSAGES.contentRequired);
  if (codePointLength(content) > WISH_LIMITS.contentMax) {
    throw invalid('content_too_long', ERROR_MESSAGES.contentTooLong);
  }
  if (codePointLength(author) > WISH_LIMITS.authorMax) {
    throw invalid('author_too_long', ERROR_MESSAGES.authorTooLong);
  }
  checkModeration(content);
  checkModeration(author);
  return { content, author: author || null, turnstileToken };
}

export function parseNewReply(body: unknown): ValidReply {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw invalid('bad_json', ERROR_MESSAGES.badJson);
  }
  const fields = body as Record<string, unknown>;
  const content = sanitizeText(optionalString(fields.content));
  if (!content) throw invalid('reply_required', ERROR_MESSAGES.replyRequired);
  if (codePointLength(content) > WISH_LIMITS.replyMax) {
    throw invalid('reply_too_long', ERROR_MESSAGES.replyTooLong);
  }
  checkModeration(content);
  return { content };
}
