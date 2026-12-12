import { heartbeat } from '../../../server/handlers/heartbeat';
import type { Env } from '../../../server/types';

export const onRequestPost: PagesFunction<Env> = ({ request, env }) => heartbeat(request, env);
