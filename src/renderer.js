/**
 * Canvas 2D renderer: parallax backdrops, procedural platforms/enemies/items,
 * sprite animation with squash-stretch, Bunny Buddy companion, particles, and FX.
 */
(function (global) {
  'use strict';

  const THEMES = {
    courtyard: {
      skyTop: '#fde8f3',
      skyMid: '#e1f2fd',
      skyBot: '#fff9eb',
      sunColor: 'rgba(255, 224, 130, 0.72)',
      hillFar: '#d4c5ec',
      hillMid: '#b6d8eb',
      palaceSilhouette: 'rgba(130, 152, 206, 0.34)',
      groundTop: '#0d7a9c',
      groundTrim: '#ffe07d',
      groundBody: '#f4e6d8',
      groundGrid: '#e3cbb5',
      crateFill: '#d99152',
      crateStroke: '#7f4419',
      wallFill: '#0c5e7b',
      wallAccent: '#86d9ef',
      ambientPetals: true,
      stars: false,
      lanterns: false
    },
    lanterns: {
      skyTop: '#563973',
      skyMid: '#d47c9c',
      skyBot: '#ffe2a8',
      sunColor: 'rgba(255, 208, 128, 0.68)',
      hillFar: '#7d5b8c',
      hillMid: '#9c6788',
      palaceSilhouette: 'rgba(78, 43, 94, 0.35)',
      groundTop: '#c4457b',
      groundTrim: '#ffd166',
      groundBody: '#f0d5be',
      groundGrid: '#d7b296',
      crateFill: '#c97a49',
      crateStroke: '#6d3518',
      wallFill: '#7f3564',
      wallAccent: '#ffb4d2',
      ambientPetals: false,
      stars: true,
      lanterns: true
    },
    palace: {
      skyTop: '#13163b',
      skyMid: '#242964',
      skyBot: '#4c327a',
      sunColor: 'rgba(255, 245, 204, 0.85)',
      hillFar: '#27295d',
      hillMid: '#313775',
      palaceSilhouette: 'rgba(14, 16, 48, 0.55)',
      groundTop: '#0a6b8a',
      groundTrim: '#a8ecff',
      groundBody: '#273157',
      groundGrid: '#38467a',
      crateFill: '#7e579b',
      crateStroke: '#382150',
      wallFill: '#183766',
      wallAccent: '#7ae2ff',
      ambientPetals: false,
      stars: true,
      lanterns: false
    }
  };

  class SpriteAtlas {
    constructor() {
      this.images = {};
      this.ready = false;
    }

    load(manifest) {
      const entries = Object.entries(manifest);
      let loaded = 0;
      return new Promise((resolve) => {
        if (entries.length === 0) {
          this.ready = true;
          resolve(this);
          return;
        }
        entries.forEach(([key, src]) => {
          const img = new Image();
          img.onload = () => {
            this.images[key] = img;
            loaded += 1;
            if (loaded >= entries.length) {
              this.ready = true;
              resolve(this);
            }
          };
          img.onerror = () => {
            loaded += 1;
            if (loaded >= entries.length) {
              this.ready = true;
              resolve(this);
            }
          };
          img.src = src;
        });
      });
    }

    get(key) {
      return this.images[key] || null;
    }
  }

  class GameRenderer {
    constructor(canvas, atlas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.atlas = atlas;
      this.width = 1280;
      this.height = 720;
      this.reducedMotion = false;
    }

    setReducedMotion(val) {
      this.reducedMotion = Boolean(val);
    }

    drawSpriteCentered(img, cx, bottomY, targetH, scaleX = 1, scaleY = 1, rotation = 0) {
      if (!img || !img.complete || img.naturalWidth === 0) return false;
      const aspect = img.naturalWidth / img.naturalHeight;
      const drawH = targetH;
      const drawW = drawH * aspect;
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(cx, bottomY);
      if (rotation) ctx.rotate(rotation);
      ctx.scale(scaleX, scaleY);
      ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
      ctx.restore();
      return true;
    }

    render(state) {
      const ctx = this.ctx;
      const theme = THEMES[state.level.theme] || THEMES.courtyard;
      const camX = state.cameraX;
      const t = state.time;

      ctx.save();
      if (state.shakeTimer > 0 && !this.reducedMotion) {
        const mag = Math.min(8, state.shakeTimer * 28);
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      this.drawBackdrop(theme, camX, t);

      ctx.save();
      ctx.translate(-camX, 0);

      // Draw goal arch behind player
      if (Number.isFinite(state.level.goalX)) {
        this.drawGoal(state.level.goalX, state.level.goalY, state.goalReached, t);
      }

      // Solids & platforms
      for (const s of state.level.solids) {
        const sx = s.currentX !== undefined ? s.currentX : s.x;
        const sy = s.currentY !== undefined ? s.currentY : s.y;
        if (sx + s.w < camX - 120 || sx > camX + this.width + 120) continue;
        this.drawSolid(s, sx, sy, theme, t);
      }

      // Pads
      for (const p of state.level.pads) {
        if (p.x + p.w < camX - 80 || p.x > camX + this.width + 80) continue;
        this.drawPad(p, state.player.pauseTimer, t);
      }

      // Springs
      for (const sp of state.level.springs) {
        if (sp.x + sp.w < camX - 80 || sp.x > camX + this.width + 80) continue;
        this.drawSpring(sp, t);
      }

      // Collectibles
      for (const item of state.level.collectibles) {
        if (item.collected) continue;
        if (item.x < camX - 80 || item.x > camX + this.width + 80) continue;
        this.drawCollectible(item, t);
      }

      // Spawned power-ups
      for (const pwr of state.powerups) {
        if (pwr.collected) continue;
        this.drawPowerup(pwr, t);
      }

      // Enemies
      for (const en of state.level.enemies) {
        if (en.defeated) continue;
        if (en.x < camX - 100 || en.x > camX + this.width + 100) continue;
        this.drawEnemy(en, t);
      }

      // Bunny Buddy companion
      if (state.player.hasBunny) {
        this.drawBunnyCompanion(state.bunny, t);
      }

      // Player character
      this.drawPlayer(state.player, t);

      // Particles & floating texts
      this.drawParticles(state.particles);
      this.drawFloatingTexts(state.popups);

      ctx.restore();
      ctx.restore();
    }

    drawBackdrop(theme, camX, t) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, theme.skyTop);
      grad.addColorStop(0.55, theme.skyMid);
      grad.addColorStop(1, theme.skyBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Stars for twilight / moonlit themes
      if (theme.stars) {
        ctx.fillStyle = 'rgba(255, 250, 224, 0.85)';
        for (let i = 0; i < 36; i++) {
          const sx = ((i * 197 - camX * 0.04) % (w + 40) + w + 40) % (w + 40) - 20;
          const sy = 36 + ((i * 89) % 240);
          const twinkle = 0.5 + 0.5 * Math.sin(t * 2.5 + i);
          ctx.globalAlpha = 0.35 + twinkle * 0.65;
          ctx.beginPath();
          ctx.arc(sx, sy, (i % 3) + 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Sun or Moon
      const celestialX = w * 0.82 - (camX * 0.015) % 160;
      const celestialY = 128;
      ctx.fillStyle = theme.sunColor;
      ctx.beginPath();
      ctx.arc(celestialX, celestialY, 54, 0, Math.PI * 2);
      ctx.fill();

      // Soft drifting clouds
      ctx.fillStyle = theme.stars ? 'rgba(220, 214, 255, 0.14)' : 'rgba(255, 255, 255, 0.72)';
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 310 - camX * 0.08 + t * 8) % (w + 260) + (w + 260)) % (w + 260) - 130;
        const cy = 92 + (i % 3) * 58;
        this.drawCloud(cx, cy, 0.85 + (i % 2) * 0.28);
      }

      // Sky lanterns for 1-2
      if (theme.lanterns) {
        for (let i = 0; i < 12; i++) {
          const lx = ((i * 155 - camX * 0.14) % (w + 120) + w + 120) % (w + 120) - 60;
          const ly = ((360 - t * 14 - i * 42) % 340 + 340) % 340 + 40;
          ctx.save();
          ctx.fillStyle = 'rgba(255, 198, 108, 0.85)';
          ctx.shadowColor = '#ffb703';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.roundRect(lx - 11, ly - 15, 22, 28, 7);
          ctx.fill();
          ctx.restore();
        }
      }

      // Distant hills & royal palace domes
      this.drawPalaceHorizon(theme.palaceSilhouette, camX * 0.16, 445);
      this.drawHills(theme.hillFar, camX * 0.22, 505, 48, 0.0045);
      this.drawHills(theme.hillMid, camX * 0.36, 545, 34, 0.007);

      // Ambient floating blossom petals in courtyard
      if (theme.ambientPetals && !this.reducedMotion) {
        ctx.fillStyle = 'rgba(255, 175, 210, 0.75)';
        for (let i = 0; i < 14; i++) {
          const px = ((i * 145 - camX * 0.45 - t * 38) % (w + 60) + w + 60) % (w + 60) - 30;
          const py = ((i * 73 + t * 28) % 540);
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(t * 1.4 + i);
          ctx.beginPath();
          ctx.ellipse(0, 0, 6, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    drawCloud(x, y, scale) {
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.arc(28, -8, 32, 0, Math.PI * 2);
      ctx.arc(62, 0, 24, 0, Math.PI * 2);
      ctx.arc(30, 10, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawPalaceHorizon(color, offset, baseY) {
      const ctx = this.ctx;
      ctx.fillStyle = color;
      const step = 360;
      const start = Math.floor(offset / step) - 1;
      for (let idx = start; idx < start + 6; idx++) {
        const x = idx * step - offset;
        ctx.fillRect(x + 40, baseY - 60, 130, 160);
        ctx.beginPath();
        ctx.arc(x + 105, baseY - 60, 44, Math.PI, 0);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x + 105, baseY - 122);
        ctx.lineTo(x + 97, baseY - 100);
        ctx.lineTo(x + 113, baseY - 100);
        ctx.closePath();
        ctx.fill();

        ctx.fillRect(x + 215, baseY - 40, 82, 140);
        ctx.beginPath();
        ctx.arc(x + 256, baseY - 40, 28, Math.PI, 0);
        ctx.fill();
      }
    }

    drawHills(color, offset, baseY, amp, freq) {
      const ctx = this.ctx;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, this.height);
      for (let x = 0; x <= this.width; x += 32) {
        const wx = x + offset;
        const y = baseY - Math.abs(Math.sin(wx * freq)) * amp - Math.cos(wx * freq * 0.5) * 14;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(this.width, this.height);
      ctx.closePath();
      ctx.fill();
    }

    drawSolid(s, x, y, theme, t) {
      const ctx = this.ctx;

      if (s.kind === 'ground') {
        ctx.fillStyle = theme.groundBody;
        ctx.fillRect(x, y, s.w, s.h);

        // Decorative tile lines
        ctx.strokeStyle = theme.groundGrid;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let gx = x + 48; gx < x + s.w; gx += 48) {
          ctx.moveTo(gx, y + 22);
          ctx.lineTo(gx, y + s.h);
        }
        ctx.stroke();

        // Peacock royal carpet trim along top edge
        ctx.fillStyle = theme.groundTop;
        ctx.beginPath();
        ctx.roundRect(x, y, s.w, 22, [8, 8, 0, 0]);
        ctx.fill();

        ctx.fillStyle = theme.groundTrim;
        for (let fx = x + 22; fx < x + s.w - 14; fx += 44) {
          ctx.beginPath();
          ctx.arc(fx, y + 11, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (s.kind === 'platform' || s.kind === 'movingPlatform') {
        ctx.save();
        ctx.fillStyle = s.kind === 'movingPlatform' ? '#e84b8a' : '#0b789a';
        ctx.beginPath();
        ctx.roundRect(x, y, s.w, s.h, 12);
        ctx.fill();
        ctx.strokeStyle = '#ffe07d';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Little filigree dots
        ctx.fillStyle = '#fff5cc';
        for (let dx = x + 20; dx < x + s.w - 14; dx += 28) {
          ctx.beginPath();
          ctx.arc(dx, y + s.h / 2, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (s.kind === 'crate') {
        if (s.broken) return;
        ctx.save();
        ctx.fillStyle = theme.crateFill;
        ctx.strokeStyle = theme.crateStroke;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x, y, s.w, s.h, 8);
        ctx.fill();
        ctx.stroke();
        // Cross brace
        ctx.beginPath();
        ctx.moveTo(x + 8, y + 8);
        ctx.lineTo(x + s.w - 8, y + s.h - 8);
        ctx.moveTo(x + s.w - 8, y + 8);
        ctx.lineTo(x + 8, y + s.h - 8);
        ctx.stroke();
        ctx.restore();
      } else if (s.kind === 'wall') {
        ctx.save();
        ctx.fillStyle = theme.wallFill;
        ctx.beginPath();
        ctx.roundRect(x, y, s.w, s.h, 10);
        ctx.fill();
        ctx.strokeStyle = theme.wallAccent;
        ctx.lineWidth = 3;
        ctx.stroke();
        // Wall-kick arrow indicator
        ctx.fillStyle = theme.wallAccent;
        for (let wy = y + 36; wy < y + s.h - 24; wy += 48) {
          ctx.beginPath();
          ctx.arc(x + s.w / 2, wy, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (s.kind === 'qblock') {
        const bounceOffset = s.bumpTimer > 0 ? -Math.sin((s.bumpTimer / 0.2) * Math.PI) * 12 : 0;
        const dy = y + bounceOffset;
        ctx.save();
        ctx.fillStyle = s.used ? '#a698ad' : '#f7b733';
        ctx.strokeStyle = s.used ? '#6d6274' : '#9c5209';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x, dy, s.w, s.h, 10);
        ctx.fill();
        ctx.stroke();
        if (!s.used) {
          const pulse = 1 + 0.08 * Math.sin(t * 5);
          ctx.translate(x + s.w / 2, dy + s.h / 2);
          ctx.scale(pulse, pulse);
          ctx.fillStyle = '#fff9db';
          ctx.font = 'bold 28px Trebuchet MS, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', 0, 2);
        }
        ctx.restore();
      }
    }

    drawPad(pad, pauseTimer, t) {
      const ctx = this.ctx;
      ctx.save();
      if (pad.type === 'pausePad') {
        ctx.fillStyle = '#e84b8a';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(pad.x, pad.y, pad.w, pad.h, 8);
        ctx.fill();
        ctx.stroke();

        // Pause bars above pad
        ctx.fillStyle = 'rgba(232, 75, 138, 0.9)';
        ctx.beginPath();
        ctx.arc(pad.x + pad.w / 2, pad.y - 24, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(pad.x + pad.w / 2 - 6, pad.y - 31, 4, 14);
        ctx.fillRect(pad.x + pad.w / 2 + 2, pad.y - 31, 4, 14);

        if (pauseTimer > 0 && pad.active) {
          ctx.strokeStyle = '#ffe07d';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(pad.x + pad.w / 2, pad.y - 24, 21, -Math.PI / 2, -Math.PI / 2 + (pauseTimer / 1.8) * Math.PI * 2);
          ctx.stroke();
        }
      } else if (pad.type === 'boostPad') {
        ctx.fillStyle = '#0d7a9c';
        ctx.strokeStyle = '#7ae2ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(pad.x, pad.y, pad.w, pad.h, 7);
        ctx.fill();
        ctx.stroke();

        const shift = (t * 80) % 24;
        ctx.fillStyle = '#ffe07d';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('>>>', pad.x + pad.w / 2 + (shift - 12) * 0.35, pad.y - 6);
      }
      ctx.restore();
    }

    drawSpring(sp, t) {
      const ctx = this.ctx;
      const squash = sp.animTimer > 0 ? Math.sin((sp.animTimer / 0.25) * Math.PI) * 10 : 0;
      ctx.save();
      ctx.fillStyle = '#d9b44a';
      ctx.fillRect(sp.x + 12, sp.y + 10 + squash, sp.w - 24, sp.h - 10 - squash);
      ctx.fillStyle = '#e84b8a';
      ctx.strokeStyle = '#fff5cc';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(sp.x, sp.y + squash, sp.w, 14, 7);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    drawCollectible(item, t) {
      const ctx = this.ctx;
      const bob = Math.sin(t * 4.2 + item.x * 0.02) * 5;
      const cx = item.x;
      const cy = item.y + bob;

      if (item.type === 'coin') {
        const spin = 0.55 + 0.45 * Math.abs(Math.cos(t * 4.5 + item.x * 0.01));
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(spin, 1);
        ctx.fillStyle = '#ffca3a';
        ctx.strokeStyle = '#b9770e';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fff7cc';
        ctx.fillRect(-3, -7, 6, 14);
        ctx.restore();
      } else if (item.type === 'pinkCoin') {
        const pulse = 1 + 0.1 * Math.sin(t * 5 + item.index);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(pulse, pulse);
        ctx.shadowColor = 'rgba(232, 75, 138, 0.55)';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#ff5ca0';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner star
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffeaf3';
        this.drawStarPath(ctx, 0, 0, 5, 12, 5.5);
        ctx.fill();
        ctx.restore();
      } else if (item.type === 'crown') {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.shadowColor = 'rgba(255, 215, 64, 0.6)';
        ctx.shadowBlur = 14;
        this.drawCrownIcon(ctx, 0, 0, 1.15);
        ctx.restore();
      }
    }

    drawPowerup(pwr, t) {
      const ctx = this.ctx;
      const cx = pwr.x;
      const cy = pwr.y + Math.sin(t * 5) * 4;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.shadowColor = pwr.kind === 'bunny' ? '#ff85b3' : '#35b8de';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      if (pwr.kind === 'bunny') {
        const bunnyImg = this.atlas.get('bunny');
        if (bunnyImg) {
          this.drawSpriteCentered(bunnyImg, 0, 19, 38);
        }
      } else {
        // Cool shades icon
        ctx.fillStyle = '#181a24';
        ctx.strokeStyle = '#0a6b8a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-17, -7, 15, 11, 4);
        ctx.roundRect(2, -7, 15, 11, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(-3, -4, 6, 3);
      }
      ctx.restore();
    }

    drawEnemy(en, t) {
      const ctx = this.ctx;
      ctx.save();
      if (en.type === 'slime') {
        const bounce = Math.abs(Math.sin(t * 6 + en.x * 0.03)) * 5;
        ctx.translate(en.x, en.y + 38);
        ctx.scale(1 + bounce * 0.015, 1 - bounce * 0.018);
        ctx.fillStyle = '#5a3d7a';
        ctx.strokeStyle = '#2e1a47';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, -16, 20, Math.PI, 0);
        ctx.lineTo(22, 0);
        ctx.lineTo(-22, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Grumpy eyes
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-7, -15, 4.5, 0, Math.PI * 2);
        ctx.arc(7, -15, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1a112b';
        ctx.beginPath();
        ctx.arc(-6, -15, 2.2, 0, Math.PI * 2);
        ctx.arc(6, -15, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-12, -21);
        ctx.lineTo(-3, -18);
        ctx.moveTo(12, -21);
        ctx.lineTo(3, -18);
        ctx.stroke();
      } else if (en.type === 'spiky') {
        ctx.translate(en.x, en.y + 20);
        ctx.rotate(t * 1.4);
        ctx.fillStyle = '#33204d';
        ctx.strokeStyle = '#ff4d8d';
        ctx.lineWidth = 2.5;
        this.drawStarPath(ctx, 0, 0, 8, 22, 13);
        ctx.fill();
        ctx.stroke();
        ctx.rotate(-t * 1.4);
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(-5, -2, 3, 0, Math.PI * 2);
        ctx.arc(5, -2, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (en.type === 'crow') {
        const flap = Math.sin(t * 14 + en.x * 0.01) * 10;
        ctx.translate(en.x, en.y);
        // Wings
        ctx.strokeStyle = '#2d244a';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-6, -4);
        ctx.quadraticCurveTo(-20, -18 + flap, -28, -4 + flap);
        ctx.moveTo(6, -4);
        ctx.quadraticCurveTo(20, -18 + flap, 28, -4 + flap);
        ctx.stroke();
        // Body
        ctx.fillStyle = '#3c2e66';
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffb703';
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(-24, 3);
        ctx.lineTo(-15, 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-6, -3, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawGoal(goalX, goalY, reached, t) {
      const ctx = this.ctx;
      ctx.save();
      // Royal arch pillars behind pole
      ctx.fillStyle = '#0c6b8b';
      ctx.strokeStyle = '#ffe07d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(goalX - 8, goalY - 340, 16, 340, 8);
      ctx.fill();
      ctx.stroke();

      // Banner flag
      const flagY = reached ? goalY - 310 : goalY - 260 + Math.sin(t * 3) * 6;
      ctx.fillStyle = '#e84b8a';
      ctx.beginPath();
      ctx.moveTo(goalX + 8, flagY);
      ctx.lineTo(goalX + 108, flagY + 26);
      ctx.lineTo(goalX + 8, flagY + 52);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffe07d';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Top Crown finial
      this.drawCrownIcon(ctx, goalX, goalY - 356, 1.35);
      ctx.restore();
    }

    drawBunnyCompanion(bunny, t) {
      const img = this.atlas.get('bunny');
      const bob = Math.sin(t * 8) * 5;
      if (!this.drawSpriteCentered(img, bunny.x, bunny.y + bob, 66)) {
        const ctx = this.ctx;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bunny.x, bunny.y - 20, 18, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawPlayer(p, t) {
      const ctx = this.ctx;

      // Invulnerability blink after hit
      if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0 && p.shadesTimer <= 0) {
        ctx.save();
        ctx.globalAlpha = 0.45;
        this.drawPlayerBody(p, t);
        ctx.restore();
      } else {
        this.drawPlayerBody(p, t);
      }

      // Rescue bubble wrapper
      if (p.inBubble) {
        ctx.save();
        const bx = p.x;
        const by = p.y - 54;
        const r = 64 + Math.sin(t * 6) * 3;
        const grad = ctx.createRadialGradient(bx - 18, by - 18, 8, bx, by, r);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
        grad.addColorStop(0.7, 'rgba(255, 165, 210, 0.25)');
        grad.addColorStop(1, 'rgba(84, 206, 240, 0.6)');
        ctx.fillStyle = grad;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#e84b8a';
        ctx.lineWidth = 4;
        ctx.font = 'bold 18px Trebuchet MS, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('TAP TO POP!', bx, by - r - 12);
        ctx.fillText('TAP TO POP!', bx, by - r - 12);
        ctx.restore();
      }
    }

    drawPlayerBody(p, t) {
      const ctx = this.ctx;
      const targetH = 128;

      // Ground shadow when near ground
      if (!p.inBubble && p.onGround) {
        ctx.save();
        ctx.fillStyle = 'rgba(18, 28, 56, 0.22)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 2, 26 * p.scaleX, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Cool shades shimmering aura
      if (p.shadesTimer > 0) {
        ctx.save();
        const auraR = 62 + Math.sin(t * 14) * 5;
        const grad = ctx.createRadialGradient(p.x, p.y - 54, 12, p.x, p.y - 54, auraR);
        grad.addColorStop(0, 'rgba(118, 224, 255, 0.35)');
        grad.addColorStop(1, 'rgba(255, 214, 102, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y - 54, auraR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      let spriteKey = 'ready';
      let rot = 0;
      let sx = p.facing * p.scaleX;
      let sy = p.scaleY;

      if (p.victory) {
        spriteKey = 'peace';
      } else if (p.inBubble || p.hurtTimer > 0) {
        spriteKey = 'oops';
      } else if (p.shadesTimer > 0 && p.onGround && !p.sliding) {
        spriteKey = 'shades';
      } else if (p.sliding) {
        spriteKey = 'slide';
      } else if (p.twirlTimer > 0) {
        spriteKey = 'twirl';
        sx = p.facing * Math.cos(p.twirlTimer * 24) * 0.95;
      } else if (!p.onGround) {
        spriteKey = 'jump';
        rot = Math.max(-0.18, Math.min(0.18, p.vy * 0.00018)) * p.facing;
      } else if (p.pauseTimer > 0) {
        spriteKey = 'ready';
      } else {
        const runSeq = ['run1', 'run2', 'run4', 'run2'];
        const frame = Math.floor(p.runPhase) % runSeq.length;
        spriteKey = runSeq[frame];
      }

      // If sunglasses active in air/slide, overlay cool badge or prefer shades on run
      if (p.shadesTimer > 0 && spriteKey.startsWith('run')) {
        spriteKey = 'shades';
      }

      const img = this.atlas.get(spriteKey) || this.atlas.get('ready');
      this.drawSpriteCentered(img, p.x, p.y + 4, targetH, sx, sy, rot);
    }

    drawParticles(particles) {
      const ctx = this.ctx;
      for (const pt of particles) {
        const alpha = Math.max(0, pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        if (pt.star) {
          this.drawStarPath(ctx, pt.x, pt.y, 4, pt.size, pt.size * 0.45);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawFloatingTexts(popups) {
      const ctx = this.ctx;
      ctx.save();
      ctx.font = '800 20px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      for (const pop of popups) {
        const alpha = Math.max(0, Math.min(1, pop.life / pop.maxLife));
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(20, 26, 56, 0.8)';
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color || '#ffe07d';
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.restore();
    }

    drawCrownIcon(ctx, cx, cy, scale = 1) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#9c5c00';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-16, 10);
      ctx.lineTo(-18, -8);
      ctx.lineTo(-7, 1);
      ctx.lineTo(0, -14);
      ctx.lineTo(7, 1);
      ctx.lineTo(18, -8);
      ctx.lineTo(16, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e84b8a';
      ctx.beginPath();
      ctx.arc(0, 3, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawStarPath(ctx, cx, cy, spikes, outerR, innerR) {
      let rot = (Math.PI / 2) * 3;
      const step = Math.PI / spikes;
      ctx.beginPath();
      ctx.moveTo(cx, cy - outerR);
      for (let i = 0; i < spikes; i++) {
        ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
        rot += step;
        ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
        rot += step;
      }
      ctx.closePath();
    }
  }

  global.DreamRun = global.DreamRun || {};
  global.DreamRun.SpriteAtlas = SpriteAtlas;
  global.DreamRun.GameRenderer = GameRenderer;
})(window);
