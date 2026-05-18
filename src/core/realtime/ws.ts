import { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { IncomingMessage } from 'http';
import { verifyAccessToken } from '../auth/jwt';
import { queueEvents } from '../../modules/queue/queue.service';

type AuthenticatedSocket = WebSocket & {
  isAlive: boolean;
  userId: string;
  role: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
};

type PresenceEntry = {
  userId: string;
  role: string;
  tenantId: string;
  hospitalId: string;
  connectedAt: Date;
};

const presence = new Map<WebSocket, PresenceEntry>();

export function getPresence(tenantId: string, hospitalId: string): PresenceEntry[] {
  return Array.from(presence.values()).filter(
    (e) => e.tenantId === tenantId && e.hospitalId === hospitalId,
  );
}

function parseToken(req: IncomingMessage): string | null {
  const url = req.url ?? '';
  const match = url.match(/[?&]token=([^&]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function shouldReceiveQueueUpdate(
  socket: AuthenticatedSocket,
  event: { tenantId: string; hospitalId: string },
): boolean {
  return socket.tenantId === event.tenantId && socket.hospitalId === event.hospitalId;
}

export function registerWebSocket(httpServer: HttpServer): void {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  // ── Queue event broadcast ────────────────────────────────────────────────
  queueEvents.on('queue:update', (token: { tenantId: string; hospitalId: string }) => {
    wss.clients.forEach((client) => {
      const s = client as AuthenticatedSocket;
      if (s.readyState === WebSocket.OPEN && shouldReceiveQueueUpdate(s, token)) {
        s.send(JSON.stringify({ type: 'queue:update', payload: token }));
      }
    });
  });

  // ── Heartbeat interval ───────────────────────────────────────────────────
  const heartbeatInterval = setInterval(() => {
    wss.clients.forEach((client) => {
      const s = client as AuthenticatedSocket;
      if (!s.isAlive) {
        presence.delete(s);
        s.terminate();
        return;
      }
      s.isAlive = false;
      s.ping();
    });
  }, 30000);

  wss.on('close', () => clearInterval(heartbeatInterval));

  // ── Connection handler ───────────────────────────────────────────────────
  wss.on('connection', (rawSocket, req) => {
    const socket = rawSocket as AuthenticatedSocket;
    socket.isAlive = true;

    // Authenticate via ?token= query parameter
    const rawToken = parseToken(req);
    if (!rawToken) {
      socket.send(JSON.stringify({ type: 'error', message: 'Missing token' }));
      socket.close(4001, 'Unauthorized');
      return;
    }

    let payload: ReturnType<typeof verifyAccessToken>;
    try {
      payload = verifyAccessToken(rawToken);
    } catch {
      socket.send(JSON.stringify({ type: 'error', message: 'Invalid token' }));
      socket.close(4001, 'Unauthorized');
      return;
    }

    socket.userId = payload.userId;
    socket.role = payload.role;
    socket.tenantId = payload.tenantId;
    socket.hospitalId = payload.hospitalId;
    socket.branchId = payload.branchId;

    presence.set(socket, {
      userId: socket.userId,
      role: socket.role,
      tenantId: socket.tenantId,
      hospitalId: socket.hospitalId,
      connectedAt: new Date(),
    });

    socket.send(
      JSON.stringify({
        type: 'welcome',
        message: 'QueueRx realtime channel connected',
        role: socket.role,
      }),
    );

    socket.on('pong', () => {
      socket.isAlive = true;
    });

    socket.on('message', (raw) => {
      if (socket.readyState !== WebSocket.OPEN) return;
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string; payload?: unknown };
        if (msg.type === 'ping') {
          socket.send(JSON.stringify({ type: 'pong' }));
          return;
        }
        if (msg.type === 'presence:list') {
          socket.send(
            JSON.stringify({
              type: 'presence:list',
              payload: getPresence(socket.tenantId, socket.hospitalId),
            }),
          );
          return;
        }
        // Echo unknown messages back to the sender
        socket.send(JSON.stringify({ type: 'echo', payload: msg }));
      } catch {
        socket.send(JSON.stringify({ type: 'error', message: 'Invalid JSON' }));
      }
    });

    socket.on('close', () => {
      presence.delete(socket);
    });
  });
}
