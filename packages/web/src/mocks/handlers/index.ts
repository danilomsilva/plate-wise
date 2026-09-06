import { authHandlers } from './auth';
import { entriesHandlers } from './entries';
import { healthHandlers } from './health';
import { profileHandlers } from './profile';

export const handlers = [
  ...healthHandlers,
  ...authHandlers,
  ...profileHandlers,
  ...entriesHandlers,
];
