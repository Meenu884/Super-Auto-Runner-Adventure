/**
 * Hand-crafted Super Mario Run-inspired courses + Endless Remix chunk generator.
 * Logical coordinate space: 1280x720, standard ground top at y = 580.
 */
(function (global) {
  'use strict';

  const GROUND_Y = 580;

  function coinArc(startX, startY, count, spacingX, arcHeight, stepY = 0) {
    const items = [];
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0.5;
      const curve = Math.sin(t * Math.PI) * arcHeight;
      items.push({
        type: 'coin',
        x: Math.round(startX + i * spacingX),
        y: Math.round(startY - curve + i * stepY)
      });
    }
    return items;
  }

  function coinRow(startX, y, count, spacingX = 46) {
    const items = [];
    for (let i = 0; i < count; i++) {
      items.push({ type: 'coin', x: Math.round(startX + i * spacingX), y: Math.round(y) });
    }
    return items;
  }

  function buildCourse1() {
    const solids = [
      // Opening courtyard terrace
      { x: -200, y: GROUND_Y, w: 1250, h: 160, kind: 'ground' },
      // Gentle vault steps
      { x: 650, y: GROUND_Y - 46, w: 54, h: 46, kind: 'crate' },
      { x: 880, y: GROUND_Y - 46, w: 54, h: 46, kind: 'crate' },

      // First gap (170px) -> Courtyard island
      { x: 1220, y: GROUND_Y, w: 980, h: 160, kind: 'ground' },
      { x: 1520, y: 445, w: 220, h: 24, kind: 'platform', oneWay: true },
      { x: 1820, y: 365, w: 220, h: 24, kind: 'platform', oneWay: true },

      // Elevated marble terrace + secret upper awning
      { x: 2360, y: 530, w: 860, h: 210, kind: 'ground' },
      { x: 2680, y: 380, w: 260, h: 24, kind: 'platform', oneWay: true },
      { x: 2920, y: 530 - 50, w: 54, h: 50, kind: 'crate' },

      // Gap with lotus bridge platforms
      { x: 3380, y: 485, w: 170, h: 24, kind: 'platform', oneWay: true },
      { x: 3670, y: 425, w: 180, h: 24, kind: 'platform', oneWay: true },

      // Bunny garden stretch
      { x: 3980, y: GROUND_Y, w: 1120, h: 160, kind: 'ground' },
      { x: 4290, y: 420, w: 60, h: 52, kind: 'qblock', reward: 'bunny' },
      { x: 4480, y: 335, w: 300, h: 24, kind: 'platform', oneWay: true },

      // Cool shades finale stretch
      { x: 5260, y: GROUND_Y, w: 1350, h: 160, kind: 'ground' },
      { x: 5450, y: 430, w: 60, h: 52, kind: 'qblock', reward: 'shades' },
      { x: 5650, y: GROUND_Y - 52, w: 56, h: 52, kind: 'crate' },
      { x: 5760, y: GROUND_Y - 52, w: 56, h: 52, kind: 'crate' }
    ];

    const springs = [
      { x: 2110, y: GROUND_Y - 26, w: 56, h: 26, power: -1020 },
      { x: 4980, y: GROUND_Y - 26, w: 56, h: 26, power: -1020 }
    ];

    const enemies = [
      { type: 'slime', x: 1380, y: GROUND_Y - 38, minX: 1250, maxX: 1680, speed: 65 },
      { type: 'slime', x: 2740, y: 530 - 38, minX: 2560, maxX: 2880, speed: 70 },
      { type: 'spiky', x: 4660, y: GROUND_Y - 38 },
      { type: 'slime', x: 5890, y: GROUND_Y - 38, minX: 5820, maxX: 6040, speed: 75 }
    ];

    const collectibles = [
      ...coinRow(360, GROUND_Y - 46, 5, 48),
      ...coinArc(620, GROUND_Y - 88, 3, 46, 48),
      ...coinArc(1050, GROUND_Y - 75, 4, 52, 85),
      ...coinRow(1550, 405, 4, 48),
      ...coinRow(1855, 325, 3, 50),
      // Pink Coin 1: high above first pergola
      { type: 'pinkCoin', index: 1, x: 2015, y: 260 },
      ...coinArc(2140, 390, 5, 48, 120),
      // Pink Coin 2: upper awning
      { type: 'pinkCoin', index: 2, x: 2805, y: 315 },
      ...coinRow(2705, 490, 4, 48),
      ...coinArc(3395, 435, 3, 54, 45),
      // Pink Coin 3: high above second lotus bridge
      { type: 'pinkCoin', index: 3, x: 3760, y: 295 },
      ...coinRow(4510, 290, 5, 52),
      // Pink Coin 4: risky jump over spiky urchin
      { type: 'pinkCoin', index: 4, x: 4680, y: 460 },
      ...coinArc(5000, 370, 4, 54, 130),
      ...coinRow(5640, GROUND_Y - 125, 6, 48),
      // Pink Coin 5: final leap before victory arch
      { type: 'pinkCoin', index: 5, x: 6160, y: 375 }
    ];

    return {
      id: 'courtyard',
      number: '1-1',
      title: 'Hello... Courtyard',
      motto: 'Hello...',
      subtitle: 'Tap to hop, hold to leap, tap mid-air to twirl!',
      theme: 'courtyard',
      sticker: 'f0240cc5-c73a-449b-a9ba-aa491d1520df.webp',
      baseSpeed: 365,
      goalX: 6360,
      goalY: GROUND_Y,
      solids,
      springs,
      pads: [],
      enemies,
      collectibles
    };
  }

  function buildCourse2() {
    const solids = [
      { x: -200, y: GROUND_Y, w: 980, h: 160, kind: 'ground' },
      { x: 520, y: 440, w: 60, h: 52, kind: 'qblock', reward: 'coins' },

      // Lantern platform climb
      { x: 930, y: 500, w: 210, h: 24, kind: 'platform', oneWay: true },
      { x: 1240, y: 420, w: 210, h: 24, kind: 'platform', oneWay: true },
      { x: 1540, y: 345, w: 220, h: 24, kind: 'platform', oneWay: true },

      // Pause pad terrace & moving cloud bridge
      { x: 1890, y: 540, w: 540, h: 190, kind: 'ground' },
      { x: 2560, y: 470, w: 175, h: 24, kind: 'movingPlatform', oneWay: true, moveAxis: 'y', range: 85, speed: 2.1, phase: 0 },
      { x: 2870, y: 430, w: 175, h: 24, kind: 'movingPlatform', oneWay: true, moveAxis: 'y', range: 85, speed: 2.1, phase: 2.2 },

      // Cool Shades speed alley
      { x: 3200, y: GROUND_Y, w: 1380, h: 160, kind: 'ground' },
      { x: 3340, y: 435, w: 60, h: 52, kind: 'qblock', reward: 'shades' },
      { x: 3650, y: GROUND_Y - 52, w: 54, h: 52, kind: 'crate' },
      { x: 3706, y: GROUND_Y - 52, w: 54, h: 52, kind: 'crate' },
      { x: 3920, y: 395, w: 280, h: 24, kind: 'platform', oneWay: true },

      // Mid-air sky garden + Bunny buddy
      { x: 4750, y: 520, w: 720, h: 200, kind: 'ground' },
      { x: 4920, y: 375, w: 60, h: 52, kind: 'qblock', reward: 'bunny' },
      { x: 5620, y: 460, w: 220, h: 24, kind: 'movingPlatform', oneWay: true, moveAxis: 'x', range: 90, speed: 1.9, phase: 0.4 },
      { x: 5980, y: 380, w: 220, h: 24, kind: 'platform', oneWay: true },

      // Final sky bridge
      { x: 6340, y: GROUND_Y, w: 1450, h: 160, kind: 'ground' },
      { x: 6780, y: 430, w: 280, h: 24, kind: 'platform', oneWay: true }
    ];

    const pads = [
      { type: 'pausePad', x: 2270, y: 540 - 16, w: 96, h: 16 },
      { type: 'boostPad', x: 3470, y: GROUND_Y - 14, w: 120, h: 14 },
      { type: 'boostPad', x: 6520, y: GROUND_Y - 14, w: 120, h: 14 }
    ];

    const springs = [
      { x: 1660, y: 345 - 26, w: 54, h: 26, power: -900 },
      { x: 5340, y: 520 - 26, w: 56, h: 26, power: -1020 },
      { x: 7180, y: GROUND_Y - 26, w: 56, h: 26, power: -1050 }
    ];

    const enemies = [
      { type: 'slime', x: 2040, y: 540 - 38, minX: 1930, maxX: 2220, speed: 75 },
      { type: 'spiky', x: 3820, y: GROUND_Y - 38 },
      { type: 'spiky', x: 4040, y: GROUND_Y - 38 },
      { type: 'slime', x: 4220, y: GROUND_Y - 38, minX: 4120, maxX: 4460, speed: 85 },
      { type: 'crow', x: 4650, y: 340, baseY: 340, amp: 45, speed: 2.4 },
      { type: 'crow', x: 6250, y: 310, baseY: 310, amp: 50, speed: 2.7 },
      { type: 'slime', x: 6940, y: GROUND_Y - 38, minX: 6780, maxX: 7090, speed: 95 }
    ];

    const collectibles = [
      ...coinRow(300, GROUND_Y - 46, 4, 46),
      ...coinRow(955, 455, 3, 50),
      ...coinRow(1265, 375, 3, 50),
      // Pink Coin 1: high lantern peak
      { type: 'pinkCoin', index: 1, x: 1645, y: 245 },
      ...coinArc(2580, 390, 3, 54, 40),
      // Pink Coin 2: above moving cloud 2
      { type: 'pinkCoin', index: 2, x: 2955, y: 265 },
      ...coinRow(3560, GROUND_Y - 105, 6, 48),
      // Pink Coin 3: upper shelf over spiky pair
      { type: 'pinkCoin', index: 3, x: 4060, y: 330 },
      ...coinRow(4980, 470, 5, 48),
      // Pink Coin 4: spring vault above moving bridge
      { type: 'pinkCoin', index: 4, x: 5475, y: 245 },
      ...coinRow(6000, 335, 4, 48),
      ...coinRow(6810, 385, 5, 48),
      // Pink Coin 5: sky leap off final spring
      { type: 'pinkCoin', index: 5, x: 7345, y: 260 },
      { type: 'crown', x: 7450, y: 310 }
    ];

    return {
      id: 'lanterns',
      number: '1-2',
      title: 'Dream Big... Lanterns',
      motto: 'Dream Big...',
      subtitle: 'Use Pause Pads to time moving clouds & grab Cool Shades!',
      theme: 'lanterns',
      sticker: '7902aff1-04cd-4930-98cb-d5218ac69970.webp',
      baseSpeed: 395,
      goalX: 7580,
      goalY: GROUND_Y,
      solids,
      springs,
      pads,
      enemies,
      collectibles
    };
  }

  function buildCourse3() {
    const solids = [
      { x: -200, y: GROUND_Y, w: 940, h: 160, kind: 'ground' },
      { x: 470, y: 430, w: 60, h: 52, kind: 'qblock', reward: 'bunny' },

      // Palace Wall-Kick Tower! Left wall + Right wall chimney
      { x: 920, y: 540, w: 720, h: 180, kind: 'ground' },
      { x: 1380, y: 280, w: 58, h: 260, kind: 'wall' },
      { x: 1170, y: 170, w: 58, h: 250, kind: 'wall' },
      { x: 1438, y: 280, w: 280, h: 260, kind: 'ground' }, // upper palace roof!

      // Rooftop sprint + gap
      { x: 1890, y: 350, w: 260, h: 24, kind: 'platform', oneWay: true },
      { x: 2290, y: 420, w: 240, h: 24, kind: 'movingPlatform', oneWay: true, moveAxis: 'y', range: 90, speed: 2.3, phase: 1.0 },

      // Moonlit Bridge with Shades + Boost
      { x: 2700, y: GROUND_Y, w: 1580, h: 160, kind: 'ground' },
      { x: 2860, y: 430, w: 60, h: 52, kind: 'qblock', reward: 'shades' },
      { x: 3250, y: GROUND_Y - 52, w: 54, h: 52, kind: 'crate' },
      { x: 3306, y: GROUND_Y - 52, w: 54, h: 52, kind: 'crate' },
      { x: 3362, y: GROUND_Y - 104, w: 54, h: 104, kind: 'wall' },

      // Floating archways
      { x: 4460, y: 490, w: 200, h: 24, kind: 'platform', oneWay: true },
      { x: 4820, y: 410, w: 200, h: 24, kind: 'platform', oneWay: true },
      { x: 5180, y: 340, w: 240, h: 24, kind: 'platform', oneWay: true },

      // Lower & upper palace split
      { x: 5580, y: GROUND_Y, w: 1120, h: 160, kind: 'ground' },
      { x: 5820, y: 400, w: 540, h: 24, kind: 'platform', oneWay: true },
      { x: 6880, y: 460, w: 210, h: 24, kind: 'movingPlatform', oneWay: true, moveAxis: 'x', range: 110, speed: 2.1, phase: 0 },

      // Grand Finale Courtyard
      { x: 7260, y: GROUND_Y, w: 1500, h: 160, kind: 'ground' },
      { x: 7660, y: GROUND_Y - 50, w: 56, h: 50, kind: 'crate' },
      { x: 7940, y: 430, w: 220, h: 24, kind: 'platform', oneWay: true }
    ];

    const pads = [
      { type: 'boostPad', x: 3000, y: GROUND_Y - 14, w: 130, h: 14 },
      { type: 'pausePad', x: 6530, y: GROUND_Y - 16, w: 96, h: 16 },
      { type: 'boostPad', x: 7420, y: GROUND_Y - 14, w: 130, h: 14 }
    ];

    const springs = [
      { x: 640, y: GROUND_Y - 26, w: 56, h: 26, power: -1020 },
      { x: 4160, y: GROUND_Y - 26, w: 56, h: 26, power: -1060 },
      { x: 5640, y: GROUND_Y - 26, w: 56, h: 26, power: -960 },
      { x: 8220, y: GROUND_Y - 26, w: 56, h: 26, power: -1080 }
    ];

    const enemies = [
      { type: 'slime', x: 1080, y: 540 - 38, minX: 960, maxX: 1320, speed: 85 },
      { type: 'crow', x: 1800, y: 240, baseY: 240, amp: 45, speed: 2.6 },
      { type: 'spiky', x: 3550, y: GROUND_Y - 38 },
      { type: 'spiky', x: 3740, y: GROUND_Y - 38 },
      { type: 'slime', x: 3920, y: GROUND_Y - 38, minX: 3820, maxX: 4100, speed: 100 },
      { type: 'crow', x: 4720, y: 310, baseY: 310, amp: 55, speed: 2.8 },
      { type: 'slime', x: 6040, y: GROUND_Y - 38, minX: 5760, maxX: 6420, speed: 105 },
      { type: 'spiky', x: 6180, y: 400 - 38 },
      { type: 'crow', x: 7160, y: 320, baseY: 320, amp: 55, speed: 2.9 },
      { type: 'spiky', x: 7820, y: GROUND_Y - 38 }
    ];

    const collectibles = [
      ...coinRow(240, GROUND_Y - 46, 5, 46),
      ...coinArc(660, 410, 4, 48, 120),
      // Pink Coin 1: reward inside the wall-jump tower roof!
      { type: 'pinkCoin', index: 1, x: 1555, y: 215 },
      ...coinRow(1485, 230, 4, 52),
      ...coinRow(1920, 305, 4, 48),
      // Pink Coin 2: above moving twilight platform
      { type: 'pinkCoin', index: 2, x: 2410, y: 240 },
      ...coinRow(3120, GROUND_Y - 125, 6, 48),
      // Pink Coin 3: high leap over twin spiky traps
      { type: 'pinkCoin', index: 3, x: 3645, y: 405 },
      ...coinRow(4485, 445, 3, 50),
      ...coinRow(4845, 365, 3, 50),
      // Pink Coin 4: top of floating archway
      { type: 'pinkCoin', index: 4, x: 5300, y: 235 },
      ...coinRow(5890, 350, 5, 52),
      { type: 'crown', x: 6180, y: 295 },
      ...coinRow(7540, GROUND_Y - 95, 5, 48),
      // Pink Coin 5: high crown leap before palace gate
      { type: 'pinkCoin', index: 5, x: 8360, y: 235 },
      { type: 'crown', x: 8050, y: 370 }
    ];

    return {
      id: 'palace',
      number: '1-3',
      title: 'Stay Cool... Moon Palace',
      motto: 'Stay Cool',
      subtitle: 'Wall-kick palace towers & ride moonlight boosts!',
      theme: 'palace',
      sticker: '61023159-4f7c-4024-944b-8ed2354a9856.webp',
      baseSpeed: 425,
      goalX: 8560,
      goalY: GROUND_Y,
      solids,
      springs,
      pads,
      enemies,
      collectibles
    };
  }

  function buildEndlessBase() {
    return {
      id: 'endless',
      number: '★',
      title: 'You Got This! Remix',
      motto: 'You Got This!',
      subtitle: 'Infinite procedural dream run — chase your highest crown score!',
      theme: 'courtyard',
      sticker: 'ce6cf223-fe4e-4215-9499-3a8154c639ec.webp',
      baseSpeed: 385,
      endless: true,
      goalX: Infinity,
      goalY: GROUND_Y,
      solids: [
        { x: -200, y: GROUND_Y, w: 1200, h: 160, kind: 'ground' },
        { x: 650, y: 440, w: 60, h: 52, kind: 'qblock', reward: 'bunny' }
      ],
      springs: [],
      pads: [],
      enemies: [],
      collectibles: coinRow(340, GROUND_Y - 46, 5, 48)
    };
  }

  /**
   * Appends a curated endless segment starting at `startX`, returning new endX.
   */
  function appendEndlessChunk(level, startX, chunkIndex) {
    const pattern = chunkIndex % 6;
    let width = 960;

    if (pattern === 0) {
      width = 960;
      level.solids.push({ x: startX, y: GROUND_Y, w: 960, h: 160, kind: 'ground' });
      level.solids.push({ x: startX + 280, y: GROUND_Y - 50, w: 54, h: 50, kind: 'crate' });
      level.solids.push({ x: startX + 540, y: 410, w: 220, h: 24, kind: 'platform', oneWay: true });
      level.enemies.push({ type: 'slime', x: startX + 620, y: GROUND_Y - 38, minX: startX + 460, maxX: startX + 860, speed: 85 });
      level.collectibles.push(...coinArc(startX + 250, GROUND_Y - 95, 4, 48, 60));
      level.collectibles.push(...coinRow(startX + 575, 365, 3, 50));
    } else if (pattern === 1) {
      width = 1040;
      level.solids.push({ x: startX, y: GROUND_Y, w: 320, h: 160, kind: 'ground' });
      level.solids.push({ x: startX + 450, y: 475, w: 200, h: 24, kind: 'platform', oneWay: true });
      level.solids.push({ x: startX + 760, y: GROUND_Y, w: 280, h: 160, kind: 'ground' });
      level.springs.push({ x: startX + 220, y: GROUND_Y - 26, w: 56, h: 26, power: -980 });
      level.enemies.push({ type: 'crow', x: startX + 660, y: 310, baseY: 310, amp: 45, speed: 2.5 });
      level.collectibles.push(...coinArc(startX + 260, 390, 5, 56, 120));
      level.collectibles.push({ type: 'crown', x: startX + 550, y: 320 });
    } else if (pattern === 2) {
      width = 1120;
      level.solids.push({ x: startX, y: GROUND_Y, w: 1120, h: 160, kind: 'ground' });
      level.solids.push({ x: startX + 190, y: 425, w: 60, h: 52, kind: 'qblock', reward: chunkIndex % 2 === 0 ? 'shades' : 'bunny' });
      level.pads.push({ type: 'boostPad', x: startX + 320, y: GROUND_Y - 14, w: 120, h: 14 });
      level.solids.push({ x: startX + 560, y: GROUND_Y - 52, w: 54, h: 52, kind: 'crate' });
      level.enemies.push({ type: 'spiky', x: startX + 790, y: GROUND_Y - 38 });
      level.collectibles.push(...coinRow(startX + 450, GROUND_Y - 90, 6, 48));
    } else if (pattern === 3) {
      width = 980;
      level.solids.push({ x: startX, y: 530, w: 300, h: 200, kind: 'ground' });
      level.solids.push({ x: startX + 420, y: 440, w: 190, h: 24, kind: 'movingPlatform', oneWay: true, moveAxis: 'y', range: 75, speed: 2.2, phase: chunkIndex });
      level.solids.push({ x: startX + 720, y: GROUND_Y, w: 260, h: 160, kind: 'ground' });
      level.pads.push({ type: 'pausePad', x: startX + 180, y: 530 - 16, w: 92, h: 16 });
      level.collectibles.push(...coinRow(startX + 450, 360, 3, 50));
      level.collectibles.push({ type: 'pinkCoin', index: (chunkIndex % 5) + 1, x: startX + 515, y: 270 });
    } else if (pattern === 4) {
      width = 1080;
      level.solids.push({ x: startX, y: GROUND_Y, w: 520, h: 160, kind: 'ground' });
      level.solids.push({ x: startX + 460, y: 310, w: 58, h: 270, kind: 'wall' });
      level.solids.push({ x: startX + 200, y: 200, w: 58, h: 240, kind: 'wall' });
      level.solids.push({ x: startX + 518, y: 310, w: 280, h: 270, kind: 'ground' });
      level.solids.push({ x: startX + 860, y: GROUND_Y, w: 220, h: 160, kind: 'ground' });
      level.collectibles.push(...coinRow(startX + 560, 260, 4, 52));
      level.collectibles.push({ type: 'crown', x: startX + 720, y: 250 });
    } else {
      width = 1020;
      level.solids.push({ x: startX, y: GROUND_Y, w: 1020, h: 160, kind: 'ground' });
      level.enemies.push({ type: 'spiky', x: startX + 340, y: GROUND_Y - 38 });
      level.enemies.push({ type: 'slime', x: startX + 640, y: GROUND_Y - 38, minX: startX + 460, maxX: startX + 860, speed: 95 });
      level.solids.push({ x: startX + 440, y: 390, w: 240, h: 24, kind: 'platform', oneWay: true });
      level.collectibles.push(...coinRow(startX + 465, 345, 4, 50));
      level.collectibles.push(...coinRow(startX + 760, GROUND_Y - 46, 3, 46));
    }

    return startX + width;
  }

  function createCourse(index) {
    if (index === 0) return buildCourse1();
    if (index === 1) return buildCourse2();
    if (index === 2) return buildCourse3();
    return buildEndlessBase();
  }

  global.DreamRun = global.DreamRun || {};
  global.DreamRun.GROUND_Y = GROUND_Y;
  global.DreamRun.COURSES = [
    { id: 'courtyard', number: '1-1', title: 'Hello... Courtyard', motto: 'Hello...', theme: 'courtyard', sticker: 'f0240cc5-c73a-449b-a9ba-aa491d1520df.webp' },
    { id: 'lanterns', number: '1-2', title: 'Dream Big... Lanterns', motto: 'Dream Big...', theme: 'lanterns', sticker: '7902aff1-04cd-4930-98cb-d5218ac69970.webp' },
    { id: 'palace', number: '1-3', title: 'Stay Cool... Moon Palace', motto: 'Stay Cool', theme: 'palace', sticker: '61023159-4f7c-4024-944b-8ed2354a9856.webp' },
    { id: 'endless', number: '★', title: 'You Got This! Remix', motto: 'You Got This!', theme: 'courtyard', sticker: 'ce6cf223-fe4e-4215-9499-3a8154c639ec.webp', endless: true }
  ];
  global.DreamRun.createCourse = createCourse;
  global.DreamRun.appendEndlessChunk = appendEndlessChunk;
})(window);
