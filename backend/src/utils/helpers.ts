import { v4 as uuidv4 } from 'uuid';

export function generateId(): string {
  return uuidv4();
}

export function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export function calculateLevel(xp: number): number {
  return Math.floor(Math.sqrt(xp / 100));
}

export function xpForLevel(level: number): number {
  return level * level * 100;
}

export function calculateTrendingScore(
  participants: number,
  comments: number,
  shares: number,
  hoursAge: number
): number {
  return (
    participants * 2 +
    comments * 3 +
    shares * 5 +
    Math.max(0, 100 - hoursAge)
  );
}

export function paginate(page: number, limit: number): { offset: number; limit: number } {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(Math.max(1, limit), 100);
  return {
    offset: (safePage - 1) * safeLimit,
    limit: safeLimit,
  };
}

export function sanitizeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

export function normalizePhoneNumber(phone: string, countryCode: string): string {
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith(countryCode.replace('+', ''))) {
    return `+${cleaned}`;
  }
  return `${countryCode}${cleaned}`;
}
