import { z } from 'zod';
import type { HotelSearchInput } from '../../../packages/shared/src/types.ts';

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

const searchSchema = z
  .object({
    city: z.string().trim().min(2, 'City must contain at least two characters').max(80),
    checkIn: z.string().regex(isoDate, 'Check-in must use YYYY-MM-DD'),
    checkOut: z.string().regex(isoDate, 'Check-out must use YYYY-MM-DD'),
  })
  .superRefine((value, context) => {
    const checkIn = Date.parse(`${value.checkIn}T00:00:00Z`);
    const checkOut = Date.parse(`${value.checkOut}T00:00:00Z`);

    if (Number.isNaN(checkIn)) {
      context.addIssue({ code: 'custom', path: ['checkIn'], message: 'Invalid check-in date' });
    }
    if (Number.isNaN(checkOut)) {
      context.addIssue({ code: 'custom', path: ['checkOut'], message: 'Invalid check-out date' });
    }
    if (!Number.isNaN(checkIn) && !Number.isNaN(checkOut) && checkOut <= checkIn) {
      context.addIssue({
        code: 'custom',
        path: ['checkOut'],
        message: 'Check-out must be later than check-in',
      });
    }
  });

export type ValidationResult =
  | { success: true; data: HotelSearchInput }
  | { success: false; errors: Record<string, string> };

export function validateSearchInput(input: unknown): ValidationResult {
  const result = searchSchema.safeParse(input);
  if (result.success) return { success: true, data: result.data };

  return {
    success: false,
    errors: Object.fromEntries(
      result.error.issues.map((issue) => [String(issue.path[0] ?? 'request'), issue.message]),
    ),
  };
}
