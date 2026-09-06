import { authHandlers } from './auth';
import { entriesHandlers } from './entries';
import { healthHandlers } from './health';
import { householdHandlers } from './household';
import { profileHandlers } from './profile';
import { scoresHandlers } from './scores';

export const handlers = [
  ...healthHandlers,
  ...authHandlers,
  ...profileHandlers,
  ...entriesHandlers,
  ...scoresHandlers,
  ...householdHandlers,
];
