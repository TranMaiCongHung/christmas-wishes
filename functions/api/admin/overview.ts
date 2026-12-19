import { adminOverview } from '../../../server/handlers/admin';
import type { Env } from '../../../server/types';

export const onRequestGet: PagesFunction<Env> = ({ request, env }) => adminOverview(request, env);
