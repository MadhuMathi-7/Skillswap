import { SkillOffer } from '../models/SkillOffer.js';
import { SessionRequest } from '../models/SessionRequest.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { CATEGORIES, REQUEST_STATUS } from '../constants/index.js';
import mongoose from 'mongoose';

// Utility to escape regex special characters
function escapeRegex(text) {
  return text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
}

/**
 * GET /offers
 * Query params: ?category= & ?q=
 * Rule 10: Excludes my own offers, filters by ?category=, searches title case-insensitively with ?q=
 */
export const getOffers = asyncHandler(async (req, res, next) => {
  const { category, q } = req.query;
  const filter = {
    owner: { $ne: req.user._id },
  };

  if (category && CATEGORIES.includes(category)) {
    filter.category = category;
  }

  if (q && q.trim()) {
    const escaped = escapeRegex(q.trim());
    filter.title = { $regex: escaped, $options: 'i' };
  }

  const offers = await SkillOffer.find(filter)
    .populate('owner', 'name email bio')
    .sort({ createdAt: -1 });

  res.status(200).json(offers);
});

/**
 * GET /offers/my
 * Returns offers created by the authenticated user
 */
export const getMyOffers = asyncHandler(async (req, res, next) => {
  const offers = await SkillOffer.find({ owner: req.user._id })
    .populate('owner', 'name email bio')
    .sort({ createdAt: -1 });

  res.status(200).json(offers);
});

/**
 * GET /offers/:id
 * Returns single offer populated with owner
 */
export const getOfferById = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new AppError('Offer not found', 404));
  }

  const offer = await SkillOffer.findById(id).populate('owner', 'name email bio');
  if (!offer) {
    return next(new AppError('Offer not found', 404));
  }

  res.status(200).json(offer);
});

/**
 * POST /offers
 * Creates a new skill offer owned by authenticated user
 */
export const createOffer = asyncHandler(async (req, res, next) => {
  const { title, description, category } = req.body;

  const offer = await SkillOffer.create({
    title,
    description,
    category,
    owner: req.user._id,
  });

  const populated = await offer.populate('owner', 'name email bio');
  res.status(201).json(populated);
});

/**
 * PATCH /offers/:id
 * Owner only (403 otherwise)
 */
export const updateOffer = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new AppError('Offer not found', 404));
  }

  const offer = await SkillOffer.findById(id);
  if (!offer) {
    return next(new AppError('Offer not found', 404));
  }

  if (offer.owner.toString() !== req.user._id.toString()) {
    return next(new AppError('Forbidden: you are not the owner of this offer', 403));
  }

  const { title, description, category } = req.body;
  if (title !== undefined) offer.title = title;
  if (description !== undefined) offer.description = description;
  if (category !== undefined) offer.category = category;

  await offer.save();
  const populated = await offer.populate('owner', 'name email bio');

  res.status(200).json(populated);
});

/**
 * DELETE /offers/:id
 * Owner only (403 otherwise)
 * FR-5: 409 if any pending or accepted request exists on the offer
 */
export const deleteOffer = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new AppError('Offer not found', 404));
  }

  const offer = await SkillOffer.findById(id);
  if (!offer) {
    return next(new AppError('Offer not found', 404));
  }

  if (offer.owner.toString() !== req.user._id.toString()) {
    return next(new AppError('Forbidden: you are not the owner of this offer', 403));
  }

  // Check if any pending or accepted request exists
  const activeRequest = await SessionRequest.findOne({
    offer: offer._id,
    status: { $in: [REQUEST_STATUS.PENDING, REQUEST_STATUS.ACCEPTED] },
  });

  if (activeRequest) {
    return next(
      new AppError(
        'Cannot delete offer with active (pending or accepted) session requests',
        409
      )
    );
  }

  await SkillOffer.findByIdAndDelete(offer._id);
  res.status(200).json({ message: 'Offer deleted successfully' });
});
