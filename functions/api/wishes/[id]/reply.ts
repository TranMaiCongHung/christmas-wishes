import { replyWish } from '../../../../server/handlers/replyWish';
import type { Env } from '../../../../server/types';

export const onRequestPost: PagesFunction<Env, 'id'> = ({ request, env, params }) =>
  replyWish(request, env, String(params.id));
