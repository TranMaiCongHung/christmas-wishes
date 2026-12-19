import { adminWishReplies } from '../../../../../server/handlers/admin';
import type { Env } from '../../../../../server/types';

export const onRequestGet: PagesFunction<Env, 'id'> = ({ request, env, params }) =>
  adminWishReplies(request, env, String(params.id));
