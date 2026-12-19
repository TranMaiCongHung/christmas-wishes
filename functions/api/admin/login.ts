import { adminLogin } from '../../../server/handlers/admin';
import type { Env } from '../../../server/types';

export const onRequestPost: PagesFunction<Env> = ({ request, env }) => adminLogin(request, env);
