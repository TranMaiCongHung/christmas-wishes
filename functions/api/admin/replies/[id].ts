import { adminDeleteReply } from '../../../../server/handlers/admin';
import type { Env } from '../../../../server/types';

export const onRequestDelete: PagesFunction<Env, 'id'> = ({ request, env, params }) =>
  adminDeleteReply(request, env, String(params.id));
