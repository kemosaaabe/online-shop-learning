import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { DatabaseService } from '../database/database.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  UserCreate,
  UserLoginAuthResponse,
  UserGetMeResponse,
} from './interfaces/index.js';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';

@Injectable()
export class UsersService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly prisma: PrismaService,
  ) {}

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
    const { rows: currentUser } =
      await this.databaseService.makeQuery<UserLoginAuthResponse>(
        `
            SELECT id, email, password_hash
            FROM shop.users
            WHERE email = $1
                AND is_active = TRUE
        `,
        [email],
      );

    if (currentUser.length === 0) {
      throw new UnauthorizedException('Неверный email или пароль');
    }

    return currentUser[0];
  }

  async getCurrentUser(sessionToken?: string) {
    if (!sessionToken) {
      throw new UnauthorizedException('');
    }

    const tokenHash = createHash('sha256').update(sessionToken).digest('hex');

    const { rows: currentUser } =
      await this.databaseService.makeQuery<UserGetMeResponse>(
        `
        SELECT
            u.id,
            u.email,
            u.role,
            s.expires_at
        FROM shop.users as u
        JOIN shop.sessions as s
            ON u.id = s.user_id
        WHERE s.token_hash = $1
            AND u.is_active = TRUE
            AND s.expires_at > now()
        `,
        [tokenHash],
      );

    if (currentUser.length === 0) {
      throw new UnauthorizedException('');
    }

    return {
      id: currentUser[0].id,
      email: currentUser[0].email,
      role: currentUser[0].role,
    };
  }
}
