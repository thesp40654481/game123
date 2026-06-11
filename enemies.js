// Enemy definitions and Wave Generator - balanced for higher difficulty
class Enemy {
  constructor(type, waveNumber, startX, startY) {
    this.type = type;
    this.x = startX;
    this.y = startY;
    this.pathIndex = 0;
    this.distanceTraveled = 0;
    this.slowDuration = 0;
    this.slowFactor = 1.0;
    this.isDead = false;
    this.reachedEnd = false;
    
    // Hacker Boss skills
    this.lastSkillTime = 0;
    this.skillCooldown = 3200; // Harder: shortened from 4000ms

    // Scale stats exponentially (harder: 1.31 factor instead of 1.28)
    const statScale = Math.pow(1.31, waveNumber - 1);
    
    switch (type) {
      case 'drone':
        this.name = 'Scout Drone';
        this.hp = Math.round(40 * statScale);
        this.maxHp = this.hp;
        this.speed = 135; // Harder: speed up from 120
        this.reward = Math.round(15 + waveNumber * 1.5);
        this.size = 12;
        this.color = '#00f3ff';
        break;
      case 'runner':
        this.name = 'Cyber Runner';
        this.hp = Math.round(80 * statScale);
        this.maxHp = this.hp;
        this.speed = 100; // Harder: speed up from 90
        this.reward = Math.round(25 + waveNumber * 2);
        this.size = 14;
        this.color = '#ffdf00';
        break;
      case 'mech':
        this.name = 'Heavy Mech';
        this.hp = Math.round(230 * statScale);
        this.maxHp = this.hp;
        this.speed = 55; // Harder: speed up from 50
        this.reward = Math.round(45 + waveNumber * 3);
        this.size = 18;
        this.color = '#ff3131';
        break;
      case 'boss':
        this.name = 'Hacker Boss';
        this.hp = Math.round(900 * Math.pow(1.38, waveNumber - 1)); // Harder scaling for Boss
        this.maxHp = this.hp;
        this.speed = 45; // Harder: speed up from 40
        this.reward = Math.round(150 + waveNumber * 10);
        this.size = 24;
        this.color = '#ff007f';
        break;
    }
  }

  takeDamage(amount) {
    if (this.isDead || this.reachedEnd) return 0;
    this.hp -= amount;
    if (this.hp <= 0) {
      this.hp = 0;
      this.isDead = true;
      if (window.audio) window.audio.playExplosion();
      return this.reward;
    }
    return 0;
  }

  applySlow(factor, duration) {
    if (factor < this.slowFactor || this.slowDuration <= 0) {
      this.slowFactor = factor;
    }
    this.slowDuration = Math.max(this.slowDuration, duration);
  }

  update(dt, path, towers) {
    if (this.isDead || this.reachedEnd) return;

    // Process slow effects
    if (this.slowDuration > 0) {
      this.slowDuration -= dt;
      if (this.slowDuration <= 0) {
        this.slowFactor = 1.0;
      }
    } else {
      this.slowFactor = 1.0;
    }

    // Boss special skill: Cyber Attack (disable closest tower)
    if (this.type === 'boss') {
      const now = Date.now();
      if (now - this.lastSkillTime > this.skillCooldown) {
        this.triggerBossSkill(towers);
        this.lastSkillTime = now;
      }
    }

    const currentSpeed = this.speed * this.slowFactor;
    const distanceToMove = currentSpeed * dt;

    let remainingDist = distanceToMove;
    
    while (remainingDist > 0 && this.pathIndex < path.length - 1) {
      const nextWaypoint = path[this.pathIndex + 1];
      const dx = nextWaypoint.x - this.x;
      const dy = nextWaypoint.y - this.y;
      const distToNext = Math.hypot(dx, dy);

      if (remainingDist >= distToNext) {
        this.x = nextWaypoint.x;
        this.y = nextWaypoint.y;
        this.distanceTraveled += distToNext;
        remainingDist -= distToNext;
        this.pathIndex++;
      } else {
        const ratio = remainingDist / distToNext;
        this.x += dx * ratio;
        this.y += dy * ratio;
        this.distanceTraveled += remainingDist;
        remainingDist = 0;
      }
    }

    if (this.pathIndex >= path.length - 1) {
      this.reachedEnd = true;
      if (window.audio) window.audio.playBaseDamage();
    }
  }

  triggerBossSkill(towers) {
    if (!towers || towers.length === 0) return;
    
    let closestTower = null;
    let minDist = Infinity;
    
    for (const tower of towers) {
      const dist = Math.hypot(tower.x - this.x, tower.y - this.y);
      if (dist < minDist && !tower.isHacked) {
        minDist = dist;
        closestTower = tower;
      }
    }

    if (closestTower) {
      closestTower.hack(4.0);
      window.dispatchEvent(new CustomEvent('boss-hack', { 
        detail: { towerName: closestTower.name } 
      }));
    }
  }
}

function generateWaveEnemies(waveNumber, startWaypoint) {
  const enemiesToSpawn = [];
  
  if (waveNumber % 10 === 0) {
    enemiesToSpawn.push({ type: 'boss', delay: 1.0 });
    const escortsCount = Math.floor(waveNumber / 5) + 3; // Harder escorts
    for (let i = 0; i < escortsCount; i++) {
      enemiesToSpawn.push({ type: 'mech', delay: 2.5 + i * 2.0 }); // Escorted by heavy mechs
    }
  } else {
    const droneCount = Math.max(6, 6 + Math.floor(waveNumber * 1.8)); // Harder counts
    const runnerCount = Math.max(0, Math.floor((waveNumber - 1) * 1.5));
    const mechCount = Math.max(0, Math.floor((waveNumber - 4) * 1.0));
    
    let currentDelay = 0.5;

    for (let i = 0; i < droneCount; i++) {
      enemiesToSpawn.push({ type: 'drone', delay: currentDelay });
      currentDelay += 0.7; // Tighter clusters
    }
    
    currentDelay = 1.5;
    for (let i = 0; i < runnerCount; i++) {
      enemiesToSpawn.push({ type: 'runner', delay: currentDelay });
      currentDelay += 1.0;
    }

    currentDelay = 3.0;
    for (let i = 0; i < mechCount; i++) {
      enemiesToSpawn.push({ type: 'mech', delay: currentDelay });
      currentDelay += 1.8;
    }
  }

  enemiesToSpawn.sort((a, b) => a.delay - b.delay);
  
  return enemiesToSpawn.map(item => ({
    spawned: false,
    delay: item.delay,
    create: () => new Enemy(item.type, waveNumber, startWaypoint.x, startWaypoint.y)
  }));
}

// Bind to global window object
window.Enemy = Enemy;
window.generateWaveEnemies = generateWaveEnemies;
