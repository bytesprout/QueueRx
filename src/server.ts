import { createServer } from 'http';
import { createApp } from './app';
import { env } from './config/env';
import { registerWebSocket } from './core/realtime/ws';
import { logger } from './core/logging/logger';

const app = createApp();
const server = createServer(app);
registerWebSocket(server);

server.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, 'QueueRx API listening');
});
