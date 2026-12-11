import { Role } from '@prisma/client';

export interface AuthTokenPayload {
  userId: string;
  role: Role;
}

export interface AuthUserDto {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: Date;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthTokenPayload;
    }
  }
}
