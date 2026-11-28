import express from 'express';
import {
  getOffers,
  getMyOffers,
  getOfferById,
  createOffer,
  updateOffer,
  deleteOffer,
} from '../controllers/offers.js';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import {
  createOfferSchema,
  updateOfferSchema,
  offerIdParamSchema,
} from '../validators/offers.js';

const router = express.Router();

router.use(authenticate);

router.get('/', getOffers);
router.get('/my', getMyOffers);
router.get('/:id', validate(offerIdParamSchema, 'params'), getOfferById);
router.post('/', validate(createOfferSchema, 'body'), createOffer);
router.patch('/:id', validate(offerIdParamSchema, 'params'), validate(updateOfferSchema, 'body'), updateOffer);
router.delete('/:id', validate(offerIdParamSchema, 'params'), deleteOffer);

export default router;
