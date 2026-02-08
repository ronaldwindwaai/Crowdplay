import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { redis, cacheSet, cacheGet, cacheDel, cacheIncr } from '../config/redis';
import { query, queryOne } from '../config/database';
import { generateId, generateOTP, normalizePhoneNumber } from '../utils/helpers';
import { BadRequestError, RateLimitError, UnauthorizedError } from '../utils/errors';
import { User, AuthPayload } from '../types';
import { logger } from '../utils/logger';

export class AuthService {
  // Send OTP to phone number
  async sendOTP(phoneNumber: string, countryCode: string): Promise<{ success: boolean; expiresIn: number }> {
    const normalizedPhone = normalizePhoneNumber(phoneNumber, countryCode);

    // Rate limit check
    const attempts = await cacheIncr(`ratelimit:otp:${normalizedPhone}`, 3600);
    if (attempts > 3) {
      throw new RateLimitError('Too many OTP requests. Please try again in 1 hour.');
    }

    const otp = generateOTP();
    const hashedOtp = await bcrypt.hash(otp, 10);

    // Store OTP in Redis with 5-minute TTL
    await cacheSet(`otp:${normalizedPhone}`, hashedOtp, 300);

    // In development, log OTP. In production, send via Twilio
    if (env.isDev) {
      logger.info(`[DEV] OTP for ${normalizedPhone}: ${otp}`);
    } else {
      await this.sendSMS(normalizedPhone, `Your CrowdPlay verification code is: ${otp}`);
    }

    return { success: true, expiresIn: 300 };
  }

  // Verify OTP and authenticate
  async verifyOTP(phoneNumber: string, otp: string, countryCode: string = '+264'): Promise<{
    token: string;
    user: User;
    isNewUser: boolean;
  }> {
    const normalizedPhone = normalizePhoneNumber(phoneNumber, countryCode);
    const storedHash = await cacheGet<string>(`otp:${normalizedPhone}`);

    if (!storedHash) {
      throw new BadRequestError('OTP expired or not found. Please request a new one.');
    }

    const isValid = await bcrypt.compare(otp, storedHash);
    if (!isValid) {
      throw new UnauthorizedError('Invalid OTP');
    }

    // Delete used OTP
    await cacheDel(`otp:${normalizedPhone}`);

    // Find or create user
    let user = await queryOne<User>(
      'SELECT * FROM users WHERE phone_number = $1',
      [normalizedPhone]
    );

    const isNewUser = !user;

    if (!user) {
      const id = generateId();
      const rows = await query<User>(
        `INSERT INTO users (id, phone_number, display_name)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [id, normalizedPhone, `User${normalizedPhone.slice(-4)}`]
      );
      user = rows[0];
    }

    // Generate JWT
    const token = this.generateToken(user.id, normalizedPhone);

    // Cache user
    await cacheSet(`user:${user.id}`, user, 300);

    return { token, user, isNewUser };
  }

  // Refresh token
  async refreshToken(userId: string): Promise<{ token: string }> {
    const user = await queryOne<User>(
      'SELECT * FROM users WHERE id = $1 AND is_active = true',
      [userId]
    );

    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    const token = this.generateToken(user.id, user.phone_number);
    return { token };
  }

  private generateToken(userId: string, phone: string): string {
    return jwt.sign(
      { userId, phone } as Omit<AuthPayload, 'iat' | 'exp'>,
      env.jwt.secret,
      { expiresIn: env.jwt.expiresIn as string }
    );
  }

  private async sendSMS(to: string, body: string): Promise<void> {
    if (!env.twilio.accountSid || !env.twilio.authToken) {
      logger.warn('Twilio not configured, skipping SMS');
      return;
    }

    try {
      const twilio = require('twilio')(env.twilio.accountSid, env.twilio.authToken);
      await twilio.messages.create({
        body,
        from: env.twilio.phoneNumber,
        to,
      });
      logger.info(`SMS sent to ${to}`);
    } catch (error) {
      logger.error('Failed to send SMS', error);
      throw new BadRequestError('Failed to send OTP. Please try again.');
    }
  }
}

export const authService = new AuthService();
