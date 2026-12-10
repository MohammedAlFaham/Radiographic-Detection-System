import { z } from 'zod';

export const indianPhoneRegex = /^(?:\+91)?[6-9]\d{9}$/;

export const registerSchema = z.object({
  fullName: z.string().trim().min(1, 'Enter your full name.').max(120),
  username: z.string().trim().min(4).max(20).regex(/^[A-Za-z0-9_]{4,20}$/, 'Use 4–20 letters, numbers or underscores.'),
  email: z.string().trim().email('Enter a valid email address.').max(254),
  password: z.string().min(8, 'Use at least 8 characters.'),
  confirmPassword: z.string().min(8),
  role: z.enum(['Doctor', 'Nurse', 'Radiologist', 'Other healthcare professional']),
  designation: z.string().trim().min(1, 'Enter your designation.').max(120),
  hospital: z.string().trim().min(1, 'Enter your hospital or clinic.').max(160),
  city: z.string().trim().min(1, 'Enter your city.').max(100),
  state: z.string().trim().min(1, 'Enter your state.').max(100),
  phone: z.string().trim().optional().default(''),
  phoneVisible: z.boolean().default(false),
  registrationNumber: z.string().trim().max(120).optional().default(''),
  termsAccepted: z.boolean().refine((value) => value, 'You must accept the Terms and Privacy Policy.'),
  captchaToken: z.string().optional().default(''),
  next: z.string().optional().default(''),
}).superRefine((data, ctx) => {
  if (data.password !== data.confirmPassword) {
    ctx.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Passwords do not match.' });
  }
  if (data.phone && !indianPhoneRegex.test(data.phone)) {
    ctx.addIssue({ code: 'custom', path: ['phone'], message: 'Enter a valid Indian mobile number, with optional +91.' });
  }
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your email or username.'),
  password: z.string().min(1, 'Enter your password.'),
  captchaToken: z.string().optional().default(''),
  next: z.string().optional().default(''),
});

export function captchaIsEnabled() {
  return process.env.AUTH_CAPTCHA_ENABLED === 'true';
}

export function captchaTokenError(token: string | undefined) {
  return captchaIsEnabled() && !token ? 'Complete the CAPTCHA challenge.' : null;
}
