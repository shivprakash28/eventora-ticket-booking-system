import { Prisma, Role, User } from '@prisma/client';
import { AppError } from '../errors/AppError';
import { userRepository } from '../repositories/user.repository';
import { AuthUserDto } from '../types/auth';
import { hashPassword, signAccessToken, verifyPassword } from '../utils/auth';
import { LoginInput, RegisterInput } from '../validators/auth.validator';

export interface AuthResponse {
  user: AuthUserDto;
  token: string;
}

function toAuthUserDto(user: Pick<User, 'id' | 'name' | 'email' | 'role' | 'createdAt'>): AuthUserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt
  };
}

export const authService = {
  async register(input: RegisterInput): Promise<AuthResponse> {
    const existing = await userRepository.findByEmail(input.email);
    if (existing) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_ALREADY_EXISTS');
    }

    const passwordHash = await hashPassword(input.password);

    try {
      // Public registration always assigns USER role to prevent privilege escalation.
      const user = await userRepository.createUser({
        name: input.name,
        email: input.email,
        passwordHash,
        role: Role.USER
      });

      const token = signAccessToken({ userId: user.id, role: user.role });
      return { user, token };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new AppError('An account with this email already exists', 409, 'EMAIL_ALREADY_EXISTS');
      }
      throw err;
    }
  },

  async login(input: LoginInput): Promise<AuthResponse> {
    const userRecord = await userRepository.findByEmail(input.email);
    if (!userRecord) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const isPasswordValid = await verifyPassword(input.password, userRecord.passwordHash);
    if (!isPasswordValid) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const user = toAuthUserDto(userRecord);
    const token = signAccessToken({ userId: user.id, role: user.role });
    return { user, token };
  },

  async getCurrentUser(userId: string): Promise<AuthUserDto> {
    const user = await userRepository.findSafeById(userId);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }
    return user;
  }
};
