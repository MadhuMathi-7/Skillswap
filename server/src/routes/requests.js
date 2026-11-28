import express from 'express';
import {
  createRequest,
  getRequests,
  acceptRequest,
  declineRequest,
  cancelRequest,
  completeRequest,
} from '../controllers/requests.js';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import {
  createRequestSchema,
  requestIdParamSchema,
} from '../validators/requests.js';

const router = express.Router();

router.use(authenticate);

router.post('/', validate(createRequestSchema, 'body'), createRequest);
router.get('/', getRequests);

router.post('/:id/accept', validate(requestIdParamSchema, 'params'), acceptRequest);
router.post('/:id/decline', validate(requestIdParamSchema, 'params'), declineRequest);
router.post('/:id/cancel', validate(requestIdParamSchema, 'params'), cancelRequest);
router.post('/:id/complete', validate(requestIdParamSchema, 'params'), completeRequest);

export default router;
