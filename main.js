// Main Portal Controller and Tower Defense Game Loop
// Fetches all modules from window global variables to support local file:// execution

const CELL_SIZE = 50;

const PATH_WAYPOINTS = [
  { x: -25, y: 125 },
  { x: 275, y: 125 },
  { x: 275, y: 425 },
  { x: 525, y: 425 },
  { x: 525, y: 175 },
  { x: 825, y: 175 }
];

const PATH_CELLS = new Set([
  '0,2', '1,2', '2,2', '3,2', '4,2', '5,2',
  '5,3', '5,4', '5,5', '5,6', '5,7', '5,8',
  '6,8', '7,8', '8,8', '9,8', '10,8',
  '10,7', '10,6', '10,5', '10,4', '10,3',
  '11,3', '12,3', '13,3', '14,3', '15,3'
]);

class PortalController {
  constructor() {
    // Active View state: 'lobby', 'defense', 'tetris', 'omok'
    this.activeView = 'lobby';
    
    // Instantiate games
    this.tetrisGame = null;
    this.omokGame = null;

    // Tower Defense states
    this.state = 'intro';
    this.baseHp = 100;
    this.credits = 300;
    this.waveNumber = 0;
    this.maxWaves = 20;
    this.gameSpeed = 1;
    this.autoWave = false;
    this.lastTime = 0;
    this.score = 0;

    // Player EMP shocks count
    this.empCount = 1;

    // Collections
    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.lasers = [];
    this.pulses = [];
    this.spawnQueue = [];
    this.waveInProgress = false;

    // Selections
    this.selectedTowerType = 'laser';
    this.selectedTower = null;
    this.hoverTile = null;
    this.mousePos = null;

    // UI & Elements
    this.initUI();
    this.setupNavigation();
    this.setupTowerDefense();
    this.setupGlobalControls();

    // Load High Scores to Lobby
    this.loadHighScores();
  }

  initUI() {
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new window.GameRenderer(this.canvas);

    this.hudHpVal = document.getElementById('base-hp-val');
    this.hudHpBar = document.getElementById('base-hp-bar');
    this.hudCredits = document.getElementById('credits-val');
    this.hudWave = document.getElementById('wave-val');
    this.btnStartWave = document.getElementById('btn-start-wave');
    this.btnAutoWave = document.getElementById('btn-auto-wave');
    this.btnEmpSkill = document.getElementById('btn-emp-skill');
    this.consoleLog = document.getElementById('console-log');
    
    this.shopItems = {
      laser: document.getElementById('shop-laser'),
      plasma: document.getElementById('shop-plasma'),
      stasis: document.getElementById('shop-stasis'),
      railgun: document.getElementById('shop-railgun')
    };

    this.panelEmpty = document.getElementById('detail-empty');
    this.panelInfo = document.getElementById('detail-info');
    this.detailIcon = document.getElementById('detail-icon');
    this.detailName = document.getElementById('detail-name');
    this.detailLevel = document.getElementById('detail-level');
    this.statDmg = document.getElementById('stat-dmg');
    this.statRange = document.getElementById('stat-range');
    this.statSpeed = document.getElementById('stat-speed');
    this.statKills = document.getElementById('stat-kills');
    this.btnUpgrade = document.getElementById('btn-upgrade');
    this.btnSell = document.getElementById('btn-sell');

    this.screenIntro = document.getElementById('intro-screen');
    this.screenGameOver = document.getElementById('game-over-screen');
    this.screenVictory = document.getElementById('victory-screen');
  }

  loadHighScores() {
    const highDef = localStorage.getItem('high_defense_wave') || 0;
    const highTet = localStorage.getItem('high_tetris') || 0;
    const highOmo = localStorage.getItem('high_omok_wins') || 0;

    document.getElementById('score-def-val').innerText = highDef;
    document.getElementById('score-tet-val').innerText = highTet;
    document.getElementById('score-omo-val').innerText = highOmo;
  }

  setupNavigation() {
    const views = {
      lobby: document.getElementById('view-lobby'),
      defense: document.getElementById('view-defense'),
      tetris: document.getElementById('view-tetris'),
      omok: document.getElementById('view-omok')
    };

    const tabs = {
      lobby: document.getElementById('tab-lobby'),
      defense: document.getElementById('tab-defense'),
      tetris: document.getElementById('tab-tetris'),
      omok: document.getElementById('tab-omok')
    };

    const switchView = (target) => {
      if (window.audio) window.audio.resume();

      Object.keys(views).forEach(k => {
        views[k].classList.add('hidden');
        tabs[k].classList.remove('active');
      });

      views[target].classList.remove('hidden');
      tabs[target].classList.add('active');
      
      this.activeView = target;

      if (target === 'defense') {
        if (this.state === 'intro') {
          this.screenIntro.classList.remove('hidden');
        } else {
          this.lastTime = performance.now();
        }
      } else {
        this.screenIntro.classList.add('hidden');
      }

      if (target === 'tetris') {
        if (!this.tetrisGame) {
          this.tetrisGame = new window.TetrisGame();
        }
        this.tetrisGame.lastTime = performance.now();
      }

      if (target === 'omok') {
        if (!this.omokGame) {
          this.omokGame = new window.OmokGame();
        }
      }

      if (window.audio) {
        window.audio.logConsole(`가상 채널 전환: ${target.toUpperCase()}`);
      }
    };

    Object.keys(tabs).forEach(k => {
      tabs[k].addEventListener('click', () => switchView(k));
    });

    document.getElementById('card-defense').querySelector('.select-game-btn').addEventListener('click', () => switchView('defense'));
    document.getElementById('card-tetris').querySelector('.select-game-btn').addEventListener('click', () => switchView('tetris'));
    document.getElementById('card-omok').querySelector('.select-game-btn').addEventListener('click', () => switchView('omok'));

    document.getElementById('logo-back-to-lobby').addEventListener('click', () => switchView('lobby'));
  }

  setupGlobalControls() {
    const btnSoundBgm = document.getElementById('btn-sound-bgm');
    const btnSoundSfx = document.getElementById('btn-sound-sfx');

    btnSoundBgm.addEventListener('click', () => {
      const active = window.audio.toggleBgm();
      btnSoundBgm.innerHTML = `🎵 BGM: ${active ? 'ON' : 'OFF'}`;
      btnSoundBgm.classList.toggle('active', active);
    });

    btnSoundSfx.addEventListener('click', () => {
      const active = window.audio.toggleSfx();
      btnSoundSfx.innerHTML = `🔊 SFX: ${active ? 'ON' : 'OFF'}`;
      btnSoundSfx.classList.toggle('active', active);
    });

    document.getElementById('btn-tet-play').addEventListener('click', () => {
      if (this.tetrisGame) {
        this.tetrisGame.start();
      }
    });

    const btnOmokMode = document.getElementById('btn-omok-mode');
    btnOmokMode.addEventListener('click', () => {
      if (!this.omokGame) return;
      if (this.omokGame.mode === 'ai') {
        this.omokGame.setMode('2p');
        btnOmokMode.innerHTML = 'MODE: VS 2P';
        if (window.audio) window.audio.logConsole('대전 모드 변경: 로컬 2P 대전.');
      } else {
        this.omokGame.setMode('ai');
        btnOmokMode.innerHTML = 'MODE: VS AI';
        if (window.audio) window.audio.logConsole('대전 모드 변경: 사이버 AI 대전.');
      }
    });

    document.getElementById('btn-omok-restart').addEventListener('click', () => {
      if (this.omokGame) this.omokGame.reset();
    });

    window.addEventListener('keydown', (e) => {
      if (this.activeView !== 'tetris' || !this.tetrisGame || !this.tetrisGame.isPlaying) return;
      
      switch (e.code) {
        case 'ArrowLeft':
          this.tetrisGame.move(-1);
          e.preventDefault();
          break;
        case 'ArrowRight':
          this.tetrisGame.move(1);
          e.preventDefault();
          break;
        case 'ArrowUp':
          this.tetrisGame.rotate();
          e.preventDefault();
          break;
        case 'ArrowDown':
          this.tetrisGame.drop();
          e.preventDefault();
          break;
        case 'Space':
          this.tetrisGame.hardDrop();
          e.preventDefault();
          break;
        case 'KeyC':
        case 'ShiftLeft':
        case 'ShiftRight':
          this.tetrisGame.hold();
          e.preventDefault();
          break;
      }
    });
  }

  setupTowerDefense() {
    document.getElementById('btn-start-game').addEventListener('click', () => {
      this.screenIntro.classList.add('hidden');
      this.state = 'playing';
      if (window.audio) {
        window.audio.resume();
        window.audio.startBgm();
      }
      this.lastTime = performance.now();
    });

    this.btnStartWave.addEventListener('click', () => this.startNextWave());

    this.btnAutoWave.addEventListener('click', () => {
      this.autoWave = !this.autoWave;
      this.btnAutoWave.innerHTML = `AUTO WAVE: ${this.autoWave ? 'ON' : 'OFF'}`;
      this.btnAutoWave.classList.toggle('active', this.autoWave);
      if (window.audio) window.audio.logConsole(`자동 웨이브 진행 프로토콜: ${this.autoWave ? '활성화' : '비활성화'}`);
    });

    this.btnEmpSkill.addEventListener('click', () => this.fireEmpShockwave());

    ['1x', '2x', '4x'].forEach(speed => {
      const btn = document.getElementById(`btn-speed-${speed}`);
      btn.addEventListener('click', () => {
        document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.gameSpeed = parseInt(speed);
        if (window.audio) window.audio.logConsole(`시스템 연산 속도 배율 변경: ${speed.toUpperCase()}`);
      });
    });

    Object.keys(this.shopItems).forEach(type => {
      const item = this.shopItems[type];
      item.addEventListener('click', () => {
        Object.values(this.shopItems).forEach(i => i.classList.remove('active-item'));
        item.classList.add('active-item');
        this.selectedTowerType = type;
        this.selectedTower = null;
        this.updateDetailPanel();
      });
    });

    this.btnUpgrade.addEventListener('click', () => {
      if (!this.selectedTower) return;
      if (this.credits >= this.selectedTower.upgradeCost) {
        this.credits -= this.selectedTower.upgradeCost;
        this.selectedTower.upgrade();
        if (window.audio) window.audio.logConsole(`${this.selectedTower.name} (LV.${this.selectedTower.level}) 업그레이드 완료.`);
        this.updateHUD();
        this.updateDetailPanel();
      } else {
        if (window.audio) window.audio.logConsole('크레딧이 부족하여 업그레이드할 수 없습니다.', 'alert');
      }
    });

    this.btnSell.addEventListener('click', () => {
      if (!this.selectedTower) return;
      const refund = this.selectedTower.sellValue;
      this.credits += refund;
      this.towers = this.towers.filter(t => t !== this.selectedTower);
      this.renderer.spawnExplosion(this.selectedTower.x, this.selectedTower.y, '#e2e8f0', 8);
      
      if (window.audio) {
        window.audio.logConsole(`${this.selectedTower.name} 철거 완료 (환급: ⚡ ${refund} CR).`);
        window.audio.playExplosion();
      }
      this.selectedTower = null;
      this.updateHUD();
      this.updateDetailPanel();
    });

    document.getElementById('btn-restart').addEventListener('click', () => this.resetGame());
    document.getElementById('btn-victory-restart').addEventListener('click', () => this.resetGame());

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      this.mousePos = { x: mx, y: my };

      const gx = Math.floor(mx / CELL_SIZE);
      const gy = Math.floor(my / CELL_SIZE);
      
      if (gx >= 0 && gx < 16 && gy >= 0 && gy < 12) {
        const isPath = PATH_CELLS.has(`${gx},${gy}`);
        this.hoverTile = { x: gx, y: gy, isPath };
      } else {
        this.hoverTile = null;
      }
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.hoverTile = null;
      this.mousePos = null;
    });

    this.canvas.addEventListener('click', () => {
      if (this.activeView !== 'defense' || !this.hoverTile) return;

      const gx = this.hoverTile.x;
      const gy = this.hoverTile.y;
      const existingTower = this.towers.find(t => t.gridX === gx && t.gridY === gy);

      if (existingTower) {
        this.selectedTower = existingTower;
        Object.values(this.shopItems).forEach(i => i.classList.remove('active-item'));
        this.selectedTowerType = null;
        this.updateDetailPanel();
      } else {
        if (this.selectedTowerType) {
          const config = window.TOWER_TYPES[this.selectedTowerType];
          
          if (this.hoverTile.isPath) {
            if (window.audio) window.audio.logConsole('이동 경로상에는 터렛을 배치할 수 없습니다.', 'alert');
            return;
          }
          if (this.credits < config.cost) {
            if (window.audio) window.audio.logConsole('크레딧이 부족하여 터렛을 배치할 수 없습니다.', 'alert');
            return;
          }

          this.credits -= config.cost;
          const newTower = new window.Tower(this.selectedTowerType, gx, gy, CELL_SIZE, CELL_SIZE);
          this.towers.push(newTower);
          if (window.audio) {
            window.audio.playUpgrade();
            window.audio.logConsole(`${config.name}이(가) 배치되었습니다.`);
          }
          this.updateHUD();
        } else {
          this.selectedTower = null;
          this.updateDetailPanel();
        }
      }
    });

    window.addEventListener('boss-hack', (e) => {
      if (window.audio) {
        window.audio.logConsole(`[보안 경보] 해커 보스가 ${e.detail.towerName}을(를) 바이러스로 해킹하여 무력화시켰습니다!`, 'alert');
      }
    });
  }

  startNextWave() {
    if (this.waveInProgress || this.state !== 'playing') return;

    this.waveNumber++;
    this.waveInProgress = true;
    this.btnStartWave.disabled = true;
    this.btnStartWave.classList.add('disabled');
    
    this.spawnQueue = window.generateWaveEnemies(this.waveNumber, PATH_WAYPOINTS[0]);
    this.autoWaveTimer = 0;

    if (this.waveNumber % 5 === 0) {
      this.empCount++;
      if (window.audio) window.audio.logConsole('방어 프로토콜 특수 스킬: EMP 충격파 1회 충전되었습니다.');
    }

    if (window.audio) {
      window.audio.logConsole(`웨이브 ${this.waveNumber} 데이터 침투 개시!`);
      window.audio.playWaveStart();
    }
    this.updateHUD();
  }

  fireEmpShockwave() {
    if (this.state !== 'playing' || this.empCount <= 0 || this.enemies.length === 0) return;

    this.empCount--;
    if (window.audio) {
      window.audio.playRailgun();
      window.audio.logConsole('[전역 방어] 광역 EMP 충격파 격발! 화면 상 모든 적 무력화.', 'system');
    }

    this.pulses.push({
      x: 400,
      y: 300,
      maxRange: 800,
      color: '#ff007f',
      duration: 0.6,
      life: 0.6
    });

    for (const enemy of this.enemies) {
      if (enemy.isDead || enemy.reachedEnd) continue;
      enemy.takeDamage(120);
      enemy.applySlow(0.0, 3.5);
      this.renderer.spawnExplosion(enemy.x, enemy.y, '#00f3ff', 8);
    }

    this.updateHUD();
  }

  updateHUD() {
    const hpPercent = Math.max(0, this.baseHp);
    this.hudHpVal.innerText = `${hpPercent}%`;
    this.hudHpBar.style.width = `${hpPercent}%`;
    
    if (hpPercent < 30) {
      this.hudHpVal.className = 'stat-value neon-text-red';
    } else if (hpPercent < 70) {
      this.hudHpVal.className = 'stat-value neon-text-yellow';
    } else {
      this.hudHpVal.className = 'stat-value neon-text-green';
    }

    this.hudCredits.innerText = this.credits;
    this.hudWave.innerText = `${this.waveNumber}/${this.maxWaves}`;

    this.btnEmpSkill.innerText = `⚡ EMP SHOCKWAVE (${this.empCount})`;
    if (this.empCount <= 0) {
      this.btnEmpSkill.classList.add('disabled');
      this.btnEmpSkill.disabled = true;
    } else {
      this.btnEmpSkill.classList.remove('disabled');
      this.btnEmpSkill.disabled = false;
    }

    Object.keys(this.shopItems).forEach(type => {
      const cost = window.TOWER_TYPES[type].cost;
      const card = this.shopItems[type];
      if (this.credits < cost) {
        card.classList.add('disabled-shop');
      } else {
        card.classList.remove('disabled-shop');
      }
    });
  }

  updateDetailPanel() {
    if (this.selectedTower) {
      this.panelEmpty.classList.add('hidden');
      this.panelInfo.classList.remove('hidden');

      this.detailIcon.innerText = this.selectedTower.emoji;
      this.detailIcon.style.color = this.selectedTower.color;
      this.detailName.innerText = this.selectedTower.name;
      this.detailName.style.color = this.selectedTower.color;
      this.detailLevel.innerText = `LEVEL ${this.selectedTower.level}`;
      
      this.statDmg.innerText = this.selectedTower.damage;
      this.statRange.innerText = this.selectedTower.range;
      this.statSpeed.innerText = `${(1 / this.selectedTower.cooldown).toFixed(1)}/s`;
      this.statKills.innerText = this.selectedTower.kills;

      this.btnUpgrade.querySelector('#upgrade-cost').innerText = `⚡ ${this.selectedTower.upgradeCost} CR`;
      this.btnSell.querySelector('#sell-value').innerText = `⚡ ${this.selectedTower.sellValue} CR`;
      
      if (this.credits < this.selectedTower.upgradeCost) {
        this.btnUpgrade.disabled = true;
        this.btnUpgrade.classList.add('disabled');
      } else {
        this.btnUpgrade.disabled = false;
        this.btnUpgrade.classList.remove('disabled');
      }
    } else {
      this.panelEmpty.classList.remove('hidden');
      this.panelInfo.classList.add('hidden');
    }
  }

  resetGame() {
    this.screenGameOver.classList.add('hidden');
    this.screenVictory.classList.add('hidden');
    
    this.baseHp = 100;
    this.credits = 300;
    this.waveNumber = 0;
    this.score = 0;
    this.empCount = 1;
    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.lasers = [];
    this.pulses = [];
    this.spawnQueue = [];
    this.waveInProgress = false;
    this.selectedTower = null;
    this.selectedTowerType = 'laser';
    
    Object.values(this.shopItems).forEach(i => i.classList.remove('active-item'));
    this.shopItems.laser.classList.add('active-item');

    this.state = 'playing';
    this.lastTime = performance.now();
    this.consoleLog.innerHTML = '<div>[SYS] 중앙 서버 코어 재부팅 성공.</div>';
    
    this.updateHUD();
    this.updateDetailPanel();
    if (window.audio) {
      window.audio.resume();
      window.audio.startBgm();
    }
  }

  runLoops(time) {
    if (this.activeView === 'defense' && this.state === 'playing') {
      const rawDt = (time - this.lastTime) / 1000;
      this.lastTime = time;

      const dt = Math.min(rawDt, 0.1) * this.gameSpeed;
      const currentTime = Date.now();

      if (this.waveInProgress && this.spawnQueue.length > 0) {
        this.autoWaveTimer += dt;
        for (const item of this.spawnQueue) {
          if (!item.spawned && this.autoWaveTimer >= item.delay) {
            this.enemies.push(item.create());
            item.spawned = true;
          }
        }
      }

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const enemy = this.enemies[i];
        enemy.update(dt, PATH_WAYPOINTS, this.towers);

        if (enemy.reachedEnd) {
          const leakDamage = enemy.type === 'boss' ? 40 : (enemy.type === 'mech' ? 15 : 5);
          this.baseHp -= leakDamage;
          this.renderer.spawnExplosion(enemy.x, enemy.y, '#ff3131', 12);
          
          if (window.audio) window.audio.logConsole(`[위험] 적 침투 탐지! 코어 안정성 -${leakDamage}%`, 'alert');
          this.enemies.splice(i, 1);
          
          this.updateHUD();
          if (this.baseHp <= 0) {
            this.triggerGameOver();
          }
        } else if (enemy.isDead) {
          this.credits += enemy.reward;
          this.score += enemy.reward;
          this.renderer.spawnExplosion(enemy.x, enemy.y, enemy.color, 14);
          this.enemies.splice(i, 1);
          
          this.updateHUD();
          this.updateDetailPanel();
        }
      }

      for (const tower of this.towers) {
        tower.update(dt, this.enemies, this.projectiles, this.lasers, this.pulses, currentTime);
      }

      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const proj = this.projectiles[i];
        proj.update(dt, this.enemies);
        if (proj.shouldExplode) {
          this.renderer.spawnExplosion(proj.x, proj.y, '#ff007f', 6);
          this.projectiles.splice(i, 1);
        }
      }

      for (let i = this.lasers.length - 1; i >= 0; i--) {
        const laser = this.lasers[i];
        laser.life -= dt;
        if (laser.life <= 0) this.lasers.splice(i, 1);
      }

      for (let i = this.pulses.length - 1; i >= 0; i--) {
        const pulse = this.pulses[i];
        pulse.life -= dt;
        if (pulse.life <= 0) this.pulses.splice(i, 1);
      }

      this.renderer.updateParticles(dt);

      if (this.waveInProgress && this.enemies.length === 0 && this.spawnQueue.every(item => item.spawned)) {
        this.waveInProgress = false;
        if (window.audio) window.audio.logConsole(`데이터 스캔 완료! 웨이브 ${this.waveNumber} 방어 보너스 +⚡ 75 CR`);
        this.credits += 75;
        
        this.updateHUD();
        this.updateDetailPanel();

        if (this.waveNumber >= this.maxWaves) {
          this.triggerVictory();
        }

        if (!this.autoWave) {
          this.btnStartWave.disabled = false;
          this.btnStartWave.classList.remove('disabled');
        } else {
          setTimeout(() => {
            if (!this.waveInProgress && this.state === 'playing') {
              this.startNextWave();
            }
          }, 2500);
        }
      }

      const renderState = {
        path: PATH_WAYPOINTS,
        towers: this.towers,
        enemies: this.enemies,
        projectiles: this.projectiles,
        lasers: this.lasers,
        pulses: this.pulses
      };
      
      this.renderer.draw(
        renderState, 
        this.selectedTower, 
        this.hoverTile, 
        window.TOWER_TYPES[this.selectedTowerType], 
        this.mousePos
      );
    } 
    else if (this.activeView === 'tetris' && this.tetrisGame) {
      this.tetrisGame.update(time);
    }
    else if (this.activeView === 'omok' && this.omokGame) {
      const dt = (time - this.lastTime) / 1000;
      this.lastTime = time;
      this.omokGame.updateParticles(Math.min(dt, 0.1));
      this.omokGame.draw();
    }

    requestAnimationFrame((t) => this.runLoops(t));
  }

  triggerGameOver() {
    this.state = 'gameover';
    if (window.audio) {
      window.audio.stopBgm();
      window.audio.logConsole('[FATAL ERROR] 코어 해킹 완료. 시스템 파괴.', 'alert');
    }
    
    document.getElementById('final-wave-val').innerText = this.waveNumber;
    this.screenGameOver.classList.remove('hidden');

    const saved = localStorage.getItem('high_defense_wave') || 0;
    if (this.waveNumber > saved) {
      localStorage.setItem('high_defense_wave', this.waveNumber);
      document.getElementById('score-def-val').innerText = this.waveNumber;
    }
  }

  triggerVictory() {
    this.state = 'victory';
    if (window.audio) {
      window.audio.stopBgm();
      window.audio.logConsole('보안 방어 통제 성공! 그리드가 안전합니다.', 'system');
    }
    
    document.getElementById('victory-score-val').innerText = this.score;
    this.screenVictory.classList.remove('hidden');

    const saved = localStorage.getItem('high_defense_wave') || 0;
    if (this.waveNumber > saved) {
      localStorage.setItem('high_defense_wave', this.waveNumber);
      document.getElementById('score-def-val').innerText = this.waveNumber;
    }
  }
}

function initPortal() {
  if (window.portalInitialized) return;
  window.portalInitialized = true;
  const portal = new PortalController();
  requestAnimationFrame((t) => portal.runLoops(t));
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', initPortal);
} else {
  initPortal();
}
