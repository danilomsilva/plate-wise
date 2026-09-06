import { authHandlers } from './auth';
import { entriesHandlers } from './entries';
import { healthHandlers } from './health';
import { profileHandlers } from './profile';
import { scoresHandlers } from './scores';

export const handlers = [
  ...healthHandlers,
  ...authHandlers,
  ...profileHandlers,
  ...entriesHandlers,
  ...scoresHandlers,
];
