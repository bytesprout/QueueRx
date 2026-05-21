import { Client } from 'minio';
import { env } from '../../config/env';

let _client: Client | undefined;

function getMinioClient(): Client {
  if (!_client) {
    const url = new URL(env.MINIO_ENDPOINT);
    _client = new Client({
      endPoint: url.hostname,
      port: url.port ? parseInt(url.port) : (url.protocol === 'https:' ? 443 : 9000),
      useSSL: url.protocol === 'https:',
      accessKey: env.MINIO_ACCESS_KEY,
      secretKey: env.MINIO_SECRET_KEY,
    });
  }
  return _client;
}

export async function ensureBucket(): Promise<void> {
  const client = getMinioClient();
  const exists = await client.bucketExists(env.MINIO_BUCKET);
  if (!exists) {
    await client.makeBucket(env.MINIO_BUCKET);
    const policy = JSON.stringify({
      Version: '2012-10-17',
      Statement: [{ Effect: 'Allow', Principal: { AWS: ['*'] }, Action: ['s3:GetObject'], Resource: [`arn:aws:s3:::${env.MINIO_BUCKET}/*`] }],
    });
    await client.setBucketPolicy(env.MINIO_BUCKET, policy);
  }
}

export async function uploadFile(buffer: Buffer, objectName: string, contentType: string): Promise<string> {
  await ensureBucket();
  const client = getMinioClient();
  await client.putObject(env.MINIO_BUCKET, objectName, buffer, buffer.length, { 'Content-Type': contentType });
  const url = new URL(env.MINIO_ENDPOINT);
  return `${url.protocol}//${url.hostname}${url.port ? ':' + url.port : ''}/${env.MINIO_BUCKET}/${objectName}`;
}

export async function getPresignedUrl(objectName: string, expirySeconds = 3600): Promise<string> {
  const client = getMinioClient();
  return client.presignedGetObject(env.MINIO_BUCKET, objectName, expirySeconds);
}

export async function deleteFile(objectName: string): Promise<void> {
  const client = getMinioClient();
  await client.removeObject(env.MINIO_BUCKET, objectName);
}
