import { Role, User } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AuthUserDto } from '../types/auth';

const safeUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true
} as const;

export const userRepository = {
  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  },

  async findSafeById(id: string): Promise<AuthUserDto | null> {
    return prisma.user.findUnique({
      where: { id },
      select: safeUserSelect
    });
  },

  async createUser(data: {
    name: string;
    email: string;
    passwordHash: string;
    role?: Role;
  }): Promise<AuthUserDto> {
    return prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        role: data.role ?? Role.USER
      },
      select: safeUserSelect
    });
  }
};
