import { randomWish } from '../../../server/handlers/randomWish';
import type { Env } from '../../../server/types';

export const onRequestGet: PagesFunction<Env> = ({ request, env }) => randomWish(request, env);
