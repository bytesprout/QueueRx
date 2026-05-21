export const openApiDocument = {
  openapi: '3.1.0',
  info: {
    title: 'QueueRx API',
    version: '1.0.0',
    description: 'Hospital queue, OPD, pharmacy, and display orchestration APIs',
  },
  servers: [{ url: '/api/v1' }],
  paths: {
    '/auth/login': {
      post: {
        summary: 'Login',
      },
    },
    '/queue/tokens': {
      get: { summary: 'List queue tokens' },
      post: { summary: 'Create queue token' },
    },
    '/queue/tokens/{tokenId}/state': {
      patch: { summary: 'Transition queue token state' },
    },
    '/display/queue-stream': {
      get: { summary: 'Queue SSE stream for signage clients' },
    },
  },
} as const;
