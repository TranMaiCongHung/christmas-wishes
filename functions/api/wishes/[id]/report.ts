import { reportWish } from '../../../../server/handlers/reportWish';
import type { Env } from '../../../../server/types';

export const onRequestPost: PagesFunction<Env, 'id'> = ({ request, env, params }) =>
  reportWish(request, env, String(params.id));
