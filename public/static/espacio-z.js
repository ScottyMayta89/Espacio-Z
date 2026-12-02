// Espacio Z - juego de entrenamiento espacial (Phaser 3)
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

// Palabras en español, significado en inglés y acción asociada
const COMMANDS = [
  { es: 'arriba',    en: 'up',     action: 'up' },
  { es: 'abajo',     en: 'down',   action: 'down' },
  { es: 'izquierda', en: 'left',   action: 'left' },
  { es: 'derecha',   en: 'right',  action: 'right' },
  { es: 'gira',      en: 'turn',   action: 'turn' }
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
    this.done = false;
    this.collected = 0;
    this.rings = [];

    this.createBackground();
    this.createCrewCards();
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

  // ---------- Anillos brillantes ----------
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

    this.counterText = this.add.text(16, hudY, '', {
      fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff'
    }).setDepth(20);
    this.updateCounter();

    this.add.text(GAME_W / 2, hudY + 4, 'Vuela a través de los 5 anillos brillantes', {
      fontFamily: FONT, fontSize: '15px', color: '#9fd8ff'
    }).setOrigin(0.5, 0).setDepth(20);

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

  // Datos del equipo disponibles para la escena al crearse
  game.registry.set('teamName', teamName);
  game.registry.set('crew', crew);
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
