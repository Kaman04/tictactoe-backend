const express = require('express');
const { body } = require('express-validator');
const { createGame, getGame, makeMove, makeAiMove, getGameHistory } = require('../controllers/gameController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// All game routes require authentication
router.use(authenticate);

router.post(
  '/create',
  [
    body('mode')
      .isIn(['local', 'ai', 'online'])
      .withMessage('Mode must be local, ai, or online.'),
  ],
  createGame
);

router.get('/history', getGameHistory);

router.get('/:id', getGame);

router.post(
  '/move',
  [
    body('game_id').notEmpty().withMessage('game_id is required.'),
    body('position').isInt({ min: 0, max: 8 }).withMessage('Position must be 0-8.'),
  ],
  makeMove
);

router.post(
  '/ai-move',
  [body('game_id').notEmpty().withMessage('game_id is required.')],
  makeAiMove
);

module.exports = router;
