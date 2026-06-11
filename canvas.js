// Canvas Rendering Engine and Particle System - modular ESM removal
class Particle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 100 + 40;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.color = color;
    this.size = Math.random() * 4 + 1.5;
    this.life = Math.random() * 0.4 + 0.2;
    this.maxLife = this.life;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vy += 25 * dt; // slight gravity
    this.life -= dt;
  }

  draw(ctx) {
    const alpha = Math.max(0, this.life / this.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 6;
    ctx.shadowColor = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.cellWidth = 50;
    this.cellHeight = 50;
    
    this.gridCols = canvas.width / this.cellWidth;
    this.gridRows = canvas.height / this.cellHeight;
  }

  spawnExplosion(x, y, color, count = 15) {
    for (let i = 0; i < count; i++) {
      this.particles.push(new Particle(x, y, color));
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.update(dt);
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  draw(gameState, selectedTower, hoverTile, activeTowerType, mousePos) {
    const ctx = this.ctx;
    const time = Date.now() / 1000;

    ctx.fillStyle = '#05060b';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    this.drawGrid(time);
    this.drawPath(gameState.path, time);

    for (const tower of gameState.towers) {
      const isSelected = selectedTower && selectedTower.gridX === tower.gridX && selectedTower.gridY === tower.gridY;
      this.drawTower(tower, isSelected, time);
    }

    for (const enemy of gameState.enemies) {
      this.drawEnemy(enemy, time);
    }

    for (const bullet of gameState.projectiles) {
      this.drawProjectile(bullet);
    }

    this.drawLasers(gameState.lasers);
    this.drawPulses(gameState.pulses);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      p.draw(ctx);
    }
    ctx.restore();

    this.drawUIOverlays(hoverTile, selectedTower, activeTowerType, mousePos, gameState);
  }

  drawGrid(time) {
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.04)';
    ctx.lineWidth = 1;

    for (let c = 0; c <= this.gridCols; c++) {
      ctx.beginPath();
      ctx.moveTo(c * this.cellWidth, 0);
      ctx.lineTo(c * this.cellWidth, this.canvas.height);
      ctx.stroke();
    }

    for (let r = 0; r <= this.gridRows; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * this.cellHeight);
      ctx.lineTo(this.canvas.width, r * this.cellHeight);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(0, 243, 255, 0.15)';
    for (let c = 4; c < this.gridCols; c += 4) {
      for (let r = 3; r < this.gridRows; r += 3) {
        ctx.beginPath();
        ctx.arc(c * this.cellWidth, r * this.cellHeight, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  getPathLength(path) {
    let len = 0;
    for (let i = 0; i < path.length - 1; i++) {
      len += Math.hypot(path[i+1].x - path[i].x, path[i+1].y - path[i].y);
    }
    return len;
  }

  getPointAlongPath(path, distance) {
    let accumulated = 0;
    for (let i = 0; i < path.length - 1; i++) {
      const p1 = path[i];
      const p2 = path[i+1];
      const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      if (accumulated + len >= distance) {
        const t = (distance - accumulated) / len;
        return {
          x: p1.x + t * (p2.x - p1.x),
          y: p1.y + t * (p2.y - p1.y)
        };
      }
      accumulated += len;
    }
    return null;
  }

  drawPath(path, time) {
    const ctx = this.ctx;
    
    ctx.strokeStyle = '#101524';
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(path[0].x, path[0].y);
    for (let i = 1; i < path.length; i++) {
      ctx.lineTo(path[i].x, path[i].y);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0, 243, 255, 0.3)';
    ctx.lineWidth = 10;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0, 243, 255, 0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const pathLen = this.getPathLength(path);
    const dotSpacing = 75;
    const speed = 75;
    const startOffset = (time * speed) % dotSpacing;

    ctx.fillStyle = '#ffdf00';
    ctx.shadowBlur = 8;
    ctx.shadowColor = '#ffdf00';

    for (let d = startOffset; d < pathLen; d += dotSpacing) {
      const pt = this.getPointAlongPath(path, d);
      if (pt) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    
    ctx.shadowBlur = 0;
  }

  drawTower(tower, isSelected, time) {
    const ctx = this.ctx;
    ctx.save();
    
    if (isSelected) {
      ctx.strokeStyle = 'rgba(0, 243, 255, 0.35)';
      ctx.fillStyle = 'rgba(0, 243, 255, 0.05)';
      ctx.beginPath();
      ctx.arc(tower.x, tower.y, tower.range, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.shadowBlur = 10;
    ctx.shadowColor = tower.color;
    
    ctx.strokeStyle = tower.isHacked ? '#ff3131' : tower.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tower.x, tower.y, 16, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(tower.x, tower.y, 15, 0, Math.PI * 2);
    ctx.fill();

    if (tower.isHacked) {
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#ff3131';
      ctx.strokeStyle = '#ff3131';
      ctx.lineWidth = 2;
      
      const gOffset = Math.sin(time * 30) * 2;
      ctx.beginPath();
      ctx.moveTo(tower.x - 10 + gOffset, tower.y - 10);
      ctx.lineTo(tower.x + 10 + gOffset, tower.y + 10);
      ctx.moveTo(tower.x + 10, tower.y - 10 + gOffset);
      ctx.lineTo(tower.x - 10, tower.y + 10 + gOffset);
      ctx.stroke();
      
      ctx.font = 'bold 8px Courier New';
      ctx.fillStyle = '#ff3131';
      ctx.textAlign = 'center';
      ctx.fillText('HACKED', tower.x, tower.y - 20);
    } else {
      ctx.font = '16px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tower.emoji, tower.x, tower.y);
      
      ctx.fillStyle = '#39ff14';
      ctx.shadowColor = '#39ff14';
      ctx.shadowBlur = 4;
      for (let i = 0; i < tower.level - 1; i++) {
        const px = tower.x - (tower.level - 2) * 4 + i * 8;
        ctx.beginPath();
        ctx.arc(px, tower.y - 12, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    
    ctx.restore();
  }

  drawEnemy(enemy, time) {
    const ctx = this.ctx;
    ctx.save();
    
    ctx.shadowBlur = 8;
    ctx.shadowColor = enemy.color;
    ctx.fillStyle = enemy.color;
    ctx.strokeStyle = enemy.color;

    if (enemy.slowFactor < 1.0) {
      ctx.shadowBlur = 12;
      
      // If frozen entirely (EMP slowFactor === 0), draw frosty cyan frame
      if (enemy.slowFactor === 0) {
        ctx.shadowColor = '#00f3ff';
        ctx.fillStyle = '#bdf7ff';
      } else {
        ctx.shadowColor = '#ffdf00';
        ctx.fillStyle = '#fff4a3';
      }
    }

    ctx.beginPath();
    if (enemy.type === 'drone') {
      ctx.moveTo(enemy.x, enemy.y - enemy.size);
      ctx.lineTo(enemy.x + enemy.size, enemy.y);
      ctx.lineTo(enemy.x, enemy.y + enemy.size);
      ctx.lineTo(enemy.x - enemy.size, enemy.y);
      ctx.closePath();
      ctx.fill();
    } else if (enemy.type === 'runner') {
      const angle = time * 8;
      ctx.translate(enemy.x, enemy.y);
      ctx.rotate(angle);
      ctx.moveTo(0, -enemy.size);
      ctx.lineTo(enemy.size * 0.9, enemy.size * 0.7);
      ctx.lineTo(-enemy.size * 0.9, enemy.size * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.translate(-enemy.x, -enemy.y);
    } else if (enemy.type === 'mech') {
      ctx.lineWidth = 2;
      ctx.strokeRect(enemy.x - enemy.size/2, enemy.y - enemy.size/2, enemy.size, enemy.size);
      ctx.fillStyle = 'rgba(255, 49, 49, 0.2)';
      if (enemy.slowFactor === 0) ctx.fillStyle = 'rgba(0, 243, 255, 0.2)';
      ctx.fillRect(enemy.x - enemy.size/2, enemy.y - enemy.size/2, enemy.size, enemy.size);
      
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (enemy.type === 'boss') {
      const pulseSize = enemy.size + Math.sin(time * 15) * 3;
      ctx.lineWidth = 3;
      
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i + time;
        const px = enemy.x + Math.cos(angle) * pulseSize;
        const py = enemy.y + Math.sin(angle) * pulseSize;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = '#ff007f';
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.shadowBlur = 0;
    
    const barWidth = enemy.size * 2;
    const barHeight = 3;
    const bx = enemy.x - barWidth / 2;
    const by = enemy.y - enemy.size - 8;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(bx, by, barWidth, barHeight);

    const hpRatio = enemy.hp / enemy.maxHp;
    ctx.fillStyle = enemy.slowFactor < 1.0 ? (enemy.slowFactor === 0 ? '#00f3ff' : '#ffdf00') : '#39ff14';
    ctx.fillRect(bx, by, barWidth * hpRatio, barHeight);

    ctx.restore();
  }

  drawProjectile(bullet) {
    const ctx = this.ctx;
    ctx.save();
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#ff007f';
    ctx.fillStyle = '#ff007f';
    
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawLasers(lasers) {
    const ctx = this.ctx;
    ctx.save();
    
    for (const laser of lasers) {
      ctx.strokeStyle = laser.color;
      ctx.lineWidth = laser.thickness || 2.5;
      
      ctx.globalAlpha = Math.max(0, laser.life / laser.duration);
      ctx.shadowBlur = 12;
      ctx.shadowColor = laser.color;
      
      ctx.beginPath();
      ctx.moveTo(laser.fromX, laser.fromY);
      ctx.lineTo(laser.toX, laser.toY);
      ctx.stroke();
    }
    
    ctx.restore();
  }

  drawPulses(pulses) {
    const ctx = this.ctx;
    ctx.save();
    
    for (const pulse of pulses) {
      const ratio = 1 - (pulse.life / pulse.duration);
      const currentRadius = pulse.maxRange * ratio;
      
      ctx.strokeStyle = pulse.color;
      ctx.lineWidth = 4 * (1 - ratio);
      ctx.globalAlpha = Math.max(0, 1 - ratio);
      ctx.shadowBlur = 15;
      ctx.shadowColor = pulse.color;

      ctx.beginPath();
      ctx.arc(pulse.x, pulse.y, currentRadius, 0, Math.PI * 2);
      ctx.stroke();
    }
    
    ctx.restore();
  }

  drawUIOverlays(hoverTile, selectedTower, activeTowerType, mousePos, gameState) {
    const ctx = this.ctx;
    
    if (activeTowerType && mousePos) {
      const range = activeTowerType.range;
      
      const isBuildable = hoverTile && 
                          !hoverTile.isPath && 
                          !gameState.towers.some(t => t.gridX === hoverTile.x && t.gridY === hoverTile.y);
      
      ctx.save();
      ctx.fillStyle = isBuildable ? 'rgba(57, 255, 20, 0.05)' : 'rgba(255, 49, 49, 0.05)';
      ctx.strokeStyle = isBuildable ? 'rgba(57, 255, 20, 0.4)' : 'rgba(255, 49, 49, 0.4)';
      ctx.lineWidth = 1.5;
      
      ctx.beginPath();
      ctx.arc(mousePos.x, mousePos.y, range, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      
      if (hoverTile) {
        ctx.strokeStyle = isBuildable ? '#39ff14' : '#ff3131';
        ctx.lineWidth = 1;
        ctx.strokeRect(
          hoverTile.x * this.cellWidth, 
          hoverTile.y * this.cellHeight, 
          this.cellWidth, 
          this.cellHeight
        );
      }
      ctx.restore();
    }

    if (hoverTile && !activeTowerType) {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 243, 255, 0.3)';
      ctx.lineWidth = 1;
      ctx.strokeRect(
        hoverTile.x * this.cellWidth, 
        hoverTile.y * this.cellHeight, 
        this.cellWidth, 
        this.cellHeight
      );
      ctx.restore();
    }
  }
}

// Bind to window context
window.GameRenderer = GameRenderer;
