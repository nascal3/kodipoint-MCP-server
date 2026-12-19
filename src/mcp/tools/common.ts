import { z } from 'zod';

export const accessTokenSchema = z
  .string()
  .optional()
  .describe(
    'JWT access token from auth_login. Optional if KODIPOINT_ACCESS_TOKEN is configured on the server.',
  );

export const uuid = (description: string) =>
  z.string().uuid().describe(description);

export const paginationShape = {
  page: z.number().int().positive().optional(),
  limit: z.number().int().positive().optional(),
};
