// Tower and projectile classes - balanced stats
const TOWER_TYPES = {
  laser: {
    name: 'Laser Turret',
    cost: 100,
    range: 140,
    damage: 12,
    cooldown: 0.45,
    emoji: '🔫',
    color: '#00f3ff',
    desc: '단일 대상 고속 레이저 공격'
  },
  plasma: {
    name: 'Plasma Cannon',
    cost: 175,
    range: 180, // slightly boosted from 175
    damage: 50,  // boosted from 45
    cooldown: 1.6,
    emoji: '💥',
    color: '#ff007f',
    desc: '범위 폭발 대미지를 주는 플라즈마탄 발사'
  },
  stasis: {
    name: 'Stasis Disrupter',
    cost: 125,
    range: 110,
    damage: 5,   // boosted from 4
    cooldown: 1.0,
    emoji: '❄️',
    color: '#ffdf00',
    desc: '주변 모든 적을 둔화시키는 펄스 방출'
  },
  railgun: {
    name: 'Railgun',
    cost: 300,
    range: 240,
    damage: 100, // boosted from 90
    cooldown: 2.2,
    emoji: '⚡',
    color: '#9d00ff',
    desc: '일직선상의 모든 적을 관통하는 레일건 빔 발사'
  }
};

class Projectile {
  constructor(x, y, target, speed, damage, splashRadius = 0) {
    this.x = x;
    this.y = y;
    this.target = target;
    this.targetX = target.x;
    this.targetY = target.y;
    this.speed = speed;
    this.damage = damage;
    this.splashRadius = splashRadius;
    this.shouldExplode = false;
  }

  update(dt, enemies) {
    if (this.target && !this.target.isDead) {
      this.targetX = this.target.x;
      this.targetY = this.target.y;
    }

    const dx = this.targetX - this.x;
    const dy = this.targetY - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist < this.speed * dt) {
      this.x = this.targetX;
      this.y = this.targetY;
      this.shouldExplode = true;
      this.hit(enemies);
    } else {
      this.x += (dx / dist) * this.speed * dt;
      this.y += (dy / dist) * this.speed * dt;
    }
  }

  hit(enemies) {
    if (this.splashRadius > 0) {
      for (const enemy of enemies) {
        const dist = Math.hypot(enemy.x - this.x, enemy.y - this.y);
        if (dist <= this.splashRadius) {
          enemy.takeDamage(this.damage);
        }
      }
    } else {
      if (this.target && !this.target.isDead) {
        this.target.takeDamage(this.damage);
      }
    }
  }
}

class Tower {
  constructor(type, gridX, gridY, cellWidth, cellHeight) {
    const config = TOWER_TYPES[type];
    this.type = type;
    this.gridX = gridX;
    this.gridY = gridY;
    
    this.x = gridX * cellWidth + cellWidth / 2;
    this.y = gridY * cellHeight + cellHeight / 2;
    
    this.name = config.name;
    this.emoji = config.emoji;
    this.color = config.color;
    
    this.level = 1;
    this.range = config.range;
    this.damage = config.damage;
    this.cooldown = config.cooldown;
    
    this.lastFireTime = 0;
    this.isHacked = false;
    this.hackDuration = 0;
    this.kills = 0;
    
    this.upgradeCost = Math.round(config.cost * 0.85);
    this.sellValue = Math.round(config.cost * 0.6);
  }

  hack(duration) {
    this.isHacked = true;
    this.hackDuration = Math.max(this.hackDuration, duration);
  }

  update(dt, enemies, projectiles, lasers, pulses, currentTime) {
    if (this.isHacked) {
      this.hackDuration -= dt;
      if (this.hackDuration <= 0) {
        this.isHacked = false;
      }
      return;
    }

    if (currentTime - this.lastFireTime < this.cooldown * 1000) return; // Note: using ms matching main.js elapsed

    const inRangeEnemies = enemies.filter(enemy => {
      const dist = Math.hypot(enemy.x - this.x, enemy.y - this.y);
      return dist <= this.range && !enemy.isDead && !enemy.reachedEnd;
    });

    if (inRangeEnemies.length === 0) return;

    inRangeEnemies.sort((a, b) => b.distanceTraveled - a.distanceTraveled);
    const target = inRangeEnemies[0];

    if (this.type === 'laser') {
      target.takeDamage(this.damage);
      this.kills += this.damage;
      
      lasers.push({
        fromX: this.x,
        fromY: this.y,
        toX: target.x,
        toY: target.y,
        color: this.color,
        duration: 0.1,
        life: 0.1
      });
      
      if (window.audio) window.audio.playLaser();
      this.lastFireTime = currentTime;

    } else if (this.type === 'plasma') {
      projectiles.push(new Projectile(
        this.x,
        this.y,
        target,
        280,
        this.damage,
        50
      ));
      
      if (window.audio) window.audio.playPlasma();
      this.lastFireTime = currentTime;

    } else if (this.type === 'stasis') {
      let affected = 0;
      for (const enemy of inRangeEnemies) {
        enemy.takeDamage(this.damage);
        enemy.applySlow(0.45, 1.5);
        this.kills += this.damage;
        affected++;
      }

      if (affected > 0) {
        pulses.push({
          x: this.x,
          y: this.y,
          maxRange: this.range,
          color: this.color,
          duration: 0.35,
          life: 0.35
        });
        if (window.audio) window.audio.playStasis();
        this.lastFireTime = currentTime;
      }

    } else if (this.type === 'railgun') {
      if (window.audio) window.audio.playRailgun();
      this.lastFireTime = currentTime;

      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const dist = Math.hypot(dx, dy);
      
      const length = 800;
      const farX = this.x + (dx / dist) * length;
      const farY = this.y + (dy / dist) * length;

      lasers.push({
        fromX: this.x,
        fromY: this.y,
        toX: farX,
        toY: farY,
        color: this.color,
        thickness: 4,
        duration: 0.3,
        life: 0.3
      });

      const startPoint = { x: this.x, y: this.y };
      const endPoint = { x: farX, y: farY };

      for (const enemy of enemies) {
        if (enemy.isDead || enemy.reachedEnd) continue;
        const d = this.distToSegment(enemy, startPoint, endPoint);
        if (d <= enemy.size + 15) {
          enemy.takeDamage(this.damage);
          this.kills += this.damage;
        }
      }
    }
  }

  distToSegment(p, v, w) {
    const l2 = Math.hypot(v.x - w.x, v.y - w.y) ** 2;
    if (l2 === 0) return Math.hypot(p.x - v.x, p.y - v.y);
    let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (v.x + t * (w.x - v.x)), p.y - (v.y + t * (w.y - v.y)));
  }

  upgrade() {
    if (window.audio) window.audio.playUpgrade();
    this.level++;
    
    this.damage = Math.round(this.damage * 1.35);
    this.range = Math.round(this.range * 1.08);
    this.cooldown = parseFloat((this.cooldown * 0.9).toFixed(2));
    
    const originalCost = TOWER_TYPES[this.type].cost;
    this.upgradeCost = Math.round(originalCost * 0.85 * Math.pow(1.5, this.level - 1));
    this.sellValue = Math.round(this.sellValue + originalCost * 0.45);
  }
}

// Bind to window context
window.TOWER_TYPES = TOWER_TYPES;
window.Projectile = Projectile;
window.Tower = Tower;
