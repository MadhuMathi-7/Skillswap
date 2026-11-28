import { z } from 'zod';
import { CATEGORIES } from '../constants/index.js';
import mongoose from 'mongoose';

export const createOfferSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(100, 'Title cannot exceed 100 characters'),
  description: z.string().trim().min(1, 'Description is required').max(1000, 'Description cannot exceed 1000 characters'),
  category: z.enum(CATEGORIES, {
    errorMap: () => ({ message: `Category must be one of: ${CATEGORIES.join(', ')}` }),
  }),
});

export const updateOfferSchema = createOfferSchema.partial();

export const offerIdParamSchema = z.object({
  id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid offer ID',
  }),
});
