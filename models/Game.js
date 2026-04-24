const mongoose = require('mongoose');

const moveSchema = new mongoose.Schema(
  {
    player: { type: String, enum: ['X', 'O'], required: true },
    position: { type: Number, min: 0, max: 8, required: true }, // 0-8 flat index
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const gameSchema = new mongoose.Schema(
  {
    player1_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    player2_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null, // null = AI opponent
    },
    mode: {
      type: String,
      enum: ['local', 'ai', 'online'],
      required: true,
    },
    // Flat array of 9: null | 'X' | 'O'
    board_state: {
      type: [mongoose.Schema.Types.Mixed],
      default: () => Array(9).fill(null),
      validate: {
        validator: (v) => v.length === 9,
        message: 'Board must have exactly 9 cells',
      },
    },
    current_turn: {
      type: String,
      enum: ['X', 'O'],
      default: 'X',
    },
    status: {
      type: String,
      enum: ['ongoing', 'win', 'draw'],
      default: 'ongoing',
    },
    winner: {
      type: String,
      enum: ['X', 'O', null],
      default: null,
    },
    winner_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    winning_line: {
      type: [Number],
      default: null,
    },
    moves_history: [moveSchema],
    // For online multiplayer room codes
    room_code: {
      type: String,
      default: null,
      sparse: true,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// Index for fast room code lookups
gameSchema.index({ room_code: 1 }, { sparse: true });
gameSchema.index({ player1_id: 1, status: 1 });

module.exports = mongoose.model('Game', gameSchema);
