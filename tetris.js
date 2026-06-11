// Cyberpunk Tetris Game Module
class TetrisGame {
  constructor() {
    this.canvas = document.getElementById('tetris-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.nextCanvas = document.getElementById('tet-next-canvas');
    this.nextCtx = this.nextCanvas.getContext('2d');
    this.holdCanvas = document.getElementById('tet-hold-canvas');
    this.holdCtx = this.holdCanvas.getContext('2d');

    this.gridCols = 10;
    this.gridRows = 20;
    this.blockSize = 30; // 300x600

    this.colors = {
      'I': '#00f3ff', // Cyan
      'O': '#ffdf00', // Yellow
      'T': '#9d00ff', // Purple
      'S': '#39ff14', // Green
      'Z': '#ff3131', // Red
      'J': '#0044ff', // Dark Blue
      'L': '#ff7700'  // Orange
    };

    this.tetrominoes = {
      'I': [[0,0,0,0], [1,1,1,1], [0,0,0,0], [0,0,0,0]],
      'O': [[1,1], [1,1]],
      'T': [[0,1,0], [1,1,1], [0,0,0]],
      'S': [[0,1,1], [1,1,0], [0,0,0]],
      'Z': [[1,1,0], [0,1,1], [0,0,0]],
      'J': [[1,0,0], [1,1,1], [0,0,0]],
      'L': [[0,0,1], [1,1,1], [0,0,0]]
    };

    this.reset();
    this.particles = [];
  }

  reset() {
    // Game state variables
    this.grid = Array.from({ length: this.gridRows }, () => Array(this.gridCols).fill(0));
    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.gameOver = false;
    this.isPlaying = false;
    
    this.currentPiece = null;
    this.nextPiece = null;
    this.holdPiece = null;
    this.canHold = true;

    this.dropCounter = 0;
    this.dropInterval = 1000; // start with 1 second per drop
    this.lastTime = 0;
  }

  start() {
    this.reset();
    this.isPlaying = true;
    this.currentPiece = this.getRandomPiece();
    this.nextPiece = this.getRandomPiece();
    this.updateHUD();
    
    if (window.audio) {
      window.audio.logConsole('테트리스 메트릭스 시뮬레이션 작동.');
      window.audio.playWaveStart();
    }
  }

  getRandomPiece() {
    const types = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
    const type = types[Math.floor(Math.random() * types.length)];
    return {
      type: type,
      matrix: JSON.parse(JSON.stringify(this.tetrominoes[type])),
      x: Math.floor((this.gridCols - this.tetrominoes[type][0].length) / 2),
      y: -2
    };
  }

  update(time) {
    if (!this.isPlaying || this.gameOver) return;

    const dt = time - this.lastTime;
    this.lastTime = time;
    
    this.dropCounter += dt;
    if (this.dropCounter >= this.dropInterval) {
      this.drop();
    }

    this.updateParticles(dt / 1000);
    this.draw();
  }

  drop() {
    this.currentPiece.y++;
    if (this.checkCollision()) {
      this.currentPiece.y--;
      this.lockPiece();
    }
    this.dropCounter = 0;
  }

  hardDrop() {
    if (!this.isPlaying || this.gameOver) return;
    while (!this.checkCollision()) {
      this.currentPiece.y++;
    }
    this.currentPiece.y--;
    this.lockPiece();
    if (window.audio) window.audio.playPlasma();
  }

  move(dir) {
    if (!this.isPlaying || this.gameOver) return;
    this.currentPiece.x += dir;
    if (this.checkCollision()) {
      this.currentPiece.x -= dir;
    } else {
      if (window.audio) window.audio.playSynthBass(300, 0.03);
    }
  }

  rotate() {
    if (!this.isPlaying || this.gameOver) return;
    const matrix = this.currentPiece.matrix;
    const n = matrix.length;
    const rotated = Array.from({ length: n }, () => Array(n).fill(0));
    
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        rotated[c][n - 1 - r] = matrix[r][c];
      }
    }

    const prevMatrix = this.currentPiece.matrix;
    this.currentPiece.matrix = rotated;
    
    // Wall kick simple check
    if (this.checkCollision()) {
      // Try shifting left, right
      this.currentPiece.x--;
      if (this.checkCollision()) {
        this.currentPiece.x += 2;
        if (this.checkCollision()) {
          this.currentPiece.x--;
          this.currentPiece.matrix = prevMatrix; // revert
        }
      }
    } else {
      if (window.audio) window.audio.playLaser();
    }
  }

  hold() {
    if (!this.isPlaying || this.gameOver || !this.canHold) return;

    if (this.holdPiece) {
      const temp = this.holdPiece;
      this.holdPiece = this.currentPiece.type;
      
      this.currentPiece = {
        type: temp,
        matrix: JSON.parse(JSON.stringify(this.tetrominoes[temp])),
        x: Math.floor((this.gridCols - this.tetrominoes[temp][0].length) / 2),
        y: -2
      };
    } else {
      this.holdPiece = this.currentPiece.type;
      this.currentPiece = this.nextPiece;
      this.nextPiece = this.getRandomPiece();
    }

    this.canHold = false;
    if (window.audio) window.audio.playStasis();
    this.drawHoldNext();
  }

  checkCollision() {
    const matrix = this.currentPiece.matrix;
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c]) {
          const gridX = this.currentPiece.x + c;
          const gridY = this.currentPiece.y + r;
          
          if (gridX < 0 || gridX >= this.gridCols || gridY >= this.gridRows) {
            return true;
          }
          if (gridY >= 0 && this.grid[gridY][gridX]) {
            return true;
          }
        }
      }
    }
    return false;
  }

  lockPiece() {
    const matrix = this.currentPiece.matrix;
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c]) {
          const gridX = this.currentPiece.x + c;
          const gridY = this.currentPiece.y + r;
          
          if (gridY < 0) {
            this.triggerGameOver();
            return;
          }
          this.grid[gridY][gridX] = this.currentPiece.type;
        }
      }
    }

    this.checkLineClears();
    this.currentPiece = this.nextPiece;
    this.nextPiece = this.getRandomPiece();
    this.canHold = true;
    
    if (this.checkCollision()) {
      this.triggerGameOver();
    }
    
    this.drawHoldNext();
  }

  checkLineClears() {
    let linesCleared = 0;
    
    for (let r = this.gridRows - 1; r >= 0; r--) {
      if (this.grid[r].every(val => val !== 0)) {
        // Line clear animations (spawn particles)
        for (let c = 0; c < this.gridCols; c++) {
          const px = c * this.blockSize + this.blockSize/2;
          const py = r * this.blockSize + this.blockSize/2;
          const color = this.colors[this.grid[r][c]];
          this.spawnParticles(px, py, color);
        }

        this.grid.splice(r, 1);
        this.grid.unshift(Array(this.gridCols).fill(0));
        linesCleared++;
        r++; // check this row index again since items shifted down
      }
    }

    if (linesCleared > 0) {
      this.lines += linesCleared;
      const scoreTable = [0, 100, 300, 500, 800]; // 1,2,3,4 lines
      this.score += scoreTable[linesCleared] * this.level;
      
      // Level up every 10 lines
      this.level = Math.floor(this.lines / 10) + 1;
      this.dropInterval = Math.max(100, 1000 - (this.level - 1) * 90);
      
      if (window.audio) {
        window.audio.playExplosion();
        window.audio.logConsole(`테트리스 데이터 복구 성공: +${linesCleared} 라인 (점수: ${this.score})`);
      }
      this.updateHUD();
    }
  }

  triggerGameOver() {
    this.gameOver = true;
    this.isPlaying = false;
    document.getElementById('tet-status').innerText = 'SYSTEM OVERFLOW';
    document.getElementById('tet-status').className = 'neon-text-red';
    
    if (window.audio) {
      window.audio.playBaseDamage();
      window.audio.logConsole(`[오류] 메모리 오버플로우로 시뮬레이션 중단. 최종 점수: ${this.score}`, 'alert');
    }

    // Save High Score
    const saved = localStorage.getItem('high_tetris') || 0;
    if (this.score > saved) {
      localStorage.setItem('high_tetris', this.score);
      document.getElementById('score-tet-val').innerText = this.score;
      if (window.audio) window.audio.logConsole('새로운 하이스코어 갱신 완료!');
    }
  }

  updateHUD() {
    document.getElementById('tet-score').innerText = this.score;
    document.getElementById('tet-lines').innerText = this.lines;
    document.getElementById('tet-level').innerText = this.level;
    document.getElementById('tet-status').innerText = 'MATRIX DECRYPTION ACTIVE';
    document.getElementById('tet-status').className = 'neon-text-green';
  }

  spawnParticles(x, y, color) {
    for (let i = 0; i < 6; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 80 + 30;
      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: color,
        size: Math.random() * 3 + 1,
        life: Math.random() * 0.3 + 0.15,
        maxLife: 0.3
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
    ctx.fillStyle = '#020205';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Grid lines (subtle)
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let c = 1; c < this.gridCols; c++) {
      ctx.beginPath();
      ctx.moveTo(c * this.blockSize, 0);
      ctx.lineTo(c * this.blockSize, this.canvas.height);
      ctx.stroke();
    }
    for (let r = 1; r < this.gridRows; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * this.blockSize);
      ctx.lineTo(this.canvas.width, r * this.blockSize);
      ctx.stroke();
    }

    // Draw locked blocks in grid
    for (let r = 0; r < this.gridRows; r++) {
      for (let c = 0; c < this.gridCols; c++) {
        const type = this.grid[r][c];
        if (type) {
          this.drawBlock(ctx, c, r, this.colors[type]);
        }
      }
    }

    // Draw active falling piece
    if (this.currentPiece) {
      const matrix = this.currentPiece.matrix;
      const color = this.colors[this.currentPiece.type];
      
      // Draw ghost piece (projection at bottom)
      let ghostY = this.currentPiece.y;
      while (!this.checkGhostCollision(ghostY)) {
        ghostY++;
      }
      ghostY--;

      // Draw ghost with outline only
      if (ghostY > this.currentPiece.y) {
        for (let r = 0; r < matrix.length; r++) {
          for (let c = 0; c < matrix[r].length; c++) {
            if (matrix[r][c] && (ghostY + r) >= 0) {
              this.drawBlockGhost(ctx, this.currentPiece.x + c, ghostY + r, color);
            }
          }
        }
      }

      // Draw solid piece
      for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
          if (matrix[r][c] && (this.currentPiece.y + r) >= 0) {
            this.drawBlock(ctx, this.currentPiece.x + c, this.currentPiece.y + r, color);
          }
        }
      }
    }

    // Draw line particles
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      const ratio = p.life / p.maxLife;
      ctx.globalAlpha = Math.max(0, ratio);
      ctx.fillStyle = p.color;
      ctx.shadowBlur = 6;
      ctx.shadowColor = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  checkGhostCollision(ghostY) {
    const matrix = this.currentPiece.matrix;
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c]) {
          const gridX = this.currentPiece.x + c;
          const gridY = ghostY + r;
          
          if (gridX < 0 || gridX >= this.gridCols || gridY >= this.gridRows) {
            return true;
          }
          if (gridY >= 0 && this.grid[gridY][gridX]) {
            return true;
          }
        }
      }
    }
    return false;
  }

  drawBlock(ctx, x, y, color) {
    const px = x * this.blockSize;
    const py = y * this.blockSize;
    const size = this.blockSize;

    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowBlur = 8;
    ctx.shadowColor = color;
    
    // Draw rounded block
    ctx.beginPath();
    ctx.roundRect(px + 1.5, py + 1.5, size - 3, size - 3, 4);
    ctx.fill();

    // Highlights
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(px + 3, py + 3, size - 6, 3);
    
    ctx.restore();
  }

  drawBlockGhost(ctx, x, y, color) {
    const px = x * this.blockSize;
    const py = y * this.blockSize;
    const size = this.blockSize;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.35;
    ctx.shadowBlur = 4;
    ctx.shadowColor = color;
    
    ctx.beginPath();
    ctx.roundRect(px + 2, py + 2, size - 4, size - 4, 4);
    ctx.stroke();
    
    ctx.restore();
  }

  drawHoldNext() {
    this.drawMiniPreview(this.holdCtx, this.holdPiece);
    this.drawMiniPreview(this.nextCtx, this.nextPiece ? this.nextPiece.type : null);
  }

  drawMiniPreview(ctx, type) {
    ctx.fillStyle = '#05060b';
    ctx.fillRect(0, 0, 80, 80);

    if (!type) return;

    const matrix = this.tetrominoes[type];
    const color = this.colors[type];
    const n = matrix.length;
    
    // Find centers
    const previewBlock = 15;
    const offsetX = (80 - n * previewBlock) / 2;
    const offsetY = (80 - n * previewBlock) / 2;

    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowBlur = 6;
    ctx.shadowColor = color;

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (matrix[r][c]) {
          const px = offsetX + c * previewBlock;
          const py = offsetY + r * previewBlock;
          
          ctx.beginPath();
          ctx.roundRect(px + 1, py + 1, previewBlock - 2, previewBlock - 2, 2.5);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }
}

// Bind to window
window.TetrisGame = TetrisGame;
