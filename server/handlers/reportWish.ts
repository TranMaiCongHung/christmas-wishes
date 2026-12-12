import { ERROR_MESSAGES, SERVER_CONFIG } from '../config';
import { guard, HttpError, json } from '../http';
import { hashClient, hashIp, requireSalt } from '../identity';
import type { Env } from '../types';

// UNIQUE(wish_id, ip_hash) loại báo cáo trùng.
const INSERT_REPORT = `
INSERT OR IGNORE INTO reports (wish_id, ip_hash, created_at)
SELECT id, ?, ? FROM wishes WHERE id = ?`;

// Đếm lại từ bảng reports trong một câu lệnh nên không lệch khi nhiều request đến cùng lúc.
const APPLY_REPORTS = `
UPDATE wishes SET
  report_count = (SELECT COUNT(*) FROM reports WHERE wish_id = ?),
  status = CASE WHEN (SELECT COUNT(*) FROM reports WHERE wish_id = ?) >= ? THEN 'hidden' ELSE status END
WHERE id = ?`;

export function reportWish(
  request: Request,
  env: Env,
  wishId: string,
  now: number = Date.now(),
): Promise<Response> {
  return guard(async () => {
    const salt = requireSalt(env);
    // Bắt buộc header riêng: trang khác không thể giả mạo báo cáo từ trình duyệt của khách (CORS preflight).
    await hashClient(request);
    const exists = await env.DB.prepare('SELECT id FROM wishes WHERE id = ?').bind(wishId).first();
    if (!exists) throw new HttpError(404, 'not_found', ERROR_MESSAGES.notFound);
    const ipHash = await hashIp(request, salt);
    await env.DB.prepare(INSERT_REPORT).bind(ipHash, now, wishId).run();
    await env.DB.prepare(APPLY_REPORTS).bind(wishId, wishId, SERVER_CONFIG.reportHideThreshold, wishId).run();
    return json({ ok: true });
  });
}
