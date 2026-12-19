import { adminLogout } from '../../../server/handlers/admin';
import type { Env } from '../../../server/types';

export const onRequestPost: PagesFunction<Env> = ({ request }) => adminLogout(request);
