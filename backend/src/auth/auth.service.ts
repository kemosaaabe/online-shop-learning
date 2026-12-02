import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { hash, verify } from 'argon2';
import { RegisterDto } from './schemas/register.schema.js';
import { authHashOptions, sessionTtlMs } from './constants/index.js';
import { LoginDto } from './schemas/login.schema.js';
import { UsersService } from '../users/users.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly prisma: PrismaService,
  ) {}

  async register(registerDto: RegisterDto) {
    const passwordHash = await hash(registerDto.password, authHashOptions);

    const user = await this.usersService.createUser({
      email: registerDto.email,
      password_hash: passwordHash,
    });

    return user;
  }

  async login(loginDto: LoginDto) {
    const user = await this.usersService.findActiveByEmail(loginDto.email);

    const isPasswordCorrect = await verify(
      user.passwordHash,
      loginDto.password,
    );

    if (!isPasswordCorrect) {
      throw new UnauthorizedException('Неверный email или пароль');
    }

    const sessionToken = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(sessionToken).digest('hex');

    const expiresAt = new Date(Date.now() + sessionTtlMs);

    await this.prisma.client.session.create({
      data: {
        tokenHash,
        userId: BigInt(user.id),
        expiresAt,
      },
    });

    return {
      user: { id: user.id, email: user.email },
      sessionToken,
      expiresAt: expiresAt,
    };
  }

  async logout(sessionToken?: string) {
    if (!sessionToken) {
      return;
    }

    const tokenHash = createHash('sha256').update(sessionToken).digest('hex');

    try {
      await this.prisma.client.session.delete({
        where: {
          tokenHash,
        },
      });
    } catch (error) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        return;
      }

      throw error;
    }
  }

  async getMe(sessionToken?: string) {
    const currentUser = await this.usersService.getCurrentUser(sessionToken);

    return { id: currentUser.id, email: currentUser.email };
  }
}
