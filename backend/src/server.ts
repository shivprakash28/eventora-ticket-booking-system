import { createApp } from './app';
import { getEnv } from './config/env';

const env = getEnv();
const app = createApp();

app.listen(env.PORT, () => {
  console.info(`Eventora API listening on port ${env.PORT} (${env.NODE_ENV})`);
});
