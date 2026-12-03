'use strict';

/**
 * Игровой движок 2048 — чистая логика, без DOM.
 * Доска представлена массивом 4x4 (grid[row][col]).
 */
const Game2048 = (function () {
  const SIZE = 4;

  function emptyGrid() {
    return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
  }

  function randomTile() {
    return Math.random() < 0.9 ? 2 : 4;
  }

  /** Все свободные ячейки в виде [{r, c}] */
  function emptyCells(grid) {
    const cells = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (grid[r][c] === 0) cells.push({ r, c });
      }
    }
    return cells;
  }

  function addRandomTile(grid) {
    const cells = emptyCells(grid);
    if (cells.length === 0) return;
    const cell = cells[Math.floor(Math.random() * cells.length)];
    grid[cell.r][cell.c] = randomTile();
  }

  /**
   * Сдвигает линию. Линия — массив из SIZE чисел (читается вдоль направления).
   */
  function slideLine(line) {
    const nonZero = line.filter(v => v !== 0);
    const result = [];
    let gained = 0;
    for (let i = 0; i < nonZero.length; i++) {
      if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
        result.push(nonZero[i] * 2);
        gained += nonZero[i] * 2;
        i++; // пропускаем объединённую плитку
      } else {
        result.push(nonZero[i]);
      }
    }
    while (result.length < SIZE) result.push(0);
    const moved = result.some((v, i) => v !== line[i]);
    return { line: result, gained, moved };
  }

  /**
   * Для каждого направления возвращает массив линий (вдоль движения)
   * и функцию, которая записывает сжатую линию обратно в клетки сетки.
   */
  const dirs = {
    left:  {
      read: grid => grid.map(row => [...row]),                    // строки слева направо
      write: (grid, i, line) => { for (let j = 0; j < SIZE; j++) grid[i][j] = line[j]; },
    },
    right: {
      read: grid => grid.map(row => [...row].reverse()),          // строки справа налево
      write: (grid, i, line) => { for (let j = 0; j < SIZE; j++) grid[i][SIZE - 1 - j] = line[j]; },
    },
    up:    {
      read: grid => grid[0].map((_, c) => grid.map(row => row[c])),      // колонки сверху вниз
      write: (grid, i, line) => { for (let j = 0; j < SIZE; j++) grid[j][i] = line[j]; },
    },
    down:  {
      read: grid => grid[0].map((_, c) => grid.map(row => row[c]).reverse()), // колонки снизу вверх
      write: (grid, i, line) => { for (let j = 0; j < SIZE; j++) grid[SIZE - 1 - j][i] = line[j]; },
    },
  };

  function canMove(grid) {
    return emptyCells(grid).length > 0 || __hasAdjacentMatch(grid);
  }

  function __hasAdjacentMatch(grid) {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const v = grid[r][c];
        if (v === 0) continue;
        if (c + 1 < SIZE && grid[r][c + 1] === v) return true;
        if (r + 1 < SIZE && grid[r + 1][c] === v) return true;
      }
    }
    return false;
  }

  function copyGrid(grid) {
    return grid.map(row => [...row]);
  }

  /** Создаёт новую игру. */
  function create() {
    const grid = emptyGrid();
    addRandomTile(grid);
    addRandomTile(grid);
    return { grid, score: 0 };
  }

  /**
   * Выполняет ход. Возвращает новое состояние или null, если ход не изменил доску.
   */
  function move(state, dir) {
    const d = dirs[dir];
    const lines = d.read(state.grid);
    const newGrid = emptyGrid();
    let gained = 0;
    let anyMoved = false;

    for (let i = 0; i < SIZE; i++) {
      const slide = slideLine(lines[i]);
      d.write(newGrid, i, slide.line);
      gained += slide.gained;
      if (slide.moved) anyMoved = true;
    }

    if (!anyMoved) return null;

    const newState = { grid: newGrid, score: state.score + gained };
    addRandomTile(newState.grid);
    newState.gameOver = !canMove(newState.grid);
    return newState;
  }

  /**
   * Есть ли плитка со значением 2048 (для проверки победы).
   */
  function reached2048(grid) {
    for (const row of grid) {
      for (const v of row) {
        if (v >= 2048) return true;
      }
    }
    return false;
  }

  return { SIZE, create, move, reached2048, copyGrid, emptyCells };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Game2048;
}