// Neon Gomoku (Omok) Game Engine with Heuristic AI
class OmokGame {
  constructor() {
    this.canvas = document.getElementById('omok-canvas');
    this.ctx = this.canvas.getContext('2d');
    
    this.boardSize = 15; // 15x15 board
    this.board = Array.from({ length: this.boardSize }, () => Array(this.boardSize).fill(0));
    
    // UI Layout Math
    this.padding = 40;
    this.spacing = (this.canvas.width - this.padding * 2) / (this.boardSize - 1); // ~37.14px
    
    this.turn = 1; // 1 = Black (Player 1), 2 = White (Player 2 / AI)
    this.mode = 'ai'; // 'ai' or '2p'
    this.gameOver = false;
    this.winsVsAi = parseInt(localStorage.getItem('high_omok_wins') || 0);

    this.particles = [];
    this.hoverPoint = null;

    document.getElementById('omok-wins-val').innerText = this.winsVsAi;
    this.setupMouseListeners();
  }

  reset() {
    this.board = Array.from({ length: this.boardSize }, () => Array(this.boardSize).fill(0));
    this.turn = 1;
    this.gameOver = false;
    this.hoverPoint = null;
    this.particles = [];
    this.updateHUD();
    this.draw();
    if (window.audio) {
      window.audio.logConsole('오목 가상 대국판 리셋 완료.');
      window.audio.playWaveStart();
    }
  }

  setMode(mode) {
    this.mode = mode;
    this.reset();
  }

  setupMouseListeners() {
    this.canvas.addEventListener('mousemove', (e) => {
      if (this.gameOver) return;
      if (this.mode === 'ai' && this.turn === 2) return; // AI turn block

      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      // Snap mouse coordinates to nearest grid point
      const col = Math.round((mx - this.padding) / this.spacing);
      const row = Math.round((my - this.padding) / this.spacing);

      if (col >= 0 && col < this.boardSize && row >= 0 && row < this.boardSize) {
        // Only hover if cell is empty
        if (this.board[row][col] === 0) {
          this.hoverPoint = { x: col, y: row };
        } else {
          this.hoverPoint = null;
        }
      } else {
        this.hoverPoint = null;
      }
      this.draw();
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.hoverPoint = null;
      this.draw();
    });

    this.canvas.addEventListener('click', () => {
      if (this.gameOver || !this.hoverPoint) return;
      if (this.mode === 'ai' && this.turn === 2) return;

      const r = this.hoverPoint.y;
      const c = this.hoverPoint.x;

      this.placeStone(r, c);
    });
  }

  placeStone(r, c) {
    if (this.board[r][c] !== 0) return;

    this.board[r][c] = this.turn;
    this.spawnPlacementParticles(c * this.spacing + this.padding, r * this.spacing + this.padding, this.turn === 1 ? '#00f3ff' : '#ff007f');
    
    if (window.audio) window.audio.playStasis(); // placement metallic click sound

    if (this.checkWin(r, c, this.turn)) {
      this.triggerWin(this.turn);
      return;
    }

    // Pass turn
    this.turn = this.turn === 1 ? 2 : 1;
    this.hoverPoint = null;
    this.updateHUD();
    this.draw();

    // Trigger AI move if active
    if (this.mode === 'ai' && this.turn === 2 && !this.gameOver) {
      setTimeout(() => this.makeAiMove(), 400); // 400ms thinking delay
    }
  }

  triggerWin(winner) {
    this.gameOver = true;
    this.draw();

    let winnerText = '';
    if (winner === 1) {
      winnerText = 'PLAYER 1 (흑) 승리!';
      document.getElementById('omok-turn-val').innerText = '흑돌 승리!';
      document.getElementById('omok-turn-val').className = 'stat-value neon-text-blue';
      
      if (this.mode === 'ai') {
        this.winsVsAi++;
        localStorage.setItem('high_omok_wins', this.winsVsAi);
        document.getElementById('omok-wins-val').innerText = this.winsVsAi;
        document.getElementById('score-omo-val').innerText = this.winsVsAi;
      }
    } else {
      winnerText = this.mode === 'ai' ? '사이버 AI (백) 승리!' : 'PLAYER 2 (백) 승리!';
      document.getElementById('omok-turn-val').innerText = '백돌 승리!';
      document.getElementById('omok-turn-val').className = 'stat-value neon-text-pink';
    }

    if (window.audio) {
      window.audio.playUpgrade(); // celebration sound
      window.audio.logConsole(`[대국 종료] ${winnerText}`);
    }
  }

  updateHUD() {
    const turnVal = document.getElementById('omok-turn-val');
    if (this.turn === 1) {
      turnVal.innerText = 'PLAYER 1 (흑)';
      turnVal.className = 'stat-value neon-text-blue';
    } else {
      turnVal.innerText = this.mode === 'ai' ? 'AI THINKING...' : 'PLAYER 2 (백)';
      turnVal.className = 'stat-value neon-text-pink';
    }
  }

  checkWin(r, c, player) {
    const directions = [
      [0, 1],   // horizontal
      [1, 0],   // vertical
      [1, 1],   // diagonal down-right
      [1, -1]   // diagonal down-left
    ];

    for (const [dr, dc] of directions) {
      let count = 1;

      // Positive step
      let nr = r + dr;
      let nc = c + dc;
      while (nr >= 0 && nr < this.boardSize && nc >= 0 && nc < this.boardSize && this.board[nr][nc] === player) {
        count++;
        nr += dr;
        nc += dc;
      }

      // Negative step
      nr = r - dr;
      nc = c - dc;
      while (nr >= 0 && nr < this.boardSize && nc >= 0 && nc < this.boardSize && this.board[nr][nc] === player) {
        count++;
        nr -= dr;
        nc -= dc;
      }

      if (count >= 5) return true;
    }
    return false;
  }

  // AI Logic: Smart Heuristics Evaluation
  makeAiMove() {
    let bestScore = -1;
    let bestMoves = [];

    // Evaluate every cell
    for (let r = 0; r < this.boardSize; r++) {
      for (let c = 0; c < this.boardSize; c++) {
        if (this.board[r][c] !== 0) continue;

        // Score based on attack value (AI is player 2) and defense value (player 1)
        const attackScore = this.evaluatePoint(r, c, 2);
        const defenseScore = this.evaluatePoint(r, c, 1);

        // Combined score: AI values defense (blocking player) and attack
        // We value blocking slightly higher when player is about to win (open 3 or 4)
        const score = attackScore + defenseScore * 1.05;

        if (score > bestScore) {
          bestScore = score;
          bestMoves = [{ r, c }];
        } else if (score === bestScore) {
          bestMoves.push({ r, c });
        }
      }
    }

    if (bestMoves.length > 0) {
      const choose = bestMoves[Math.floor(Math.random() * bestMoves.length)];
      this.placeStone(choose.r, choose.c);
    }
  }

  // Rate a point for a specific player (offensive/defensive weight)
  evaluatePoint(r, c, player) {
    const directions = [[0, 1], [1, 0], [1, 1], [1, -1]];
    let totalScore = 0;

    for (const [dr, dc] of directions) {
      let count = 0;
      let openEnds = 0;

      // Positive direction check
      let step = 1;
      let blockedPos = false;
      while (step <= 4) {
        const nr = r + dr * step;
        const nc = c + dc * step;
        if (nr >= 0 && nr < this.boardSize && nc >= 0 && nc < this.boardSize) {
          if (this.board[nr][nc] === player) {
            count++;
          } else if (this.board[nr][nc] === 0) {
            openEnds++;
            break;
          } else {
            // blocked by opponent
            blockedPos = true;
            break;
          }
        } else {
          // board wall is a block
          blockedPos = true;
          break;
        }
        step++;
      }

      // Negative direction check
      step = 1;
      let blockedNeg = false;
      while (step <= 4) {
        const nr = r - dr * step;
        const nc = c - dc * step;
        if (nr >= 0 && nr < this.boardSize && nc >= 0 && nc < this.boardSize) {
          if (this.board[nr][nc] === player) {
            count++;
          } else if (this.board[nr][nc] === 0) {
            openEnds++;
            break;
          } else {
            blockedNeg = true;
            break;
          }
        } else {
          blockedNeg = true;
          break;
        }
        step++;
      }

      // Weights score allocation
      if (count >= 4) {
        totalScore += 50000; // Five in a row threat (win/loss block)
      } else if (count === 3) {
        if (openEnds === 2) {
          totalScore += 10000; // Open four threat
        } else if (openEnds === 1) {
          totalScore += 2500;  // Closed four threat
        }
      } else if (count === 2) {
        if (openEnds === 2) {
          totalScore += 1500;  // Open three threat
        } else if (openEnds === 1) {
          totalScore += 400;   // Closed three
        }
      } else if (count === 1) {
        if (openEnds === 2) {
          totalScore += 100;
        } else {
          totalScore += 15;
        }
      }
    }

    return totalScore;
  }

  spawnPlacementParticles(x, y, color) {
    for (let i = 0; i < 8; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 50 + 20;
      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: color,
        size: Math.random() * 2 + 1,
        life: Math.random() * 0.4 + 0.1,
        maxLife: 0.5
      });
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#05060b';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // 1. Draw glowing cyberpunk board grid
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.12)';
    ctx.lineWidth = 1;

    for (let i = 0; i < this.boardSize; i++) {
      // Horizontal
      ctx.beginPath();
      ctx.moveTo(this.padding, this.padding + i * this.spacing);
      ctx.lineTo(this.canvas.width - this.padding, this.padding + i * this.spacing);
      ctx.stroke();

      // Vertical
      ctx.beginPath();
      ctx.moveTo(this.padding + i * this.spacing, this.padding);
      ctx.lineTo(this.padding + i * this.spacing, this.canvas.height - this.padding);
      ctx.stroke();
    }

    // 2. Draw traditional Star Points (화점) - Glowing dots
    const starPoints = [3, 7, 11];
    ctx.fillStyle = 'rgba(0, 243, 255, 0.4)';
    ctx.shadowBlur = 4;
    ctx.shadowColor = '#00f3ff';
    for (const row of starPoints) {
      for (const col of starPoints) {
        ctx.beginPath();
        ctx.arc(this.padding + col * this.spacing, this.padding + row * this.spacing, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.shadowBlur = 0; // reset

    // 3. Draw hover guide stone (semi-transparent)
    if (this.hoverPoint) {
      const px = this.hoverPoint.x * this.spacing + this.padding;
      const py = this.hoverPoint.y * this.spacing + this.padding;
      
      ctx.save();
      ctx.globalAlpha = 0.45;
      if (this.turn === 1) {
        this.drawBlackStone(ctx, px, py);
      } else {
        this.drawWhiteStone(ctx, px, py);
      }
      ctx.restore();
    }

    // 4. Draw placed stones
    for (let r = 0; r < this.boardSize; r++) {
      for (let c = 0; c < this.boardSize; c++) {
        const val = this.board[r][c];
        if (val !== 0) {
          const px = c * this.spacing + this.padding;
          const py = r * this.spacing + this.padding;
          if (val === 1) {
            this.drawBlackStone(ctx, px, py);
          } else {
            this.drawWhiteStone(ctx, px, py);
          }
        }
      }
    }

    // 5. Draw particles
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.shadowBlur = 6;
      ctx.shadowColor = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawBlackStone(ctx, x, y) {
    ctx.save();
    // Cyberpunk Black Stone: Dark base with cyan neon core ring
    const radius = this.spacing * 0.43;
    
    // Core dark fill
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    
    // Neon Ring
    ctx.strokeStyle = '#00f3ff';
    ctx.lineWidth = 2;
    ctx.shadowBlur = 8;
    ctx.shadowColor = '#00f3ff';
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  drawWhiteStone(ctx, x, y) {
    ctx.save();
    // Cyberpunk White Stone: Glowing magenta sphere
    const radius = this.spacing * 0.43;

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ff007f';
    ctx.lineWidth = 2;
    ctx.shadowBlur = 8;
    ctx.shadowColor = '#ff007f';
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.8, 0, Math.PI * 2);
    ctx.stroke();

    // Center bright dot
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

// Bind to window
window.OmokGame = OmokGame;
