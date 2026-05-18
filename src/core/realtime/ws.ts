import { Server as HttpServer } from 'http';
import { WebSocketServer } from 'ws';

export function registerWebSocket(httpServer: HttpServer): void {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (socket) => {
    socket.send(JSON.stringify({ type: 'welcome', message: 'QueueRx realtime channel connected' }));

    const heartbeat = setInterval(() => {
      if (socket.readyState === socket.OPEN) {
        socket.ping();
      }
    }, 30000);

    socket.on('message', (message) => {
      if (socket.readyState === socket.OPEN) {
        socket.send(JSON.stringify({ type: 'echo', payload: message.toString() }));
      }
    });

    socket.on('close', () => {
      clearInterval(heartbeat);
    });
  });
}
