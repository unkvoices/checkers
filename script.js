'use strict';

// ── Constants ──────────────────────────────────────────────────────────────
const EMPTY       = 0;
const LIGHT       = 1;  // moves toward row 0
const DARK        = 2;  // moves toward row 7
const LIGHT_KING  = 3;
const DARK_KING   = 4;

// ── State ──────────────────────────────────────────────────────────────────
let board        = [];
let currentTurn  = LIGHT;
let selectedCell = null;   // { row, col }
let validMoves   = [];     // [{ row, col, captures: [{row,col}] }]
let gameOver     = false;

// ── DOM refs ───────────────────────────────────────────────────────────────
const boardEl      = document.getElementById('board');
const statusEl     = document.getElementById('status-message');
const countLightEl = document.getElementById('count-light');
const countDarkEl  = document.getElementById('count-dark');
const turnLightEl  = document.getElementById('turn-light');
const turnDarkEl   = document.getElementById('turn-dark');
const resetBtn     = document.getElementById('reset-btn');

// ── Initialisation ─────────────────────────────────────────────────────────
function inicializarTabuleiro() {
  board = Array.from({ length: 8 }, () => Array(8).fill(EMPTY));

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) board[r][c] = DARK;
    }
  }
  for (let r = 5; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) board[r][c] = LIGHT;
    }
  }

  currentTurn  = LIGHT;
  selectedCell = null;
  validMoves   = [];
  gameOver     = false;
}

// ── Rendering ──────────────────────────────────────────────────────────────
function renderizarTabuleiro() {
  boardEl.innerHTML = '';

  const validSet = new Set(validMoves.map(m => `${m.row},${m.col}`));

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = document.createElement('div');
      sq.classList.add('square', (r + c) % 2 === 0 ? 'light' : 'dark');
      sq.dataset.row = r;
      sq.dataset.col = c;

      const key = `${r},${c}`;
      if (validSet.has(key)) {
        sq.classList.add('valid-move');
        sq.addEventListener('click', onSquareClick);
      }

      const cell = board[r][c];
      if (cell !== EMPTY) {
        const piece = document.createElement('div');
        piece.classList.add('piece');
        piece.classList.add(cell === LIGHT || cell === LIGHT_KING ? 'light-piece' : 'dark-piece');
        if (cell === LIGHT_KING || cell === DARK_KING) piece.classList.add('king');

        const isCurrentPlayer =
          (currentTurn === LIGHT  && (cell === LIGHT  || cell === LIGHT_KING)) ||
          (currentTurn === DARK   && (cell === DARK   || cell === DARK_KING));

        if (isCurrentPlayer && !gameOver) piece.classList.add('hoverable');

        if (selectedCell && selectedCell.row === r && selectedCell.col === c) {
          piece.classList.add('selected');
        }

        piece.addEventListener('click', onPieceClick);
        sq.appendChild(piece);
      }

      boardEl.appendChild(sq);
    }
  }

  atualizarPlacar();
  atualizarStatus();
}

function atualizarPlacar() {
  let light = 0, dark = 0;
  for (const row of board)
    for (const cell of row) {
      if (cell === LIGHT || cell === LIGHT_KING) light++;
      if (cell === DARK  || cell === DARK_KING)  dark++;
    }

  countLightEl.textContent = light;
  countDarkEl.textContent  = dark;

  turnLightEl.classList.toggle('active', currentTurn === LIGHT && !gameOver);
  turnDarkEl.classList.toggle('active',  currentTurn === DARK  && !gameOver);
}

function atualizarStatus() {
  if (gameOver) {
    statusEl.classList.add('game-over');
    return;
  }
  statusEl.classList.remove('game-over');
  statusEl.textContent = currentTurn === LIGHT ? 'Vez das Claras' : 'Vez das Escuras';
}

// ── Move Validation ────────────────────────────────────────────────────────
function isOwn(cell) {
  if (currentTurn === LIGHT) return cell === LIGHT  || cell === LIGHT_KING;
  if (currentTurn === DARK)  return cell === DARK   || cell === DARK_KING;
  return false;
}

function isOpponent(cell) {
  if (currentTurn === LIGHT) return cell === DARK  || cell === DARK_KING;
  if (currentTurn === DARK)  return cell === LIGHT || cell === LIGHT_KING;
  return false;
}

function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

/**
 * Returns all valid moves for the piece at (row, col).
 * Each move: { row, col, captures: [{row,col},...] }
 * Captures chains are explored recursively.
 */
function validarMovimentos(row, col, visited = null) {
  const cell = board[row][col];
  if (!isOwn(cell)) return [];

  const isKing = cell === LIGHT_KING || cell === DARK_KING;
  const dirs   = isKing
    ? [[-1,-1],[-1,1],[1,-1],[1,1]]
    : (currentTurn === LIGHT ? [[-1,-1],[-1,1]] : [[1,-1],[1,1]]);

  const moves    = [];
  const captures = [];

  for (const [dr, dc] of dirs) {
    const nr = row + dr;
    const nc = col + dc;
    if (!inBounds(nr, nc)) continue;

    if (board[nr][nc] === EMPTY) {
      // Simple move — only valid if no captures are possible (checked later)
      moves.push({ row: nr, col: nc, captures: [] });
    } else if (isOpponent(board[nr][nc])) {
      const jr = nr + dr;
      const jc = nc + dc;
      const captureKey = `${nr},${nc}`;
      if (inBounds(jr, jc) && board[jr][jc] === EMPTY) {
        // A jump is possible; explore chains
        const capturedSoFar = visited ? new Set(visited) : new Set();
        if (!capturedSoFar.has(captureKey)) {
          capturedSoFar.add(captureKey);

          // Temporarily perform the jump to explore chains
          const originalSrc  = board[row][col];
          const originalDst  = board[nr][nc];
          board[row][col] = EMPTY;
          board[nr][nc]   = EMPTY;
          board[jr][jc]   = originalSrc;

          const continuations = validarMovimentos(jr, jc, capturedSoFar);

          // Undo
          board[row][col] = originalSrc;
          board[nr][nc]   = originalDst;
          board[jr][jc]   = EMPTY;

          if (continuations.length > 0) {
            for (const cont of continuations) {
              captures.push({
                row: cont.row,
                col: cont.col,
                captures: [{ row: nr, col: nc }, ...cont.captures],
              });
            }
          } else {
            captures.push({ row: jr, col: jc, captures: [{ row: nr, col: nc }] });
          }
        }
      }
    }
  }

  // Mandatory capture rule: if captures exist, discard simple moves
  return captures.length > 0 ? captures : (visited ? [] : moves);
}

/**
 * Gather ALL valid moves for the current player across the whole board.
 * Enforces mandatory capture: if any piece can capture, only captures are returned.
 */
function todosMovimentosValidos() {
  let allMoves    = [];
  let allCaptures = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (!isOwn(board[r][c])) continue;
      const moves = validarMovimentos(r, c);
      for (const m of moves) {
        if (m.captures.length > 0) allCaptures.push({ from: { row: r, col: c }, ...m });
        else                        allMoves.push({ from: { row: r, col: c }, ...m });
      }
    }
  }
  return allCaptures.length > 0 ? allCaptures : allMoves;
}

// ── Move Execution ─────────────────────────────────────────────────────────
function moverPeca(fromRow, fromCol, move) {
  const cell = board[fromRow][fromCol];

  // Remove captured pieces with animation
  for (const cap of move.captures) {
    const capEl = getPieceEl(cap.row, cap.col);
    if (capEl) {
      capEl.classList.remove('hoverable', 'selected');
      capEl.classList.add('capturing');
    }
    board[cap.row][cap.col] = EMPTY;
  }

  board[fromRow][fromCol] = EMPTY;
  board[move.row][move.col] = cell;

  // Promotion check
  let promoted = false;
  if (cell === LIGHT && move.row === 0) {
    board[move.row][move.col] = LIGHT_KING;
    promoted = true;
  } else if (cell === DARK && move.row === 7) {
    board[move.row][move.col] = DARK_KING;
    promoted = true;
  }

  selectedCell = null;
  validMoves   = [];

  // Re-render after brief delay to let capture animation play
  setTimeout(() => {
    currentTurn = currentTurn === LIGHT ? DARK : LIGHT;
    verificarFimDeJogo();
    renderizarTabuleiro();

    if (promoted) {
      const el = getPieceEl(move.row, move.col);
      if (el) el.classList.add('promoted');
    }
  }, move.captures.length > 0 ? 220 : 0);
}

// ── End Game ───────────────────────────────────────────────────────────────
function verificarFimDeJogo() {
  const moves = todosMovimentosValidos();
  if (moves.length === 0) {
    gameOver = true;
    const winner = currentTurn === LIGHT ? 'Escuras Vencem!' : 'Claras Vencem!';
    statusEl.textContent = winner;
  }
}

// ── Event Handlers ─────────────────────────────────────────────────────────
function onPieceClick(e) {
  e.stopPropagation();
  if (gameOver) return;

  const sq  = e.currentTarget.parentElement;
  const row = +sq.dataset.row;
  const col = +sq.dataset.col;

  if (!isOwn(board[row][col])) return;

  // Clicking a valid-move destination that also has an own piece? Handled below.
  // If clicking the already-selected piece, deselect
  if (selectedCell && selectedCell.row === row && selectedCell.col === col) {
    selectedCell = null;
    validMoves   = [];
    renderizarTabuleiro();
    return;
  }

  // Select piece
  selectedCell = { row, col };

  // Filter moves for THIS piece from the full mandatory set
  const allMandatory = todosMovimentosValidos();
  const mandatory    = allMandatory.filter(m => m.from.row === row && m.from.col === col);

  // If mandatory captures exist elsewhere, this piece can't move
  const captureExistsElsewhere = allMandatory.some(
    m => m.captures.length > 0 && (m.from.row !== row || m.from.col !== col)
  );
  const thisPieceHasCapture = mandatory.some(m => m.captures.length > 0);

  if (captureExistsElsewhere && !thisPieceHasCapture) {
    selectedCell = null;
    validMoves   = [];
    // Flash to indicate forced capture elsewhere
    renderizarTabuleiro();
    return;
  }

  validMoves = mandatory.map(m => ({ row: m.row, col: m.col, captures: m.captures }));
  renderizarTabuleiro();
}

function onSquareClick(e) {
  if (gameOver || !selectedCell) return;

  const sq  = e.currentTarget;
  const row = +sq.dataset.row;
  const col = +sq.dataset.col;

  const move = validMoves.find(m => m.row === row && m.col === col);
  if (!move) return;

  moverPeca(selectedCell.row, selectedCell.col, move);
}

resetBtn.addEventListener('click', () => {
  inicializarTabuleiro();
  renderizarTabuleiro();
});

// ── Helpers ────────────────────────────────────────────────────────────────
function getPieceEl(row, col) {
  const sq = boardEl.querySelector(`[data-row="${row}"][data-col="${col}"]`);
  return sq ? sq.querySelector('.piece') : null;
}

// ── Boot ───────────────────────────────────────────────────────────────────
inicializarTabuleiro();
renderizarTabuleiro();
