import { myWishes } from '../../../server/handlers/myWishes';
import type { Env } from '../../../server/types';

export const onRequestGet: PagesFunction<Env> = ({ request, env }) => myWishes(request, env);
