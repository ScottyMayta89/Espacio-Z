// Espacio Z - juego de entrenamiento espacial (Phaser 3)
// Sin teclas de flecha: todo se controla con los botones de la parte inferior.

const GAME_W = 800;
const GAME_H = 600;
const PLAY_TOP = 0;
const PLAY_BOTTOM = 468;      // zona de vuelo
const STEP = 70;              // distancia por clic
const SHIP_MARGIN = 40;
const RING_COUNT = 5;
const RING_RADIUS = 38;
const RING_HIT = 36;          // distancia del centro de la nave para atravesar el anillo
const COLOR_CYAN = 0x66e0ff;
const FONT = 'Arial, Helvetica, sans-serif';

// Palabras en español, significado en inglés y acción asociada
const COMMANDS = [
  { es: 'arriba',    en: 'up',     action: 'up' },
  { es: 'abajo',     en: 'down',   action: 'down' },
  { es: 'izquierda', en: 'left',   action: 'left' },
  { es: 'derecha',   en: 'right',  action: 'right' },
  { es: 'gira',      en: 'turn',   action: 'turn' }
];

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
    this.done = false;
    this.collected = 0;
    this.rings = [];

    this.createBackground();
    this.createShip();
    this.createRings();
    this.createHud();
    this.createButtons();
    this.createCompletionUI();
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

  // ---------- Anillos brillantes ----------
  createRings() {
    const placed = [];
    let attempts = 0;
    while (placed.length < RING_COUNT && attempts < 5000) {
      attempts++;
      const x = Phaser.Math.Between(70, GAME_W - 70);
      const y = Phaser.Math.Between(70, PLAY_BOTTOM - 70);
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
    this.counterText = this.add.text(16, 12, '', {
      fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff'
    }).setDepth(20);
    this.updateCounter();

    this.add.text(GAME_W / 2, 14, 'Vuela a través de los 5 anillos brillantes', {
      fontFamily: FONT, fontSize: '16px', color: '#9fd8ff'
    }).setOrigin(0.5, 0).setDepth(20);
  }

  updateCounter() {
    this.counterText.setText(`Anillos: ${this.collected} / ${RING_COUNT}`);
  }

  // ---------- Botones inferiores ----------
  createButtons() {
    const count = COMMANDS.length;
    const gap = 10;
    const btnW = (GAME_W - gap * (count + 1)) / count;
    const btnH = 100;
    const btnY = 530;

    // Orden aleatorio cada vez que comienza el juego
    const order = shuffle(COMMANDS);

    order.forEach((cmd, i) => {
      const x = gap + btnW / 2 + i * (btnW + gap);
      const container = this.add.container(x, btnY).setDepth(30);

      const bg = this.add.graphics();
      const drawBg = (fill, alpha) => {
        bg.clear();
        bg.fillStyle(fill, alpha);
        bg.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 16);
        bg.lineStyle(3, COLOR_CYAN, 1);
        bg.strokeRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 16);
      };
      drawBg(0x12224a, 0.95);

      const esText = this.add.text(0, -12, cmd.es, {
        fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: '#ffffff'
      }).setOrigin(0.5);

      const enText = this.add.text(0, 24, cmd.en, {
        fontFamily: FONT, fontSize: '14px', color: '#9fd8ff'
      }).setOrigin(0.5);

      container.add([bg, esText, enText]);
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

  // ---------- Pantalla de entrenamiento completo ----------
  createCompletionUI() {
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
  }

  showCompletion() {
    this.done = true;
    [this.completeTitle, this.completeSub].forEach(t => t.setVisible(true));
    this.replayBtn.setVisible(true);
    this.tweens.add({ targets: [this.completeTitle, this.completeSub], alpha: 1, duration: 600 });
    this.tweens.add({
      targets: this.completeTitle, scale: { from: 0.6, to: 1 }, duration: 600, ease: 'Back.easeOut'
    });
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

    // Detección de anillos atravesados
    if (!this.done) {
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

new Phaser.Game({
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
