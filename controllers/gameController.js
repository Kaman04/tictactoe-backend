const { validationResult } = require('express-validator');
const Game = require('../models/Game');
const User = require('../models/User');
const { getBestMove, isValidMove, applyMove, getGameResult } = require('../services/gameLogic');

// POST /api/game/create
const createGame = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(422).json({ errors: errors.array() });
    }

    const { mode } = req.body; // 'local' | 'ai' | 'online'

    let roomCode = null;
    if (mode === 'online') {
      roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    }

    const game = await Game.create({
      player1_id: req.user._id,
      player2_id: null,
      mode,
      room_code: roomCode,
    });

    res.status(201).json({ message: 'Game created.', game });
  } catch (err) {
    next(err);
  }
};

// GET /api/game/:id
const getGame = async (req, res, next) => {
  try {
    const game = await Game.findById(req.params.id)
      .populate('player1_id', 'name email')
      .populate('player2_id', 'name email')
      .populate('winner_id', 'name email');

    if (!game) {
      return res.status(404).json({ error: 'Game not found.' });
    }

    res.json({ game });
  } catch (err) {
    next(err);
  }
};

// POST /api/game/move
const makeMove = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(422).json({ errors: errors.array() });
    }

    const { game_id, position } = req.body;

    const game = await Game.findById(game_id);
    if (!game) return res.status(404).json({ error: 'Game not found.' });
    if (game.status !== 'ongoing') return res.status(400).json({ error: 'Game is already over.' });

    if (!isValidMove(game.board_state, position)) {
      return res.status(400).json({ error: 'Invalid move. Cell is occupied or out of range.' });
    }

    // Apply human move
    const symbol = game.current_turn;
    const newBoard = applyMove(game.board_state, position, symbol);
    game.board_state = newBoard;
    game.moves_history.push({ player: symbol, position });

    // Check result after human move
    const result = getGameResult(newBoard);
    game.status = result.status;
    game.winner = result.winner;
    game.winning_line = result.winning_line;

    if (result.winner) {
      const winnerId = result.winner === 'X' ? game.player1_id : game.player2_id;
      game.winner_id = winnerId;
    }

    // Switch turn
    game.current_turn = symbol === 'X' ? 'O' : 'X';

    await game.save();

    // Update user stats if game over
    if (result.status !== 'ongoing') {
      await updateUserStats(game);
    }

    res.json({ game, result });
  } catch (err) {
    next(err);
  }
};

// POST /api/game/ai-move
const makeAiMove = async (req, res, next) => {
  try {
    const { game_id } = req.body;

    const game = await Game.findById(game_id);
    if (!game) return res.status(404).json({ error: 'Game not found.' });
    if (game.status !== 'ongoing') return res.status(400).json({ error: 'Game is already over.' });
    if (game.mode !== 'ai') return res.status(400).json({ error: 'Not an AI game.' });

    const aiSymbol = game.current_turn; // AI plays as current turn symbol
    const boardCopy = [...game.board_state];
    const bestPosition = getBestMove(boardCopy, aiSymbol);

    if (bestPosition === -1) {
      return res.status(400).json({ error: 'No moves available.' });
    }

    const newBoard = applyMove(game.board_state, bestPosition, aiSymbol);
    game.board_state = newBoard;
    game.moves_history.push({ player: aiSymbol, position: bestPosition });

    const result = getGameResult(newBoard);
    game.status = result.status;
    game.winner = result.winner;
    game.winning_line = result.winning_line;

    game.current_turn = aiSymbol === 'X' ? 'O' : 'X';

    await game.save();

    if (result.status !== 'ongoing') {
      await updateUserStats(game);
    }

    res.json({ game, result, ai_move: bestPosition });
  } catch (err) {
    next(err);
  }
};

// GET /api/game/history
const getGameHistory = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const games = await Game.find({
      $or: [{ player1_id: req.user._id }, { player2_id: req.user._id }],
    })
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(limit)
      .populate('player1_id', 'name')
      .populate('player2_id', 'name');

    const total = await Game.countDocuments({
      $or: [{ player1_id: req.user._id }, { player2_id: req.user._id }],
    });

    res.json({ games, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (err) {
    next(err);
  }
};

// Helper: update user stats after a game ends
const updateUserStats = async (game) => {
  const updates = [];

  const p1Update = { $inc: { 'stats.total_games': 1 } };
  const p2IsAI = !game.player2_id;

  if (game.status === 'draw') {
    p1Update.$inc['stats.draws'] = 1;
  } else if (game.winner === 'X') {
    p1Update.$inc['stats.wins'] = 1;
  } else {
    p1Update.$inc['stats.losses'] = 1;
  }

  updates.push(User.findByIdAndUpdate(game.player1_id, p1Update));

  if (!p2IsAI && game.player2_id) {
    const p2Update = { $inc: { 'stats.total_games': 1 } };
    if (game.status === 'draw') {
      p2Update.$inc['stats.draws'] = 1;
    } else if (game.winner === 'O') {
      p2Update.$inc['stats.wins'] = 1;
    } else {
      p2Update.$inc['stats.losses'] = 1;
    }
    updates.push(User.findByIdAndUpdate(game.player2_id, p2Update));
  }

  await Promise.all(updates);
};

module.exports = { createGame, getGame, makeMove, makeAiMove, getGameHistory };
