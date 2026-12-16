import { z } from 'zod';

export const emailSchema = z.string().email('Enter a valid email');
export const phoneSchema = z
  .string()
  .min(9, 'Enter a valid phone')
  .regex(/^\+?[0-9 ()-]+$/, 'Enter a valid phone');

export const passwordSchema = z
  .string()
  .min(8, 'Minimum 8 characters')
  .regex(/[A-Z]/, 'Include one uppercase letter')
  .regex(/[0-9]/, 'Include one number');

export const loginSchema = z.object({
  identifier: z.string().min(3, 'Enter email or phone'),
  password: z.string().min(1, 'Enter your password'),
  mfa_code: z.string().optional(),
});

export const registerSchema = z.object({
  full_name: z.string().min(2, 'Enter your full name'),
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  user_type: z.enum(['customer', 'lawyer']),
  preferred_language: z.enum(['en', 'am']).default('en'),
});

export const forgotPasswordSchema = z.object({ identifier: z.string().min(3) });
export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  new_password: passwordSchema,
});