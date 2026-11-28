import { z } from 'zod';
import mongoose from 'mongoose';

export const createRequestSchema = z.object({
  offerId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid offer ID',
  }),
  hours: z.number().int('Hours must be an integer').min(1, 'Minimum 1 hour').max(3, 'Maximum 3 hours'),
  message: z.string().trim().min(1, 'Message is required').max(500, 'Message cannot exceed 500 characters'),
});

export const getRequestsQuerySchema = z.object({
  role: z.enum(['incoming', 'outgoing'], {
    errorMap: () => ({ message: "Role query param must be 'incoming' or 'outgoing'" }),
  }),
});

export const requestIdParamSchema = z.object({
  id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid request ID',
  }),
});
