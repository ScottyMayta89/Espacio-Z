// Espacio Z - juego de entrenamiento espacial (Phaser 3)
// Misión 1: Entrenamiento de anillos (con pistas en inglés bajo cada botón).
// Misión 2: Lluvia de asteroides (escudos, láser y puntos; sin pistas en inglés).
// Sin teclas de flecha: todo se controla con los botones de la parte inferior.
// Antes de jugar, un formulario HTML (pantalla de inicio) crea el equipo y la tripulación.

const GAME_W = 800;
const GAME_H = 600;
const CARD_TOP = 8;           // tarjetas de tripulación (parte superior)
const CARD_H = 96;
const CARD_GAP = 8;
const PLAY_TOP = 112;         // zona de vuelo empieza debajo de las tarjetas
const PLAY_BOTTOM = 468;      // zona de vuelo termina encima de los botones
const STEP = 70;              // distancia por clic
const SHIP_MARGIN = 40;
const RING_COUNT = 5;
const RING_RADIUS = 38;
const RING_HIT = 36;          // distancia del centro de la nave para atravesar el anillo
const COLOR_CYAN = 0x66e0ff;
const FONT = 'Arial, Helvetica, sans-serif';

// Misión 2
const SHIELDS_MAX = 3;
const SHIELD_X0 = GAME_W / 2 + 12;   // inicio de los iconos de escudo en la barra superior
const ASTEROID_POINTS = 100;
const LASER_SPEED = 900;      // px por segundo
const LASER_COOLDOWN = 300;   // ms entre disparos
const SHIP_HIT_RADIUS = 16;
const INVULN_MS = 1500;       // tiempo sin daño tras recibir un impacto

// Palabras en español, significado en inglés y acción asociada
const MOVE_COMMANDS = [
  { es: 'arriba',    en: 'up',     action: 'up' },
  { es: 'abajo',     en: 'down',   action: 'down' },
  { es: 'izquierda', en: 'left',   action: 'left' },
  { es: 'derecha',   en: 'right',  action: 'right' },
  { es: 'gira',      en: 'turn',   action: 'turn' }
];

// Misión 1: solo movimiento, con pistas en inglés
const MISSION1_COMMANDS = MOVE_COMMANDS;

// Misión 2: movimiento + disparar, sin pistas en inglés
const MISSION2_COMMANDS = [
  ...MOVE_COMMANDS.map(c => ({ es: c.es, action: c.action })),
  { es: 'disparar', action: 'fire' }
];

// Roles de la tripulación y color de cada uno en la tarjeta
const ROLES = ['piloto', 'cañonero', 'ingeniero'];
const ROLE_COLORS = {
  'piloto': 0x66e0ff,
  'cañonero': 0xff9a3c,
  'ingeniero': 0x9fffb0
};

function shuffle(array) {
  // Fisher-Yates
  const a = array.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

class EspacioZScene extends Phaser.Scene {
  constructor() {
    super('EspacioZ');
  }

  create() {
    this.mission = this.registry.get('mission') || 1;
    this.done = false;
    this.over = false;
    this.collected = 0;
    this.rings = [];

    // Estado de la misión 2
    this.asteroids = [];
    this.bullets = [];
    this.score = 0;
    this.shields = SHIELDS_MAX;
    this.invulnUntil = 0;
    this.lastFire = -Infinity;
    this.elapsed = 0;
    this.spawnTimer = 1000;

    this.createBackground();
    this.createCrewCards();
    this.createShip();
    if (this.mission === 1) this.createRings();
    this.createHud();
    this.createButtons();
    this.createEndUI();
    if (this.mission === 2) this.createIntroBanner();
  }

  // ---------- Fondo: campo de estrellas ----------
  createBackground() {
    this.cameras.main.setBackgroundColor(0x03040c);
    this.stars = [];
    for (let i = 0; i < 180; i++) {
      const size = Phaser.Math.FloatBetween(0.5, 2);
      const star = this.add.circle(
        Phaser.Math.Between(0, GAME_W),
        Phaser.Math.Between(0, GAME_H),
        size,
        0xffffff,
        Phaser.Math.FloatBetween(0.3, 1)
      ).setDepth(-10);
      star.speed = size * 6;   // las estrellas grandes se ven más cercanas
      this.stars.push(star);
    }
  }

  // ---------- Tarjetas de identificación de la tripulación ----------
  createCrewCards() {
    const crew = this.registry.get('crew') || [];
    const count = crew.length;
    if (count === 0) return;

    const w = (GAME_W - CARD_GAP * (count + 1)) / count;

    crew.forEach((member, i) => {
      const x = CARD_GAP + i * (w + CARD_GAP);
      const y = CARD_TOP;
      const color = ROLE_COLORS[member.role] || COLOR_CYAN;

      const g = this.add.graphics().setDepth(15);
      g.fillStyle(0x0b1738, 0.95);
      g.fillRoundedRect(x, y, w, CARD_H, 12);
      g.fillStyle(color, 1);
      g.fillRoundedRect(x, y, 8, CARD_H, { tl: 12, bl: 12, tr: 0, br: 0 });
      g.lineStyle(2, color, 1);
      g.strokeRoundedRect(x, y, w, CARD_H, 12);

      const lines = [
        ['Me llamo', member.name],
        ['Soy el/la', member.role],
        ['Tengo', `${member.age} años`],
        ['Soy de', member.hometown]
      ];

      lines.forEach(([label, value], row) => {
        const ly = y + 12 + row * 20;
        const labelText = this.add.text(x + 18, ly, label, {
          fontFamily: FONT, fontSize: '14px', color: '#66e0ff'
        }).setDepth(16);
        this.add.text(labelText.x + labelText.width + 6, ly, value, {
          fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#ffffff'
        }).setDepth(16);
      });
    });
  }

  // ---------- Nave ----------
  createShip() {
    this.shipStartX = GAME_W / 2;
    this.shipStartY = (PLAY_BOTTOM + PLAY_TOP) / 2;

    const ship = this.add.container(this.shipStartX, this.shipStartY).setDepth(5);
    const flame = this.add.triangle(0, 18, -7, 0, 7, 0, 0, 22, 0xff9a3c, 1);
    const body = this.add.triangle(0, 0, 0, -24, -17, 16, 17, 16, COLOR_CYAN, 1);
    const wing = this.add.triangle(0, 8, -17, 16, -28, 26, -8, 22, 0x2a8fb8, 1);
    const wing2 = this.add.triangle(0, 8, 17, 16, 28, 26, 8, 22, 0x2a8fb8, 1);
    const cockpit = this.add.circle(0, -4, 5, 0xffffff, 1);
    ship.add([flame, wing, wing2, body, cockpit]);
    flame.setVisible(false);

    this.ship = ship;
    this.shipFlame = flame;
    this.targetX = ship.x;
    this.targetY = ship.y;
    this.targetRot = 0;
    this.flameTimer = 0;
  }

  // ---------- Anillos brillantes (misión 1) ----------
  createRings() {
    const placed = [];
    let attempts = 0;
    while (placed.length < RING_COUNT && attempts < 5000) {
      attempts++;
      const x = Phaser.Math.Between(70, GAME_W - 70);
      const y = Phaser.Math.Between(PLAY_TOP + 70, PLAY_BOTTOM - 70);
      const farFromShip = Phaser.Math.Distance.Between(x, y, this.shipStartX, this.shipStartY) > 150;
      const farFromRings = placed.every(p => Phaser.Math.Distance.Between(x, y, p.x, p.y) > 130);
      if (farFromShip && farFromRings) placed.push({ x, y });
    }

    placed.forEach((pos) => {
      const container = this.add.container(pos.x, pos.y).setDepth(2);
      const g = this.add.graphics();
      // Capas de brillo: exterior suave, núcleo intenso
      g.lineStyle(16, COLOR_CYAN, 0.12); g.strokeCircle(0, 0, RING_RADIUS);
      g.lineStyle(10, COLOR_CYAN, 0.25); g.strokeCircle(0, 0, RING_RADIUS);
      g.lineStyle(5, 0x9ff6ff, 0.85);    g.strokeCircle(0, 0, RING_RADIUS);
      g.lineStyle(2, 0xffffff, 1);       g.strokeCircle(0, 0, RING_RADIUS);
      container.add(g);

      const pulse = this.tweens.add({
        targets: container,
        alpha: { from: 0.65, to: 1 },
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });

      this.rings.push({ x: pos.x, y: pos.y, container, pulse, collected: false });
    });
  }

  // ---------- HUD ----------
  createHud() {
    const hudY = PLAY_TOP + 6;

    if (this.mission === 1) {
      this.counterText = this.add.text(16, hudY, '', {
        fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff'
      }).setDepth(20);
      this.updateCounter();

      this.add.text(GAME_W / 2, hudY + 4, 'Vuela a través de los 5 anillos brillantes', {
        fontFamily: FONT, fontSize: '15px', color: '#9fd8ff'
      }).setOrigin(0.5, 0).setDepth(20);
    } else {
      this.scoreText = this.add.text(16, hudY, '', {
        fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff'
      }).setDepth(20);
      this.updateScore();

      this.add.text(SHIELD_X0 - 8, hudY + 12, 'Escudos', {
        fontFamily: FONT, fontSize: '15px', color: '#9fd8ff'
      }).setOrigin(1, 0.5).setDepth(20);

      this.shieldGfx = this.add.graphics().setDepth(20);
      this.drawShields();
    }

    const teamName = this.registry.get('teamName');
    if (teamName) {
      this.add.text(GAME_W - 16, hudY + 4, `Equipo: ${teamName}`, {
        fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#ffffff'
      }).setOrigin(1, 0).setDepth(20);
    }
  }

  updateCounter() {
    this.counterText.setText(`Anillos: ${this.collected} / ${RING_COUNT}`);
  }

  updateScore() {
    this.scoreText.setText(`Puntos: ${this.score}`);
  }

  // Iconos de escudo: activos en cian, perdidos en gris
  drawShields() {
    const g = this.shieldGfx;
    const cy = PLAY_TOP + 12 + 6;
    g.clear();
    for (let i = 0; i < SHIELDS_MAX; i++) {
      const cx = SHIELD_X0 + 11 + i * 34;
      if (i < this.shields) {
        g.fillStyle(COLOR_CYAN, 0.35);
        g.fillCircle(cx, cy, 11);
        g.lineStyle(3, COLOR_CYAN, 1);
        g.strokeCircle(cx, cy, 11);
      } else {
        g.lineStyle(2, 0x444c66, 1);
        g.strokeCircle(cx, cy, 11);
      }
    }
  }

  // ---------- Botones inferiores ----------
  createButtons() {
    const commands = this.mission === 1 ? MISSION1_COMMANDS : MISSION2_COMMANDS;
    const count = commands.length;
    const gap = 10;
    const btnW = (GAME_W - gap * (count + 1)) / count;
    const btnH = 100;
    const btnY = 530;
    const wordSize = count > 5 ? '20px' : '28px';

    // Orden aleatorio cada vez que comienza el juego
    const order = shuffle(commands);

    order.forEach((cmd, i) => {
      const x = gap + btnW / 2 + i * (btnW + gap);
      const container = this.add.container(x, btnY).setDepth(30);
      const hasHint = this.mission === 1 && Boolean(cmd.en);

      const bg = this.add.graphics();
      const drawBg = (fill, alpha) => {
        bg.clear();
        bg.fillStyle(fill, alpha);
        bg.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 16);
        bg.lineStyle(3, COLOR_CYAN, 1);
        bg.strokeRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 16);
      };
      drawBg(0x12224a, 0.95);

      const esText = this.add.text(0, hasHint ? -12 : 0, cmd.es, {
        fontFamily: FONT, fontSize: wordSize, fontStyle: 'bold', color: '#ffffff'
      }).setOrigin(0.5);
      container.add([bg, esText]);

      // Pista en inglés: solo en la misión 1
      if (hasHint) {
        const enText = this.add.text(0, 24, cmd.en, {
          fontFamily: FONT, fontSize: '14px', color: '#9fd8ff'
        }).setOrigin(0.5);
        container.add(enText);
      }

      container.setSize(btnW, btnH);
      container.setInteractive(
        new Phaser.Geom.Rectangle(-btnW / 2, -btnH / 2, btnW, btnH),
        Phaser.Geom.Rectangle.Contains
      );
      container.input.cursor = 'pointer';

      container.on('pointerover', () => drawBg(0x1d3670, 1));
      container.on('pointerout', () => drawBg(0x12224a, 0.95));
      container.on('pointerdown', () => {
        drawBg(0x2a5aa8, 1);
        this.tweens.add({ targets: container, scale: 0.94, duration: 80, yoyo: true });
        this.runCommand(cmd.action);
      });
    });
  }

  // ---------- Acciones ----------
  runCommand(action) {
    if (action === 'fire') {
      this.fireLaser();
      return;
    }
    switch (action) {
      case 'up':    this.targetY -= STEP; break;
      case 'down':  this.targetY += STEP; break;
      case 'left':  this.targetX -= STEP; break;
      case 'right': this.targetX += STEP; break;
      case 'turn':  this.targetRot += Math.PI / 2; break;
    }
    this.targetX = Phaser.Math.Clamp(this.targetX, SHIP_MARGIN, GAME_W - SHIP_MARGIN);
    this.targetY = Phaser.Math.Clamp(this.targetY, PLAY_TOP + SHIP_MARGIN, PLAY_BOTTOM - SHIP_MARGIN);
  }

  // ---------- Pantallas de fin (misión 1: completa; misión 2: escudos agotados) ----------
  createEndUI() {
    this.completeTitle = this.add.text(GAME_W / 2, 200, '¡Entrenamiento completo!', {
      fontFamily: FONT, fontSize: '46px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#00c8ff', strokeThickness: 6
    }).setOrigin(0.5).setDepth(40).setAlpha(0).setVisible(false);

    this.completeSub = this.add.text(GAME_W / 2, 265, '5 de 5 anillos superados', {
      fontFamily: FONT, fontSize: '20px', color: '#9fd8ff'
    }).setOrigin(0.5).setDepth(40).setAlpha(0).setVisible(false);

    this.replayBtn = this.add.text(GAME_W / 2, 330, 'Jugar de nuevo', {
      fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#03040c',
      backgroundColor: '#66e0ff', padding: { x: 18, y: 8 }
    }).setOrigin(0.5).setDepth(40).setVisible(false);
    this.replayBtn.setInteractive({ useHandCursor: true });
    this.replayBtn.on('pointerdown', () => this.scene.restart());

    this.nextBtn = this.add.text(GAME_W / 2, 390, 'Siguiente: Misión 2 · Lluvia de asteroides', {
      fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#03040c',
      backgroundColor: '#ffb84d', padding: { x: 18, y: 8 }
    }).setOrigin(0.5).setDepth(40).setVisible(false);
    this.nextBtn.setInteractive({ useHandCursor: true });
    this.nextBtn.on('pointerdown', () => {
      this.registry.set('mission', 2);
      this.scene.restart();
    });

    this.overTitle = this.add.text(GAME_W / 2, 200, '¡Escudos agotados!', {
      fontFamily: FONT, fontSize: '46px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#ff3b5c', strokeThickness: 6
    }).setOrigin(0.5).setDepth(40).setAlpha(0).setVisible(false);

    this.overSub = this.add.text(GAME_W / 2, 265, '', {
      fontFamily: FONT, fontSize: '22px', color: '#ffd0dc'
    }).setOrigin(0.5).setDepth(40).setAlpha(0).setVisible(false);

    this.overBtn = this.add.text(GAME_W / 2, 330, 'Jugar de nuevo', {
      fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#03040c',
      backgroundColor: '#66e0ff', padding: { x: 18, y: 8 }
    }).setOrigin(0.5).setDepth(40).setVisible(false);
    this.overBtn.setInteractive({ useHandCursor: true });
    this.overBtn.on('pointerdown', () => this.scene.restart());
  }

  showCompletion() {
    this.done = true;
    [this.completeTitle, this.completeSub].forEach(t => t.setVisible(true));
    this.replayBtn.setVisible(true);
    this.nextBtn.setVisible(true);
    this.tweens.add({ targets: [this.completeTitle, this.completeSub], alpha: 1, duration: 600 });
    this.tweens.add({
      targets: this.completeTitle, scale: { from: 0.6, to: 1 }, duration: 600, ease: 'Back.easeOut'
    });
  }

  gameOver() {
    this.over = true;
    this.overSub.setText(`Puntuación final: ${this.score}`);
    [this.overTitle, this.overSub, this.overBtn].forEach(t => t.setVisible(true));
    this.tweens.add({ targets: [this.overTitle, this.overSub], alpha: 1, duration: 500 });
  }

  createIntroBanner() {
    const banner = this.add.text(GAME_W / 2, 250, 'Misión 2: Lluvia de asteroides', {
      fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#ff5a7a', strokeThickness: 5
    }).setOrigin(0.5).setDepth(35);
    this.tweens.add({
      targets: banner, alpha: 0, delay: 1800, duration: 700, onComplete: () => banner.destroy()
    });
  }

  // ---------- Misión 2: asteroides, láser y escudos ----------
  spawnAsteroid() {
    const r = Phaser.Math.Between(16, 30);
    const x = Phaser.Math.Between(r + 10, GAME_W - r - 10);
    const y = PLAY_TOP + 24;

    // Forma irregular con polígono simple
    const n = Phaser.Math.Between(7, 10);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      const rad = r * Phaser.Math.FloatBetween(0.72, 1);
      pts.push(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }

    const shape = this.add.polygon(x, y, pts, 0x6b6258, 1).setDepth(3);
    shape.setStrokeStyle(2, 0xb3a895, 1);
    shape.alpha = 0;
    this.tweens.add({ targets: shape, alpha: 1, duration: 250 });

    this.asteroids.push({
      shape,
      r,
      dead: false,
      speed: Phaser.Math.Between(70, 110),
      spin: Phaser.Math.FloatBetween(-1.5, 1.5)
    });
  }

  fireLaser() {
    if (this.over || this.mission !== 2) return;
    const now = this.time.now;
    if (now - this.lastFire < LASER_COOLDOWN) return;
    this.lastFire = now;

    // Dirección hacia donde apunta la nave (0 = arriba)
    const dx = Math.sin(this.ship.rotation);
    const dy = -Math.cos(this.ship.rotation);
    this.bullets.push({
      x: this.ship.x + dx * 26,
      y: this.ship.y + dy * 26,
      dx,
      dy,
      dead: false,
      gfx: this.add.graphics().setDepth(4)
    });
  }

  destroyAsteroid(a, byLaser) {
    a.dead = true;
    this.explode(a.shape.x, a.shape.y, a.r);
    this.tweens.add({
      targets: a.shape, alpha: 0, scale: 1.3, duration: 200,
      onComplete: () => a.shape.destroy()
    });

    if (byLaser) {
      this.score += ASTEROID_POINTS;
      this.updateScore();
      this.popup(a.shape.x, a.shape.y, `+${ASTEROID_POINTS}`, '#9fffb0');
    }
  }

  // Asteroide que sale por abajo: se quita sin puntos ni daño
  removeAsteroid(a) {
    a.dead = true;
    a.shape.destroy();
  }

  hitShip(a) {
    this.destroyAsteroid(a, false);
    this.shields--;
    this.drawShields();
    this.invulnUntil = this.time.now + INVULN_MS;
    this.cameras.main.shake(250, 0.01);
    this.cameras.main.flash(200, 255, 60, 60);
    if (this.shields <= 0) this.gameOver();
  }

  explode(x, y, r) {
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const p = this.add.circle(x, y, 3, 0xffb07a, 1).setDepth(6);
      this.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * r * 1.6,
        y: y + Math.sin(ang) * r * 1.6,
        alpha: 0,
        scale: 0.2,
        duration: 450,
        onComplete: () => p.destroy()
      });
    }
  }

  popup(x, y, text, color) {
    const t = this.add.text(x, y, text, {
      fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color
    }).setOrigin(0.5).setDepth(25);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 700, onComplete: () => t.destroy() });
  }

  updateMission2(time, delta) {
    const dt = delta / 1000;

    // Generación de asteroides: más frecuentes con el tiempo
    if (!this.over) {
      this.elapsed += dt;
      this.spawnTimer -= delta;
      if (this.spawnTimer <= 0) {
        this.spawnAsteroid();
        this.spawnTimer = Math.max(450, 1200 - this.elapsed * 6);
      }
    }

    // Asteroides: caen y se desvían hacia la nave
    const speedBoost = Math.min(this.elapsed * 2, 70);
    this.asteroids.forEach((a) => {
      if (a.dead) return;
      const vx = Phaser.Math.Clamp((this.ship.x - a.shape.x) * 0.6, -100, 100);
      a.shape.x += vx * dt;
      a.shape.y += (a.speed + speedBoost) * dt;
      a.shape.rotation += a.spin * dt;

      if (a.shape.y > PLAY_BOTTOM + 30) {
        this.removeAsteroid(a);
      } else if (!this.over && time >= this.invulnUntil &&
        Phaser.Math.Distance.Between(this.ship.x, this.ship.y, a.shape.x, a.shape.y) < a.r * 0.8 + SHIP_HIT_RADIUS) {
        this.hitShip(a);
      }
    });

    // Láseres: avanzan y comprueban impactos
    this.bullets.forEach((b) => {
      if (b.dead) return;
      b.x += b.dx * LASER_SPEED * dt;
      b.y += b.dy * LASER_SPEED * dt;

      b.gfx.clear();
      b.gfx.lineStyle(8, 0xff5a7a, 0.3);
      b.gfx.lineBetween(b.x, b.y, b.x - b.dx * 16, b.y - b.dy * 16);
      b.gfx.lineStyle(3, 0xffd0dc, 1);
      b.gfx.lineBetween(b.x, b.y, b.x - b.dx * 16, b.y - b.dy * 16);

      if (b.x < 0 || b.x > GAME_W || b.y < 0 || b.y > GAME_H) {
        b.dead = true;
        b.gfx.destroy();
        return;
      }

      const hit = this.asteroids.find(a => !a.dead &&
        Phaser.Math.Distance.Between(b.x, b.y, a.shape.x, a.shape.y) < a.r);
      if (hit) {
        b.dead = true;
        b.gfx.destroy();
        this.destroyAsteroid(hit, true);
      }
    });

    this.bullets = this.bullets.filter(b => !b.dead);
    this.asteroids = this.asteroids.filter(a => !a.dead);
  }

  // ---------- Bucle principal ----------
  update(time, delta) {
    // Fondo en movimiento
    this.stars.forEach(s => {
      s.y += s.speed * (delta / 16);
      if (s.y > PLAY_BOTTOM) {
        s.y = 0;
        s.x = Phaser.Math.Between(0, GAME_W);
      }
    });

    // Movimiento suave hacia el destino
    this.ship.x += (this.targetX - this.ship.x) * 0.18;
    this.ship.y += (this.targetY - this.ship.y) * 0.18;
    this.ship.rotation += (this.targetRot - this.ship.rotation) * 0.2;

    // Llama del motor mientras se mueve
    const moving = Phaser.Math.Distance.Between(this.ship.x, this.ship.y, this.targetX, this.targetY) > 1.5;
    if (moving) this.flameTimer = 120;
    this.flameTimer -= delta;
    this.shipFlame.setVisible(this.flameTimer > 0);
    this.shipFlame.scaleY = 0.8 + Math.random() * 0.6;

    // Nave parpadeando tras recibir un impacto
    if (this.mission === 2) {
      const blinking = time < this.invulnUntil;
      this.ship.alpha = blinking && Math.floor(time / 100) % 2 === 0 ? 0.3 : 1;
      this.updateMission2(time, delta);
    }

    // Detección de anillos atravesados (misión 1)
    if (this.mission === 1 && !this.done) {
      this.rings.forEach(r => {
        if (r.collected) return;
        const d = Phaser.Math.Distance.Between(this.ship.x, this.ship.y, r.x, r.y);
        if (d < RING_HIT) this.collectRing(r);
      });
    }
  }

  collectRing(ring) {
    ring.collected = true;
    this.collected++;
    this.updateCounter();

    ring.pulse.stop();
    this.tweens.add({
      targets: ring.container,
      scale: 1.8,
      alpha: 0,
      duration: 450,
      ease: 'Quad.easeOut',
      onComplete: () => ring.container.destroy()
    });

    const plus = this.add.text(ring.x, ring.y - 30, '+1', {
      fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#9fffb0'
    }).setOrigin(0.5).setDepth(25);
    this.tweens.add({ targets: plus, y: ring.y - 70, alpha: 0, duration: 700, onComplete: () => plus.destroy() });

    if (this.collected >= RING_COUNT) {
      this.showCompletion();
    }
  }
}

// ---------- Pantalla de inicio: formulario del equipo ----------
let game = null;

function startGame(teamName, crew) {
  document.getElementById('start-screen').hidden = true;

  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-container',
    width: GAME_W,
    height: GAME_H,
    backgroundColor: '#03040c',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH
    },
    scene: [EspacioZScene]
  });

  // Datos del equipo y misión actual disponibles para la escena al crearse
  game.registry.set('teamName', teamName);
  game.registry.set('crew', crew);
  game.registry.set('mission', 1);
}

function readCrewForm(form) {
  const errors = [];
  const teamName = form.elements.teamName.value.trim();
  if (!teamName) errors.push('Escribe el nombre del equipo');

  const crew = [1, 2, 3].map((n) => {
    const name = form.elements[`name${n}`].value.trim();
    const role = form.elements[`role${n}`].value;
    const ageRaw = form.elements[`age${n}`].value.trim();
    const age = Number(ageRaw);
    const hometown = form.elements[`town${n}`].value.trim();

    if (!name) errors.push(`Tripulante ${n}: escribe el nombre`);
    if (!ROLES.includes(role)) errors.push(`Tripulante ${n}: elige un rol`);
    if (!ageRaw || !Number.isInteger(age) || age < 1 || age > 120) {
      errors.push(`Tripulante ${n}: escribe una edad válida (1-120)`);
    }
    if (!hometown) errors.push(`Tripulante ${n}: escribe la ciudad de origen`);

    return { name, role, age, hometown };
  });

  return { teamName, crew, errors };
}

function setupStartScreen() {
  const form = document.getElementById('start-form');
  const errorBox = document.getElementById('start-error');

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (game) return;

    const { teamName, crew, errors } = readCrewForm(form);
    if (errors.length > 0) {
      errorBox.textContent = errors.join('. ') + '.';
      return;
    }
    errorBox.textContent = '';
    startGame(teamName, crew);
  });
}

setupStartScreen();
