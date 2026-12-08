/* ============================================================
 * 数独小达人
 * ============================================================ */
(function (global) {
  'use strict';

  /* ---------------- 难度 / 棋盘尺寸配置 ---------------- */
  var CONFIG = {
    4: { blockRows: 2, blockCols: 2, remove: 6 },
    6: { blockRows: 2, blockCols: 3, remove: 20 },
    9: { blockRows: 3, blockCols: 3, remove: 42 }
  };

  var BADGES = ['🦄', '🦁', '🐼', '🐸', '🐙', '🦋', '🐢', '🐰',
    '🦊', '🐳', '🌈', '🍭', '🎈', '👑', '🚀', '🌺', '🍰', '⭐'];

  var WIN_EMOJIS = ['🎉', '🥳', '🌟', '👏', '💖', '🎈'];

  /* ---------------- 纯算法部分（可在 Node 中测试） ---------------- */

  function makeBoard(n) {
    var b = new Array(n);
    for (var i = 0; i < n; i++) b[i] = new Array(n).fill(0);
    return b;
  }

  function clone(board) {
    return board.map(function (row) { return row.slice(); });
  }

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function isValid(board, n, br, bc, row, col, num) {
    var r, c;
    for (var i = 0; i < n; i++) {
      if (board[row][i] === num) return false;
      if (board[i][col] === num) return false;
    }
    var r0 = Math.floor(row / br) * br;
    var c0 = Math.floor(col / bc) * bc;
    for (r = r0; r < r0 + br; r++) {
      for (c = c0; c < c0 + bc; c++) {
        if (board[r][c] === num) return false;
      }
    }
    return true;
  }

  // 回溯求解，成功返回 true 并原地填满
  function solve(board, n, br, bc) {
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (board[r][c] === 0) {
          var nums = shuffle(range(1, n));
          for (var k = 0; k < nums.length; k++) {
            var num = nums[k];
            if (isValid(board, n, br, bc, r, c, num)) {
              board[r][c] = num;
              if (solve(board, n, br, bc)) return true;
              board[r][c] = 0;
            }
          }
          return false;
        }
      }
    }
    return true;
  }

  // 计算解的数量，达到 limit 即停止（用于保证唯一解）
  function countSolutions(board, n, br, bc, limit) {
    var count = 0;
    function walk(b) {
      if (count >= limit) return;
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (b[r][c] === 0) {
            for (var num = 1; num <= n; num++) {
              if (isValid(b, n, br, bc, r, c, num)) {
                b[r][c] = num;
                walk(b);
                b[r][c] = 0;
                if (count >= limit) return;
              }
            }
            return;
          }
        }
      }
      count++;
    }
    walk(clone(board));
    return count;
  }

  function range(a, b) {
    var arr = [];
    for (var i = a; i <= b; i++) arr.push(i);
    return arr;
  }

  // 生成一个唯一解的题目
  function generatePuzzle(n) {
    var cfg = CONFIG[n];
    var br = cfg.blockRows, bc = cfg.blockCols;

    var solution = makeBoard(n);
    solve(solution, n, br, bc);

    var puzzle = clone(solution);
    var cells = [];
    for (var r = 0; r < n; r++)
      for (var c = 0; c < n; c++)
        cells.push([r, c]);
    shuffle(cells);

    var target = cfg.remove;
    var removed = 0;
    for (var i = 0; i < cells.length && removed < target; i++) {
      var rr = cells[i][0], cc = cells[i][1];
      var backup = puzzle[rr][cc];
      puzzle[rr][cc] = 0;
      if (countSolutions(puzzle, n, br, bc, 2) === 1) {
        removed++;
      } else {
        puzzle[rr][cc] = backup;
      }
    }
    return { puzzle: puzzle, solution: solution, n: n, br: br, bc: bc };
  }

  /* ---------------- 导出 / 浏览器初始化 ---------------- */
  var Sudoku = {
    makeBoard: makeBoard,
    solve: solve,
    countSolutions: countSolutions,
    generatePuzzle: generatePuzzle,
    isValid: isValid
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Sudoku;
  } else {
    global.Sudoku = Sudoku;
  }

  if (typeof document !== 'undefined') init();

  /* ---------------- 游戏界面逻辑 ---------------- */

  function init() {
    var boardEl = document.getElementById('board');
    var padEl = document.getElementById('pad');
    var starEl = document.getElementById('starCount');
    var wallEl = document.getElementById('badgeWall');
    var overlay = document.getElementById('winOverlay');
    var winEmoji = document.getElementById('winEmoji');

    var state = {
      n: 4,
      puzzle: null,
      solution: null,
      board: null,
      selected: null
    };

    var stars = 0;
    var wins = 0;

    renderStars();
    renderBadges();

    function renderStars() { starEl.textContent = stars; }

    function renderBadges() {
      wallEl.innerHTML = '';
      BADGES.forEach(function (emoji, i) {
        var el = document.createElement('div');
        el.className = 'badge' + (i < wins ? '' : ' locked');
        el.textContent = i < wins ? emoji : '🔒';
        wallEl.appendChild(el);
      });
    }

    function startGame(n) {
      state.n = n;
      var g = generatePuzzle(n);
      state.puzzle = g.puzzle;
      state.solution = g.solution;
      state.board = clone(g.puzzle);
      state.selected = null;
      state.hinted = null;

      var board = state.board, puzzle = state.puzzle;
      boardEl.className = 'board size-' + n;
      boardEl.style.gridTemplateColumns = 'repeat(' + n + ', 1fr)';
      boardEl.innerHTML = '';

      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          var cell = document.createElement('div');
          cell.className = 'cell';
          cell.dataset.r = r;
          cell.dataset.c = c;
          if (puzzle[r][c] !== 0) {
            cell.classList.add('given');
            cell.textContent = puzzle[r][c];
          }
          var cfg = CONFIG[n];
          if ((c + 1) % cfg.blockCols === 0 && c !== n - 1) cell.classList.add('b-right');
          if ((r + 1) % cfg.blockRows === 0 && r !== n - 1) cell.classList.add('b-bottom');
          cell.addEventListener('click', onCellClick);
          boardEl.appendChild(cell);
        }
      }

      buildPad();
      renderBoard();
    }

    function buildPad() {
      var n = state.n;
      padEl.className = 'pad num-' + n;
      padEl.innerHTML = '';
      for (var i = 1; i <= n; i++) {
        (function (num) {
          var btn = document.createElement('button');
          btn.textContent = num;
          btn.addEventListener('click', function () { placeNumber(num); });
          padEl.appendChild(btn);
        })(i);
      }
    }

    function onCellClick(e) {
      var r = parseInt(e.currentTarget.dataset.r, 10);
      var c = parseInt(e.currentTarget.dataset.c, 10);
      select(r, c);
    }

    function select(r, c) {
      state.selected = { r: r, c: c };
      renderBoard();
    }

    function cellEl(r, c) {
      return boardEl.querySelector('.cell[data-r="' + r + '"][data-c="' + c + '"]');
    }

    function renderBoard() {
      var n = state.n;
      var board = state.board, puzzle = state.puzzle;
      var sel = state.selected;
      var selNum = sel ? board[sel.r][sel.c] : 0;

      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          var el = cellEl(r, c);
          if (!el) continue;
          el.className = 'cell';

          var isGiven = puzzle[r][c] !== 0;
          var val = board[r][c];

          // 边框
          var cfg = CONFIG[n];
          if ((c + 1) % cfg.blockCols === 0 && c !== n - 1) el.classList.add('b-right');
          if ((r + 1) % cfg.blockRows === 0 && r !== n - 1) el.classList.add('b-bottom');

          // 选中 / 同行同列同宫高亮
          if (sel) {
            var sameRow = r === sel.r, sameCol = c === sel.c;
            var sameBlock =
              Math.floor(r / cfg.blockRows) === Math.floor(sel.r / cfg.blockRows) &&
              Math.floor(c / cfg.blockCols) === Math.floor(sel.c / cfg.blockCols);
            if (sameRow && sameCol) el.classList.add('selected');
            else if (sameRow || sameCol || sameBlock) el.classList.add('related');
            if (selNum && val === selNum) el.classList.add('same-num');
          }

          // 数字样式
          if (val !== 0) {
            el.textContent = val;
            if (isGiven) el.classList.add('given');
            else {
              // 错误检测：与解答不一致
              if (val !== state.solution[r][c]) el.classList.add('wrong');
              else if (state.hinted && state.hinted[r] && state.hinted[r][c]) el.classList.add('hinted');
              else el.classList.add('user');
            }
          } else {
            el.textContent = '';
          }
        }
      }
    }

    function placeNumber(num) {
      var sel = state.selected;
      if (!sel) return;
      var r = sel.r, c = sel.c;
      if (state.puzzle[r][c] !== 0) return; // 固定格不可改
      state.board[r][c] = num;
      renderBoard();
      var el = cellEl(r, c);
      if (el) {
        el.classList.add('pop');
        if (num !== state.solution[r][c]) el.classList.add('shake');
      }
      checkWin();
    }

    function erase() {
      var sel = state.selected;
      if (!sel) return;
      var r = sel.r, c = sel.c;
      if (state.puzzle[r][c] !== 0) return;
      if (state.board[r][c] === 0) return;
      state.board[r][c] = 0;
      if (state.hinted && state.hinted[r]) state.hinted[r][c] = false;
      renderBoard();
    }

    function hint() {
      var n = state.n;
      var r, c, sel = state.selected;

      // 若选中格可填（空或填错），提示该格
      if (sel && state.puzzle[sel.r][sel.c] === 0) {
        r = sel.r; c = sel.c;
        if (state.board[r][c] === state.solution[r][c]) {
          // 已正确，另选一个空格
          var empty = findEmpty();
          if (!empty) return;
          r = empty.r; c = empty.c;
        }
      } else {
        var e2 = findEmpty();
        if (!e2) return;
        r = e2.r; c = e2.c;
      }

      if (!state.hinted) state.hinted = makeBoard(n);
      state.hinted[r][c] = true;
      state.board[r][c] = state.solution[r][c];
      state.selected = { r: r, c: c };
      renderBoard();
      var el = cellEl(r, c);
      if (el) el.classList.add('pop');
      checkWin();
    }

    function findEmpty() {
      var n = state.n;
      var list = [];
      for (var r = 0; r < n; r++)
        for (var c = 0; c < n; c++)
          if (state.puzzle[r][c] === 0 && state.board[r][c] === 0) list.push({ r: r, c: c });
      if (list.length === 0) return null;
      return list[Math.floor(Math.random() * list.length)];
    }

    function checkWin() {
      var n = state.n;
      for (var r = 0; r < n; r++)
        for (var c = 0; c < n; c++)
          if (state.board[r][c] !== state.solution[r][c]) return;
      onWin();
    }

    function onWin() {
      stars++;
      wins++;
      renderStars();
      renderBadges();

      var wallBadges = wallEl.querySelectorAll('.badge');
      if (wallBadges[wins - 1]) wallBadges[wins - 1].classList.add('earn');

      winEmoji.textContent = WIN_EMOJIS[Math.floor(Math.random() * WIN_EMOJIS.length)];
      overlay.classList.remove('hidden');
      launchConfetti();
    }

    /* ---------------- 纸屑 ---------------- */
    function launchConfetti() {
      var canvas = document.getElementById('confetti');
      var ctx = canvas.getContext('2d');
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;

      var colors = ['#ff8fb1', '#7fc8ff', '#ffe08a', '#8ff0b0', '#c9a6ff', '#ffb36b', '#ff5d73'];
      var pieces = [];
      for (var i = 0; i < 160; i++) {
        pieces.push({
          x: Math.random() * canvas.width,
          y: -20 - Math.random() * canvas.height * 0.5,
          w: 6 + Math.random() * 8,
          h: 8 + Math.random() * 10,
          color: colors[Math.floor(Math.random() * colors.length)],
          vy: 2 + Math.random() * 3.5,
          vx: -1.5 + Math.random() * 3,
          rot: Math.random() * Math.PI,
          vr: -0.1 + Math.random() * 0.2
        });
      }

      var frames = 0;
      function tick() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (var i = 0; i < pieces.length; i++) {
          var p = pieces[i];
          p.y += p.vy;
          p.x += p.vx + Math.sin((p.y * 0.02) + p.rot) * 0.6;
          p.rot += p.vr;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
        frames++;
        if (frames < 240) requestAnimationFrame(tick);
        else ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      tick();
    }

    /* ---------------- 事件绑定 ---------------- */
    document.querySelectorAll('.level').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.level').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        startGame(parseInt(btn.dataset.size, 10));
      });
    });

    document.getElementById('btnErase').addEventListener('click', erase);
    document.getElementById('btnHint').addEventListener('click', hint);
    document.getElementById('btnNew').addEventListener('click', function () {
      startGame(state.n);
    });
    document.getElementById('btnNext').addEventListener('click', function () {
      overlay.classList.add('hidden');
      startGame(state.n);
    });

    // 键盘数字输入（电脑上也能玩）
    document.addEventListener('keydown', function (e) {
      var n = state.n;
      if (e.key >= '1' && e.key <= String(n)) {
        placeNumber(parseInt(e.key, 10));
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        erase();
      }
    });

    // 开始！
    startGame(4);
  }
})(typeof window !== 'undefined' ? window : this);
