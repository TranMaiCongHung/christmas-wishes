import { adminDeleteWish, adminUpdateWish } from '../../../../server/handlers/admin';
import type { Env } from '../../../../server/types';

export const onRequestPatch: PagesFunction<Env> = ({ request, env, params }) =>
  adminUpdateWish(request, env, String(params.id ?? ''));

export const onRequestDelete: PagesFunction<Env> = ({ request, env, params }) =>
  adminDeleteWish(request, env, String(params.id ?? ''));
