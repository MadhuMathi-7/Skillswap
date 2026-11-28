import mongoose from 'mongoose';
import { SessionRequest } from '../models/SessionRequest.js';
import { SkillOffer } from '../models/SkillOffer.js';
import { LedgerEntry } from '../models/LedgerEntry.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { computeBalance } from '../utils/balance.js';
import { STATE_TRANSITIONS } from '../utils/stateMachine.js';
import { REQUEST_STATUS } from '../constants/index.js';

/**
 * POST /requests
 * Body: { offerId, hours, message }
 * Rules:
 * - 404 if offer missing
 * - 403 if requesting own offer
 * - 409 if balance < hours (FR-9)
 * - 409 if active (pending/accepted) request already exists on this offer from user (FR-10)
 */
export const createRequest = asyncHandler(async (req, res, next) => {
  const { offerId, hours, message } = req.body;

  const offer = await SkillOffer.findById(offerId);
  if (!offer) {
    return next(new AppError('Offer not found', 404));
  }

  // 403 if requesting own offer
  if (offer.owner.toString() === req.user._id.toString()) {
    return next(new AppError('You cannot request your own skill offer', 403));
  }

  // Check user balance (409 if balance < hours)
  const { balance } = await computeBalance(req.user._id);
  if (balance < hours) {
    return next(
      new AppError(
        `Insufficient balance. You have ${balance} hr(s) available, but requested ${hours} hr(s)`,
        409
      )
    );
  }

  // 409 if already have pending/accepted request on this offer
  const existingRequest = await SessionRequest.findOne({
    offer: offerId,
    requester: req.user._id,
    status: { $in: [REQUEST_STATUS.PENDING, REQUEST_STATUS.ACCEPTED] },
  });

  if (existingRequest) {
    return next(
      new AppError(
        'You already have an active (pending or accepted) request for this offer',
        409
      )
    );
  }

  const sessionRequest = await SessionRequest.create({
    offer: offer._id,
    requester: req.user._id,
    provider: offer.owner, // Copied from offer.owner
    hours,
    message,
    status: REQUEST_STATUS.PENDING,
  });

  const populated = await sessionRequest.populate([
    { path: 'offer', select: 'title category' },
    { path: 'provider', select: 'name email' },
    { path: 'requester', select: 'name email' },
  ]);

  res.status(201).json(populated);
});

/**
 * GET /requests?role=incoming|outgoing
 * Rule 11: returns requests populated with offer title and the other person's name.
 * 400 for any other role value.
 */
export const getRequests = asyncHandler(async (req, res, next) => {
  const { role } = req.query;

  if (role !== 'incoming' && role !== 'outgoing') {
    return next(new AppError("Role query param must be 'incoming' or 'outgoing'", 400));
  }

  let filter = {};
  if (role === 'incoming') {
    filter = { provider: req.user._id };
  } else {
    filter = { requester: req.user._id };
  }

  const requests = await SessionRequest.find(filter)
    .populate('offer', 'title category')
    .populate('provider', 'name email')
    .populate('requester', 'name email')
    .sort({ createdAt: -1 });

  res.status(200).json(requests);
});

/**
 * Transition handler helper for accept, decline, cancel
 */
const handleTransition = (actionName) =>
  asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Request not found', 404));
    }

    const sessionRequest = await SessionRequest.findById(id);
    if (!sessionRequest) {
      return next(new AppError('Request not found', 404));
    }

    const isRequester = sessionRequest.requester.toString() === req.user._id.toString();
    const isProvider = sessionRequest.provider.toString() === req.user._id.toString();

    // Not a participant -> 403
    if (!isRequester && !isProvider) {
      return next(new AppError('Forbidden: you are not a participant in this request', 403));
    }

    const userRole = isRequester ? 'requester' : 'provider';
    const transition = STATE_TRANSITIONS[actionName];
    if (!transition) {
      return next(new AppError(`Unknown transition action: ${actionName}`, 400));
    }

    // Check status allows this transition
    if (!transition.from.includes(sessionRequest.status)) {
      return next(
        new AppError(
          `Cannot ${actionName} request with status '${sessionRequest.status}'`,
          409
        )
      );
    }

    // Check role allows this transition
    if (!transition.allowedRole(userRole, sessionRequest.status)) {
      return next(
        new AppError(
          `Forbidden: ${userRole} is not permitted to perform action '${actionName}' at status '${sessionRequest.status}'`,
          403
        )
      );
    }

    // Atomic update filtered on current status to prevent race conditions
    const updated = await SessionRequest.findOneAndUpdate(
      { _id: sessionRequest._id, status: sessionRequest.status },
      { $set: { status: transition.targetStatus } },
      { new: true }
    ).populate([
      { path: 'offer', select: 'title category' },
      { path: 'provider', select: 'name email' },
      { path: 'requester', select: 'name email' },
    ]);

    if (!updated) {
      return next(new AppError('Status was modified concurrently, please refresh', 409));
    }

    res.status(200).json(updated);
  });

export const acceptRequest = handleTransition('accept');
export const declineRequest = handleTransition('decline');
export const cancelRequest = handleTransition('cancel');

/**
 * POST /requests/:id/complete
 * Rule 9:
 * - Load request, 404 if missing
 * - Participant check: requester only (403 if provider or third party)
 * - Status check: must be accepted (409 if not accepted)
 * - Check requester balance >= hours (409 if not, FR-14)
 * - Insert LedgerEntry { type: 'session', from: requester, to: provider, hours, request }
 * - If that fails with duplicate key error (11000 on request), return 409 "Session already completed"
 * - Then atomically set status to 'completed'
 * - Second confirm returns 409
 */
export const completeRequest = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new AppError('Request not found', 404));
  }

  const sessionRequest = await SessionRequest.findById(id);
  if (!sessionRequest) {
    return next(new AppError('Request not found', 404));
  }

  const isRequester = sessionRequest.requester.toString() === req.user._id.toString();
  const isProvider = sessionRequest.provider.toString() === req.user._id.toString();

  // Must be participant
  if (!isRequester && !isProvider) {
    return next(new AppError('Forbidden: you are not a participant in this request', 403));
  }

  // Must be requester
  if (!isRequester) {
    return next(new AppError('Forbidden: only the requester can confirm session completion', 403));
  }

  // Must be currently accepted
  if (sessionRequest.status !== REQUEST_STATUS.ACCEPTED) {
    return next(
      new AppError(
        `Cannot complete request with status '${sessionRequest.status}'`,
        409
      )
    );
  }

  // Check requester's balance >= hours
  const { balance } = await computeBalance(sessionRequest.requester);
  if (balance < sessionRequest.hours) {
    return next(
      new AppError(
        `Insufficient balance to complete session. Required: ${sessionRequest.hours} hr(s), Available: ${balance} hr(s)`,
        409
      )
    );
  }

  // Insert LedgerEntry { type: 'session', from: requester, to: provider, hours, request }
  try {
    await LedgerEntry.create({
      type: 'session',
      from: sessionRequest.requester,
      to: sessionRequest.provider,
      hours: sessionRequest.hours,
      request: sessionRequest._id,
    });
  } catch (err) {
    if (err.code === 11000) {
      return next(new AppError('Session already completed', 409));
    }
    throw err;
  }

  // Atomically set status to completed
  const updated = await SessionRequest.findOneAndUpdate(
    { _id: sessionRequest._id, status: REQUEST_STATUS.ACCEPTED },
    { $set: { status: REQUEST_STATUS.COMPLETED } },
    { new: true }
  ).populate([
    { path: 'offer', select: 'title category' },
    { path: 'provider', select: 'name email' },
    { path: 'requester', select: 'name email' },
  ]);

  if (!updated) {
    return next(new AppError('Session was modified concurrently', 409));
  }

  res.status(200).json(updated);
});
