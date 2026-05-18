import { PrismaClient } from '@prisma/client';

let _client: PrismaClient | undefined;

export function getPrismaClient(): PrismaClient {
  if (!_client) {
    _client = new PrismaClient();
  }
  return _client;
}
