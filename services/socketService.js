const jwt = require('jsonwebtoken');
const Game = require('../models/Game');
const { isValidMove, applyMove, getGameResult } = require('./gameLogic');

const rooms = new Map(); // roomCode -> { player1SocketId, player2SocketId, gameId }

const setupSocketHandlers = (io) => {
  // JWT auth middleware for sockets
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.id;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`🔌 Socket connected: ${socket.id} (user: ${socket.userId})`);

    // Join a game room (online multiplayer)
    socket.on('join_room', async ({ room_code }) => {
      try {
        const game = await Game.findOne({ room_code, status: 'ongoing' });
        if (!game) {
          socket.emit('error', { message: 'Room not found or game ended.' });
          return;
        }

        socket.join(room_code);

        if (!rooms.has(room_code)) {
          rooms.set(room_code, { player1: socket.id, player2: null, gameId: game._id });
          socket.emit('joined_room', { role: 'player1', symbol: 'X', game });
        } else {
          const room = rooms.get(room_code);
          if (!room.player2) {
            room.player2 = socket.id;
            socket.emit('joined_room', { role: 'player2', symbol: 'O', game });
            io.to(room_code).emit('game_ready', { game });
          } else {
            socket.emit('error', { message: 'Room is full.' });
          }
        }
      } catch (err) {
        socket.emit('error', { message: 'Failed to join room.' });
      }
    });

    // Handle a move in online multiplayer
    socket.on('make_move', async ({ room_code, position }) => {
      try {
        const game = await Game.findOne({ room_code });
        if (!game || game.status !== 'ongoing') {
          socket.emit('error', { message: 'Invalid game state.' });
          return;
        }

        if (!isValidMove(game.board_state, position)) {
          socket.emit('error', { message: 'Invalid move.' });
          return;
        }

        const symbol = game.current_turn;
        const newBoard = applyMove(game.board_state, position, symbol);
        game.board_state = newBoard;
        game.moves_history.push({ player: symbol, position });

        const result = getGameResult(newBoard);
        game.status = result.status;
        game.winner = result.winner;
        game.winning_line = result.winning_line;
        game.current_turn = symbol === 'X' ? 'O' : 'X';

        await game.save();

        io.to(room_code).emit('move_made', { game, result, position, symbol });

        if (result.status !== 'ongoing') {
          io.to(room_code).emit('game_over', { result, game });
          rooms.delete(room_code);
        }
      } catch (err) {
        socket.emit('error', { message: 'Move failed.' });
      }
    });

    socket.on('disconnect', () => {
      // Clean up rooms
      for (const [code, room] of rooms.entries()) {
        if (room.player1 === socket.id || room.player2 === socket.id) {
          io.to(code).emit('player_disconnected');
          rooms.delete(code);
        }
      }
      console.log(`🔌 Socket disconnected: ${socket.id}`);
    });
  });
};

module.exports = { setupSocketHandlers };
