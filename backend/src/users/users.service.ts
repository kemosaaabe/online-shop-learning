import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UserCreate } from './interfaces/index.js';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async createUser(user: UserCreate) {
    try {
      const createdUser = await this.prisma.client.user.create({
        data: {
          email: user.email,
          passwordHash: user.password_hash,
          userCart: {
            create: {},
          },
        },
        select: {
          id: true,
          email: true,
        },
      });

      return { id: createdUser.id.toString(), email: createdUser.email };
    } catch (error: unknown) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Данный email уже занят');
      }

      throw error;
    }
  }

  async findActiveByEmail(email: string) {
    const currentUser = await this.prisma.client.user.findUnique({
      where: {
        email,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        passwordHash: true,
      },
    });

    if (!currentUser) {
      throw new UnauthorizedException('Неверный email или пароль');
    }

    return { ...currentUser, id: currentUser.id.toString() };
  }

  async getCurrentUser(sessionToken?: string) {
    if (!sessionToken) {
      throw new UnauthorizedException('');
    }

    const tokenHash = createHash('sha256').update(sessionToken).digest('hex');

    const currentUser = await this.prisma.client.session.findUnique({
      where: {
        tokenHash,
        expiresAt: {
          gt: new Date(Date.now()),
        },
        user: {
          isActive: true,
        },
      },
      select: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
          },
        },
      },
    });

    if (!currentUser) {
      throw new UnauthorizedException('');
    }

    return {
      id: currentUser.user.id.toString(),
      email: currentUser.user.email,
      role: currentUser.user.role,
    };
  }
}
