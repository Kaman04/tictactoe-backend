/**
 * Core Tic Tac Toe game logic service.
 * Handles win detection, draw detection, and AI move calculation
 * using Minimax with Alpha-Beta Pruning.
 */

const WIN_LINES = [
  [0, 1, 2], // top row
  [3, 4, 5], // middle row
  [6, 7, 8], // bottom row
  [0, 3, 6], // left col
  [1, 4, 7], // middle col
  [2, 5, 8], // right col
  [0, 4, 8], // diagonal
  [2, 4, 6], // anti-diagonal
];

/**
 * Check if a player has won.
 * @param {Array} board - 9-element array
 * @param {string} player - 'X' or 'O'
 * @returns {{ won: boolean, line: number[]|null }}
 */
const checkWinner = (board, player) => {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] === player && board[b] === player && board[c] === player) {
      return { won: true, line };
    }
  }
  return { won: false, line: null };
};

/**
 * Check if the board is full (draw).
 */
const isBoardFull = (board) => board.every((cell) => cell !== null);

/**
 * Get all empty cell indices.
 */
const getAvailableMoves = (board) =>
  board.reduce((acc, cell, i) => {
    if (cell === null) acc.push(i);
    return acc;
  }, []);

/**
 * Evaluate board state for minimax scoring.
 * +10 = AI wins, -10 = Human wins, 0 = draw/neutral
 */
const evaluate = (board, aiSymbol, humanSymbol) => {
  if (checkWinner(board, aiSymbol).won) return 10;
  if (checkWinner(board, humanSymbol).won) return -10;
  return 0;
};

/**
 * Minimax algorithm with Alpha-Beta Pruning.
 * @param {Array} board - current board state
 * @param {number} depth - search depth
 * @param {boolean} isMaximizing - true if AI's turn
 * @param {number} alpha - best for maximizer
 * @param {number} beta - best for minimizer
 * @param {string} aiSymbol
 * @param {string} humanSymbol
 * @returns {number} best score
 */
const minimax = (board, depth, isMaximizing, alpha, beta, aiSymbol, humanSymbol) => {
  const score = evaluate(board, aiSymbol, humanSymbol);

  // Terminal states
  if (score === 10) return score - depth; // AI wins (prefer faster wins)
  if (score === -10) return score + depth; // Human wins (prefer slower losses)
  if (isBoardFull(board)) return 0; // Draw

  const available = getAvailableMoves(board);

  if (isMaximizing) {
    let best = -Infinity;
    for (const move of available) {
      board[move] = aiSymbol;
      const val = minimax(board, depth + 1, false, alpha, beta, aiSymbol, humanSymbol);
      board[move] = null;
      best = Math.max(best, val);
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break; // Beta cutoff
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of available) {
      board[move] = humanSymbol;
      const val = minimax(board, depth + 1, true, alpha, beta, aiSymbol, humanSymbol);
      board[move] = null;
      best = Math.min(best, val);
      beta = Math.min(beta, best);
      if (beta <= alpha) break; // Alpha cutoff
    }
    return best;
  }
};

/**
 * Get the best move for the AI using Minimax + Alpha-Beta Pruning.
 * @param {Array} board - 9-element array
 * @param {string} aiSymbol - 'X' or 'O'
 * @returns {number} best move index (0-8)
 */
const getBestMove = (board, aiSymbol) => {
  const humanSymbol = aiSymbol === 'X' ? 'O' : 'X';
  const available = getAvailableMoves(board);

  if (available.length === 0) return -1;

  // Opening move optimization: center is the strongest first move
  if (available.length === 9) return 4;
  if (available.length === 8 && board[4] === null) return 4;

  let bestScore = -Infinity;
  let bestMove = available[0];

  for (const move of available) {
    board[move] = aiSymbol;
    const score = minimax(board, 0, false, -Infinity, Infinity, aiSymbol, humanSymbol);
    board[move] = null;

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
};

/**
 * Validate a move on the current board.
 */
const isValidMove = (board, position) => {
  return position >= 0 && position <= 8 && board[position] === null;
};

/**
 * Apply a move and return new board state.
 */
const applyMove = (board, position, symbol) => {
  const newBoard = [...board];
  newBoard[position] = symbol;
  return newBoard;
};

/**
 * Get full game result after applying a move.
 */
const getGameResult = (board) => {
  const xResult = checkWinner(board, 'X');
  if (xResult.won) return { status: 'win', winner: 'X', winning_line: xResult.line };

  const oResult = checkWinner(board, 'O');
  if (oResult.won) return { status: 'win', winner: 'O', winning_line: oResult.line };

  if (isBoardFull(board)) return { status: 'draw', winner: null, winning_line: null };

  return { status: 'ongoing', winner: null, winning_line: null };
};

module.exports = {
  WIN_LINES,
  checkWinner,
  isBoardFull,
  getAvailableMoves,
  getBestMove,
  isValidMove,
  applyMove,
  getGameResult,
};
