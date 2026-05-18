import { Router } from 'express';
import { z } from 'zod';
import { signAccessToken, signRefreshToken, verifyAccessToken } from '../../core/auth/jwt';

const loginSchema = z.object({
  username: z.string().min(3),
  password: z.string().min(6),
  role: z.string(),
  tenantId: z.string().uuid(),
  hospitalId: z.string().uuid(),
  branchId: z.string().uuid().optional(),
});

export const authRouter = Router();

authRouter.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { role, tenantId, hospitalId, branchId } = parsed.data;
  const payload = {
    userId: crypto.randomUUID(),
    role,
    tenantId,
    hospitalId,
    branchId,
  };

  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.status(200).json({ accessToken, refreshToken });
});

authRouter.post('/refresh', (req, res) => {
  const token = req.cookies?.refreshToken;
  if (!token) {
    res.status(401).json({ error: 'Missing refresh token' });
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    const accessToken = signAccessToken(payload);
    res.status(200).json({ accessToken });
  } catch {
    res.status(401).json({ error: 'Invalid refresh token' });
  }
});

