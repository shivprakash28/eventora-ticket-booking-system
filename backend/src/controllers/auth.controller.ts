import { Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { authService } from '../services/auth.service';
import { asyncHandler } from '../utils/asyncHandler';
import { LoginInput, RegisterInput } from '../validators/auth.validator';

export const registerController = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.register(req.body as RegisterInput);
  res.status(201).json(result);
});

export const loginController = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.login(req.body as LoginInput);
  res.status(200).json(result);
});

export const meController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED');
  }
  const user = await authService.getCurrentUser(req.user.userId);
  res.status(200).json({ user });
});
