import { REQUEST_STATUS } from '../constants/index.js';

/**
 * State machine definition for SessionRequests.
 * Central transition map:
 * - action: { from: [...allowed current statuses], allowedRole: 'provider' | 'requester' | 'participant', to: target status }
 *
 * Rules:
 * - accept: pending -> accepted, provider only
 * - decline: pending -> declined, provider only
 * - cancel:
 *     - if pending: requester only
 *     - if accepted: requester or provider (participant)
 * - complete: accepted -> completed, requester only
 */
export const STATE_TRANSITIONS = {
  accept: {
    from: [REQUEST_STATUS.PENDING],
    targetStatus: REQUEST_STATUS.ACCEPTED,
    allowedRole: (role, currentStatus) => role === 'provider',
  },
  decline: {
    from: [REQUEST_STATUS.PENDING],
    targetStatus: REQUEST_STATUS.DECLINED,
    allowedRole: (role, currentStatus) => role === 'provider',
  },
  cancel: {
    from: [REQUEST_STATUS.PENDING, REQUEST_STATUS.ACCEPTED],
    targetStatus: REQUEST_STATUS.CANCELLED,
    allowedRole: (role, currentStatus) => {
      if (currentStatus === REQUEST_STATUS.PENDING) {
        return role === 'requester';
      }
      if (currentStatus === REQUEST_STATUS.ACCEPTED) {
        return role === 'requester' || role === 'provider';
      }
      return false;
    },
  },
  complete: {
    from: [REQUEST_STATUS.ACCEPTED],
    targetStatus: REQUEST_STATUS.COMPLETED,
    allowedRole: (role, currentStatus) => role === 'requester',
  },
};
