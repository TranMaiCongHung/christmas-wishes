import { createWish } from '../../../server/handlers/createWish';
import type { Env } from '../../../server/types';

export const onRequestPost: PagesFunction<Env> = ({ request, env }) => createWish(request, env);
