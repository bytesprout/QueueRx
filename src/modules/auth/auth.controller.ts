import { Router } from 'express';
import { z } from 'zod';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../core/auth/jwt';

const loginSchema = z.object({
  username: z.string().min(3),
  password: z.string().min(6),
  role: z.string(),
  tenantId: z.string().uuid(),
  hospitalId: z.string().uuid(),
  branchId: z.string().uuid().optional(),
});
const refreshSchema = z.object({
  refreshToken: z.string().min(1),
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

  res.status(200).json({ accessToken, refreshToken });
});

authRouter.post('/refresh', (req, res) => {
  const parsed = refreshSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const payload = verifyRefreshToken(parsed.data.refreshToken);
    const accessToken = signAccessToken(payload);
    res.status(200).json({ accessToken });
  } catch {
    res.status(401).json({ error: 'Invalid refresh token' });
  }
});
