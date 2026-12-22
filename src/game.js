/**
 * Dream Big Run — Core physics, auto-runner controls, Mario Run mechanics,
 * collectibles, power-ups, persistence, and accessible dialog orchestration.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'dream-big-run-save-v1';
  const GRAVITY = 2350;
  const JUMP_VEL = -760;
  const TWIRL_VEL = -380;
  const PLAYER_W = 44;
  const STAND_H = 88;
  const SLIDE_H = 48;

  function loadSave() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          totalCoins: parsed.totalCoins || 0,
          totalCrowns: parsed.totalCrowns || 0,
          courses: parsed.courses || {}
        };
      }
    } catch (_) {
      // Ignore storage failures on restricted contexts
    }
    return { totalCoins: 0, totalCrowns: 0, courses: {} };
  }

  function persistSave(save) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch (_) {
      // Ignore storage failures
    }
  }

  class DreamRunGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.hudBar = document.getElementById('hud-bar');
      this.touchControls = document.getElementById('touch-controls');
      this.titleScreen = document.getElementById('title-screen');
      this.courseListEl = document.getElementById('course-list');
      this.announcer = document.getElementById('live-announcer');

      this.pauseDialog = document.getElementById('pause-dialog');
      this.helpDialog = document.getElementById('help-dialog');
      this.resultDialog = document.getElementById('result-dialog');

      this.sound = new global.DreamRun.SoundEngine();
      this.atlas = new global.DreamRun.SpriteAtlas();
      this.renderer = new global.DreamRun.GameRenderer(this.canvas, this.atlas);

      this.save = loadSave();
      this.selectedCourseIdx = 0;
      this.mode = 'title'; // 'title' | 'playing' | 'paused' | 'victory' | 'gameover'
      this.lastFrameTime = 0;
      this.jumpHeld = false;
      this.jumpHoldTimer = 0;
      this.pointerStartY = null;
      this.pointerSwipeUsed = false;
      this.endlessNextX = 0;
      this.endlessChunkCount = 0;

      this.reducedMotionQuery = global.matchMedia('(prefers-reduced-motion: reduce)');
      this.renderer.setReducedMotion(this.reducedMotionQuery.matches);
      this.reducedMotionQuery.addEventListener('change', (e) => {
        this.renderer.setReducedMotion(e.matches);
      });

      this.setupDialogPolyfills();
      this.bindUIEvents();
      this.renderTitleScreen();
      this.resetStateForCourse(0);

      this.atlas.load({
        run1: 'assets/sprites/run1.png',
        run2: 'assets/sprites/run2.png',
        run3: 'assets/sprites/run3.png',
        run4: 'assets/sprites/run4.png',
        jump: 'assets/sprites/jump.png',
        twirl: 'assets/sprites/twirl.png',
        shades: 'assets/sprites/shades.png',
        peace: 'assets/sprites/peace.png',
        slide: 'assets/sprites/slide.png',
        oops: 'assets/sprites/oops.png',
        bunny: 'assets/sprites/bunny.png',
        ready: 'assets/sprites/ready.png'
      }).then(() => {
        this.renderer.render(this.state);
      });

      this.rafId = global.requestAnimationFrame((ts) => this.loop(ts));
    }

    setupDialogPolyfills() {
      // Progressive enhancement fallback for closedby="any" per modern-web-guidance
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        const outside = (e, dialog) => {
          const r = dialog.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
          let pressedOutside = false;
          dialog.addEventListener('pointerdown', (e) => {
            pressedOutside = outside(e, dialog);
          });
          dialog.addEventListener('pointerup', (e) => {
            if (pressedOutside && outside(e, dialog)) {
              this.closeDialogAnimated(dialog);
            }
          });
        }
      }

      // Detect discrete display transitions for top-layer exit animation fallback
      this.supportsDisplayTransition = (() => {
        if (!global.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
          return false;
        }
        const probe = document.createElement('div');
        probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
        document.body.appendChild(probe);
        getComputedStyle(probe).display;
        probe.style.display = 'none';
        const supported = getComputedStyle(probe).display === 'block';
        probe.remove();
        return supported;
      })();

      for (const dlg of [this.pauseDialog, this.helpDialog]) {
        dlg.addEventListener('cancel', (event) => {
          if (!this.supportsTopLayerExit()) {
            event.preventDefault();
            this.closeDialogAnimated(dlg);
          }
        });
      }
    }

    supportsTopLayerExit() {
      return Boolean(global.CSS?.supports?.('overlay', 'auto')) && this.supportsDisplayTransition;
    }

    async closeDialogAnimated(dialog, returnVal) {
      if (!dialog.open) return;
      if (!this.supportsTopLayerExit()) {
        dialog.setAttribute('data-closing', '');
        const animations = dialog.getAnimations({ subtree: true });
        if (animations.length > 0) {
          await Promise.race([
            Promise.allSettled(animations.map((a) => a.finished)),
            new Promise((r) => setTimeout(r, 400))
          ]);
        }
        if (!dialog.hasAttribute('data-closing')) return;
        dialog.removeAttribute('data-closing');
      }
      dialog.close(returnVal);
    }

    announce(text) {
      this.announcer.textContent = '';
      global.setTimeout(() => {
        this.announcer.textContent = text;
      }, 20);
    }

    bindUIEvents() {
      document.getElementById('btn-start-run').addEventListener('click', () => {
        this.startCourse(this.selectedCourseIdx);
      });

      document.getElementById('btn-how-to').addEventListener('click', () => {
        this.helpDialog.showModal();
      });

      document.getElementById('btn-close-help').addEventListener('click', () => {
        this.closeDialogAnimated(this.helpDialog, 'ok');
      });

      document.getElementById('btn-pause').addEventListener('click', () => {
        this.togglePause();
      });

      document.getElementById('btn-close-pause').addEventListener('click', () => {
        this.closeDialogAnimated(this.pauseDialog, 'resume');
      });

      const toggleSfx = () => {
        this.sound.sfxMuted = !this.sound.sfxMuted;
        this.syncAudioButtons();
      };
      const toggleMusic = () => {
        this.sound.musicMuted = !this.sound.musicMuted;
        this.syncAudioButtons();
      };

      document.getElementById('btn-mute-sfx').addEventListener('click', toggleSfx);
      document.getElementById('btn-mute-music').addEventListener('click', toggleMusic);
      document.getElementById('btn-toggle-sfx-modal').addEventListener('click', toggleSfx);
      document.getElementById('btn-toggle-music-modal').addEventListener('click', toggleMusic);

      this.pauseDialog.addEventListener('close', () => {
        const val = this.pauseDialog.returnValue || 'resume';
        this.pauseDialog.returnValue = '';
        if (val === 'resume' && this.mode === 'paused') {
          this.mode = 'playing';
          this.sound.startMusic();
        } else if (val === 'restart') {
          this.startCourse(this.selectedCourseIdx);
        } else if (val === 'menu') {
          this.returnToTitle();
        }
      });

      this.resultDialog.addEventListener('close', () => {
        const val = this.resultDialog.returnValue || 'menu';
        this.resultDialog.returnValue = '';
        if (val === 'retry') {
          this.startCourse(this.selectedCourseIdx);
        } else if (val === 'next') {
          const nextIdx = (this.selectedCourseIdx + 1) % global.DreamRun.COURSES.length;
          this.selectedCourseIdx = nextIdx;
          this.startCourse(nextIdx);
        } else {
          this.returnToTitle();
        }
      });

      // Touch overlay controls
      const btnJump = document.getElementById('btn-jump');
      const btnSlide = document.getElementById('btn-slide');
      btnJump.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.handleJumpPress();
      });
      btnJump.addEventListener('pointerup', () => this.handleJumpRelease());
      btnJump.addEventListener('pointercancel', () => this.handleJumpRelease());

      btnSlide.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.handleSlidePress();
      });

      // Direct canvas pointer (Super Mario Run one-tap anywhere on stage!)
      this.canvas.addEventListener('pointerdown', (e) => {
        if (this.mode !== 'playing') return;
        e.preventDefault();
        this.pointerStartY = e.clientY;
        this.pointerSwipeUsed = false;
        this.handleJumpPress();
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (this.mode !== 'playing' || this.pointerStartY === null || this.pointerSwipeUsed) return;
        if (e.clientY - this.pointerStartY > 38) {
          this.pointerSwipeUsed = true;
          this.handleJumpRelease();
          this.handleSlidePress();
        }
      });

      const endPointer = () => {
        this.pointerStartY = null;
        this.handleJumpRelease();
      };
      this.canvas.addEventListener('pointerup', endPointer);
      this.canvas.addEventListener('pointercancel', endPointer);

      // Keyboard controls
      global.addEventListener('keydown', (e) => {
        if (this.pauseDialog.open || this.helpDialog.open || this.resultDialog.open) return;

        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          if (this.mode === 'playing') {
            e.preventDefault();
            if (!e.repeat) this.handleJumpPress();
          } else if (this.mode === 'title' && document.activeElement === document.body) {
            e.preventDefault();
            this.startCourse(this.selectedCourseIdx);
          }
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          if (this.mode === 'playing') {
            e.preventDefault();
            if (!e.repeat) this.handleSlidePress();
          }
        } else if ((e.code === 'Escape' || e.code === 'KeyP') && (this.mode === 'playing' || this.mode === 'paused')) {
          e.preventDefault();
          this.togglePause();
        }
      });

      global.addEventListener('keyup', (e) => {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          this.handleJumpRelease();
        }
      });
    }

    syncAudioButtons() {
      const btnSfx = document.getElementById('btn-mute-sfx');
      const btnMusic = document.getElementById('btn-mute-music');
      btnSfx.setAttribute('aria-pressed', String(this.sound.sfxMuted));
      btnMusic.setAttribute('aria-pressed', String(this.sound.musicMuted));
      document.getElementById('icon-sfx').textContent = this.sound.sfxMuted ? '🔇' : '🔊';
      document.getElementById('icon-music').textContent = this.sound.musicMuted ? '🚫' : '🎵';
      document.getElementById('btn-toggle-sfx-modal').textContent = `Sound: ${this.sound.sfxMuted ? 'Off' : 'On'}`;
      document.getElementById('btn-toggle-music-modal').textContent = `Music: ${this.sound.musicMuted ? 'Off' : 'On'}`;
    }

    renderTitleScreen() {
      document.getElementById('total-coins').textContent = String(this.save.totalCoins);
      document.getElementById('total-crowns').textContent = String(this.save.totalCrowns);

      this.courseListEl.innerHTML = '';
      global.DreamRun.COURSES.forEach((course, idx) => {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'course-btn';
        btn.setAttribute('aria-pressed', String(idx === this.selectedCourseIdx));

        const record = this.save.courses[course.id] || { bestScore: 0, pinkCount: 0, cleared: false };
        const pinkText = course.endless ? `Best ${record.bestScore}` : `💖 ${record.pinkCount}/5`;
        const clearBadge = record.cleared ? '👑 Cleared' : (course.endless ? 'Infinite' : 'Ready');

        btn.innerHTML = `
          <div class="course-top">
            <span class="course-badge">${course.number}</span>
            <span>${clearBadge}</span>
          </div>
          <div class="course-name">${course.title}</div>
          <div class="course-meta">
            <span>${pinkText}</span>
            <span>${record.bestScore > 0 ? `Top ${record.bestScore}` : course.motto}</span>
          </div>
        `;

        btn.addEventListener('click', () => {
          this.selectedCourseIdx = idx;
          this.renderTitleScreen();
          document.getElementById('hero-avatar').src = course.sticker;
          this.resetStateForCourse(idx);
          this.renderer.render(this.state);
        });

        li.appendChild(btn);
        this.courseListEl.appendChild(li);
      });
    }

    resetStateForCourse(idx) {
      const level = global.DreamRun.createCourse(idx);
      const startGroundY = global.DreamRun.GROUND_Y;

      this.state = {
        level,
        time: 0,
        cameraX: 0,
        shakeTimer: 0,
        goalReached: false,
        victoryTimer: 0,
        score: 0,
        coins: 0,
        pinkCollected: [false, false, false, false, false],
        powerups: [],
        particles: [],
        popups: [],
        bunny: { x: 110, y: startGroundY - 68 },
        player: {
          x: 180,
          y: startGroundY,
          vx: level.baseSpeed,
          vy: 0,
          facing: 1,
          onGround: true,
          standingOn: null,
          sliding: false,
          slideTimer: 0,
          twirlUsed: false,
          twirlTimer: 0,
          vaultTimer: 0,
          wallSlideDir: 0,
          wallKickLock: 0,
          pauseTimer: 0,
          pauseUsedPad: null,
          boostTimer: 0,
          shadesTimer: 0,
          hasBunny: false,
          hearts: 3,
          bubbles: 2,
          inBubble: false,
          bubbleTimer: 0,
          invulnTimer: 0,
          hurtTimer: 0,
          victory: false,
          runPhase: 0,
          scaleX: 1,
          scaleY: 1,
          comboCount: 0
        }
      };

      if (level.endless) {
        this.endlessNextX = 1000;
        this.endlessChunkCount = 0;
        while (this.endlessNextX < 3200) {
          this.endlessNextX = global.DreamRun.appendEndlessChunk(level, this.endlessNextX, this.endlessChunkCount++);
        }
      }

      this.syncHUD();
    }

    startCourse(idx) {
      this.selectedCourseIdx = idx;
      this.resetStateForCourse(idx);
      this.mode = 'playing';
      this.titleScreen.hidden = true;
      this.hudBar.hidden = false;
      this.touchControls.hidden = false;
      this.sound.ensureContext();
      this.sound.setTempoScale(1);
      this.sound.startMusic();
      this.announce(`Started ${this.state.level.title}`);
    }

    returnToTitle() {
      this.mode = 'title';
      this.sound.stopMusic();
      this.hudBar.hidden = true;
      this.touchControls.hidden = true;
      this.titleScreen.hidden = false;
      this.renderTitleScreen();
      this.resetStateForCourse(this.selectedCourseIdx);
      this.renderer.render(this.state);
    }

    togglePause() {
      if (this.mode === 'playing') {
        this.mode = 'paused';
        this.sound.stopMusic();
        document.getElementById('pause-course-name').textContent = `${this.state.level.title} — ${this.state.level.subtitle}`;
        this.pauseDialog.showModal();
      } else if (this.mode === 'paused' && this.pauseDialog.open) {
        this.closeDialogAnimated(this.pauseDialog, 'resume');
      }
    }

    handleJumpPress() {
      if (this.mode !== 'playing') return;
      const p = this.state.player;
      this.sound.ensureContext();

      // Pop rescue bubble!
      if (p.inBubble) {
        this.popBubble();
        return;
      }

      // Leave pause pad immediately with a clean jump
      if (p.pauseTimer > 0) {
        p.pauseTimer = 0;
        p.vy = JUMP_VEL;
        p.onGround = false;
        p.sliding = false;
        p.scaleX = 0.86;
        p.scaleY = 1.16;
        this.jumpHeld = true;
        this.jumpHoldTimer = 0.19;
        this.sound.jump(true);
        this.spawnSparkles(p.x, p.y - 10, '#ffe07d', 7);
        return;
      }

      // Super vault jump if jumping during auto-vault!
      if (p.vaultTimer > 0) {
        p.vaultTimer = 0;
        p.vy = -860;
        p.onGround = false;
        p.twirlUsed = false;
        p.scaleX = 0.85;
        p.scaleY = 1.18;
        this.jumpHeld = true;
        this.jumpHoldTimer = 0.16;
        this.addScore(50, p.x, p.y - 95, 'SUPER VAULT! +50', '#ffe07d');
        this.sound.jump(true);
        this.spawnSparkles(p.x, p.y - 20, '#ff85b3', 10);
        return;
      }

      // Wall kick!
      if (!p.onGround && p.wallSlideDir !== 0) {
        const kickDir = -p.wallSlideDir;
        p.facing = kickDir;
        p.vx = kickDir * this.state.level.baseSpeed * 0.94;
        p.vy = -820;
        p.wallSlideDir = 0;
        p.wallKickLock = 0.62;
        p.twirlUsed = false;
        p.scaleX = 0.85;
        p.scaleY = 1.18;
        this.jumpHeld = true;
        this.jumpHoldTimer = 0.14;
        this.sound.jump(true);
        this.spawnSparkles(p.x, p.y - 45, '#7ae2ff', 9);
        this.addScore(30, p.x, p.y - 90, 'WALL KICK!', '#7ae2ff');
        return;
      }

      // Normal ground jump
      if (p.onGround) {
        p.onGround = false;
        p.standingOn = null;
        p.sliding = false;
        p.slideTimer = 0;
        p.vy = JUMP_VEL;
        p.twirlUsed = false;
        p.scaleX = 0.85;
        p.scaleY = 1.18;
        this.jumpHeld = true;
        this.jumpHoldTimer = 0.19;
        this.sound.jump(false);
        this.spawnSparkles(p.x, p.y, '#ffffff', 6);
        return;
      }

      // Mid-air Twirl / Spin!
      if (!p.twirlUsed) {
        p.twirlUsed = true;
        p.twirlTimer = 0.28;
        p.sliding = false;
        p.vy = Math.min(p.vy, 0) > -180 ? TWIRL_VEL : p.vy - 180;
        this.sound.twirl();
        this.spawnSparkles(p.x, p.y - 46, '#ffb4d2', 10);
      }
    }

    handleJumpRelease() {
      this.jumpHeld = false;
      this.jumpHoldTimer = 0;
    }

    handleSlidePress() {
      if (this.mode !== 'playing') return;
      const p = this.state.player;
      if (p.inBubble) {
        this.popBubble();
        return;
      }
      if (p.onGround) {
        p.sliding = true;
        p.slideTimer = 0.45;
        p.scaleX = 1.15;
        p.scaleY = 0.84;
        this.spawnSparkles(p.x - 16, p.y - 8, '#86d9ef', 5);
      } else {
        // Sparkle dive / fast drop!
        p.vy = Math.max(p.vy, 760);
        p.sliding = true;
        p.slideTimer = 0.25;
        this.spawnSparkles(p.x, p.y - 40, '#ffe07d', 6);
      }
    }

    popBubble() {
      const p = this.state.player;
      p.inBubble = false;
      p.vy = -420;
      p.facing = 1;
      p.twirlUsed = false;
      p.invulnTimer = 1.4;
      this.sound.jump(false);
      this.spawnSparkles(p.x, p.y - 45, '#ffb4d2', 14);
    }

    loop(ts) {
      if (!this.lastFrameTime) this.lastFrameTime = ts;
      const dt = Math.min(0.033, Math.max(0.001, (ts - this.lastFrameTime) / 1000));
      this.lastFrameTime = ts;

      if (this.mode === 'playing' || this.mode === 'victory') {
        this.update(dt);
      }
      this.renderer.render(this.state);
      this.rafId = global.requestAnimationFrame((nextTs) => this.loop(nextTs));
    }

    update(dt) {
      const state = this.state;
      const level = state.level;
      const p = state.player;
      state.time += dt;

      if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.hurtTimer > 0) p.hurtTimer = Math.max(0, p.hurtTimer - dt);
      if (p.twirlTimer > 0) p.twirlTimer = Math.max(0, p.twirlTimer - dt);
      if (p.vaultTimer > 0) p.vaultTimer = Math.max(0, p.vaultTimer - dt);
      if (p.boostTimer > 0) p.boostTimer = Math.max(0, p.boostTimer - dt);
      if (p.shadesTimer > 0) {
        p.shadesTimer = Math.max(0, p.shadesTimer - dt);
        this.sound.setTempoScale(p.shadesTimer > 0 ? 1.2 : 1);
      }

      // Recover squash & stretch smoothly
      p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
      p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);

      // Update moving platforms
      for (const s of level.solids) {
        if (s.kind === 'movingPlatform') {
          const prevX = s.currentX !== undefined ? s.currentX : s.x;
          const prevY = s.currentY !== undefined ? s.currentY : s.y;
          const offset = Math.sin(state.time * s.speed + s.phase) * s.range;
          s.currentX = s.moveAxis === 'x' ? s.x + offset : s.x;
          s.currentY = s.moveAxis === 'y' ? s.y + offset : s.y;
          s.dx = s.currentX - prevX;
          s.dy = s.currentY - prevY;
        }
        if (s.bumpTimer > 0) {
          s.bumpTimer = Math.max(0, s.bumpTimer - dt);
        }
      }

      for (const sp of level.springs) {
        if (sp.animTimer > 0) sp.animTimer = Math.max(0, sp.animTimer - dt);
      }

      // Victory sequence
      if (this.mode === 'victory') {
        state.victoryTimer += dt;
        if (!p.onGround) {
          p.vy += GRAVITY * dt;
          p.y = Math.min(level.goalY, p.y + p.vy * dt);
          if (p.y >= level.goalY) {
            p.onGround = true;
            p.vy = 0;
          }
        }
        this.updateParticles(dt);
        if (state.victoryTimer >= 1.5 && !this.resultDialog.open) {
          this.showVictoryDialog();
        }
        return;
      }

      // Rescue bubble float behavior
      if (p.inBubble) {
        p.bubbleTimer += dt;
        p.x = Math.max(120, p.x - 135 * dt);
        p.y += (260 + Math.sin(state.time * 4) * 26 - p.y) * Math.min(1, dt * 4);
        if (p.bubbleTimer > 3.5) {
          this.popBubble();
        }
        this.updateCamera(dt);
        this.updateParticles(dt);
        this.syncHUD();
        return;
      }

      // Endless chunk spawning & speed progression
      if (level.endless) {
        while (this.endlessNextX < p.x + 2200) {
          this.endlessNextX = global.DreamRun.appendEndlessChunk(level, this.endlessNextX, this.endlessChunkCount++);
        }
      }

      // Slide timer
      if (p.sliding) {
        p.slideTimer -= dt;
        if (p.slideTimer <= 0) {
          p.sliding = false;
        }
      }

      // Horizontal speed calculation
      const endlessBonus = level.endless ? Math.min(170, (p.x / 1000) * 14) : 0;
      let targetSpeed = (level.baseSpeed + endlessBonus);
      if (p.shadesTimer > 0) targetSpeed *= 1.28;
      if (p.boostTimer > 0) targetSpeed *= 1.42;

      if (p.pauseTimer > 0) {
        p.pauseTimer -= dt;
        p.vx = 0;
      } else if (p.wallKickLock > 0) {
        p.wallKickLock -= dt;
        p.vx = p.facing * targetSpeed * 0.94;
      } else {
        p.facing = 1;
        p.vx = targetSpeed;
      }

      // Carry player on moving platform
      if (p.onGround && p.standingOn && p.standingOn.kind === 'movingPlatform') {
        p.x += p.standingOn.dx || 0;
        p.y = p.standingOn.currentY;
      }

      // Variable jump hold & gravity
      if (!p.onGround) {
        let g = GRAVITY;
        if (this.jumpHeld && this.jumpHoldTimer > 0 && p.vy < 0) {
          g *= 0.42;
          this.jumpHoldTimer -= dt;
        } else if (p.twirlTimer > 0 && p.vy > 0) {
          g *= 0.35;
        }
        p.vy += g * dt;
        if (p.wallSlideDir !== 0 && p.vy > 115) {
          p.vy = 115;
        }
        p.vy = Math.min(p.vy, 1180);
      }

      // Horizontal movement & collisions
      const curH = p.sliding ? SLIDE_H : STAND_H;
      p.x += p.vx * dt;
      p.wallSlideDir = 0;
      this.resolveHorizontalCollisions(curH);

      // Vertical movement & collisions
      const prevBottom = p.y;
      p.y += p.vy * dt;
      const wasGround = p.onGround;
      p.onGround = false;
      p.standingOn = null;
      this.resolveVerticalCollisions(prevBottom, curH);

      if (!wasGround && p.onGround) {
        p.twirlUsed = false;
        p.wallKickLock = 0;
        p.comboCount = 0;
        p.scaleX = 1.16;
        p.scaleY = 0.85;
        if (p.vy > 520) {
          this.spawnSparkles(p.x, p.y, '#ffffff', 5);
        }
      }

      // Run cycle animation
      if (p.onGround && p.vx > 0) {
        p.runPhase += dt * (p.vx / 38);
      }

      // Cool shades sparkle trail
      if (p.shadesTimer > 0 && Math.random() < 0.45) {
        this.spawnSparkles(p.x - 18, p.y - 44 + (Math.random() - 0.5) * 40, '#7ae2ff', 1, true);
      }

      // Interactive pads & springs
      this.checkPadsAndSprings();

      // Update spawned power-ups & collectibles
      this.updatePowerups(dt);
      this.updateCollectibles(dt);

      // Update Bunny companion
      const targetBX = p.x - 56 * p.facing;
      const targetBY = p.y - 68;
      state.bunny.x += (targetBX - state.bunny.x) * Math.min(1, dt * 8);
      state.bunny.y += (targetBY - state.bunny.y) * Math.min(1, dt * 8);

      // Enemies
      this.updateEnemies(dt, curH);

      // Pit fall check
      if (p.y > 780) {
        this.handleHazard(true);
      }

      // Goal reach check
      if (Number.isFinite(level.goalX) && !state.goalReached && p.x >= level.goalX) {
        this.triggerGoal();
      }

      this.updateCamera(dt);
      this.updateParticles(dt);
      this.syncHUD();
    }

    resolveHorizontalCollisions(curH) {
      const p = this.state.player;
      const halfW = PLAYER_W / 2;
      const top = p.y - curH + 6;
      const bottom = p.y - 6;

      for (const s of this.state.level.solids) {
        if (s.oneWay || s.broken) continue;
        const sx = s.currentX !== undefined ? s.currentX : s.x;
        const sy = s.currentY !== undefined ? s.currentY : s.y;

        if (bottom <= sy || top >= sy + s.h) continue;
        if (p.x + halfW <= sx || p.x - halfW >= sx + s.w) continue;

        // Auto-vault over low crates/steps when on the ground!
        const stepHeight = p.y - sy;
        if (p.onGround && p.vx > 0 && s.kind === 'crate' && stepHeight <= 62) {
          if (p.shadesTimer > 0) {
            s.broken = true;
            this.addScore(40, sx + s.w / 2, sy, 'SMASH! +40', '#7ae2ff');
            this.spawnSparkles(sx + s.w / 2, sy + s.h / 2, '#ffd166', 10);
            this.sound.stomp();
          } else {
            p.y = sy - 4;
            p.vy = -340;
            p.onGround = false;
            p.vaultTimer = 0.24;
            this.sound.vault();
          }
          continue;
        }

        if (p.vx > 0) {
          p.x = sx - halfW;
          if (!p.onGround && s.kind === 'wall') {
            p.wallSlideDir = 1;
          }
        } else if (p.vx < 0) {
          p.x = sx + s.w + halfW;
          if (!p.onGround && s.kind === 'wall') {
            p.wallSlideDir = -1;
          }
        }
      }
    }

    resolveVerticalCollisions(prevBottom, curH) {
      const p = this.state.player;
      const halfW = PLAYER_W / 2 - 4;

      for (const s of this.state.level.solids) {
        if (s.broken) continue;
        const sx = s.currentX !== undefined ? s.currentX : s.x;
        const sy = s.currentY !== undefined ? s.currentY : s.y;

        if (p.x + halfW <= sx || p.x - halfW >= sx + s.w) continue;

        if (s.oneWay) {
          if (p.vy >= 0 && prevBottom <= sy + 12 && p.y >= sy) {
            p.y = sy;
            p.vy = 0;
            p.onGround = true;
            p.standingOn = s;
          }
          continue;
        }

        // Solid block top landing
        if (p.vy >= 0 && prevBottom <= sy + 16 && p.y >= sy) {
          p.y = sy;
          p.vy = 0;
          p.onGround = true;
          p.standingOn = s;
          continue;
        }

        // Head bump from below
        const headY = p.y - curH;
        if (p.vy < 0 && headY <= sy + s.h && p.y > sy + s.h) {
          p.y = sy + s.h + curH;
          p.vy = 40;
          if (s.kind === 'qblock' && !s.used) {
            this.activateQBlock(s);
          }
        }
      }
    }

    activateQBlock(block) {
      block.used = true;
      block.bumpTimer = 0.2;
      const cx = block.x + block.w / 2;
      const topY = block.y - 26;

      if (block.reward === 'bunny' || block.reward === 'shades') {
        this.state.powerups.push({
          kind: block.reward,
          x: cx,
          y: topY,
          vy: -240,
          vx: 110,
          collected: false
        });
        this.sound.powerup();
        this.spawnSparkles(cx, topY, '#ffe07d', 12);
      } else {
        this.state.coins += 5;
        this.addScore(100, cx, topY - 12, '+5 COINS!', '#ffe07d');
        this.sound.coin();
        this.spawnSparkles(cx, topY, '#ffd166', 10);
      }
    }

    checkPadsAndSprings() {
      const p = this.state.player;
      for (const sp of this.state.level.springs) {
        if (Math.abs(p.x - (sp.x + sp.w / 2)) < sp.w / 2 + 16 &&
            p.y >= sp.y - 8 && p.y <= sp.y + sp.h + 12 && p.vy >= -40) {
          p.y = sp.y;
          p.vy = sp.power;
          p.onGround = false;
          p.twirlUsed = false;
          p.scaleX = 0.82;
          p.scaleY = 1.24;
          sp.animTimer = 0.25;
          this.sound.spring();
          this.spawnSparkles(sp.x + sp.w / 2, sp.y, '#ff85b3', 10);
        }
      }

      for (const pad of this.state.level.pads) {
        const hitX = p.x >= pad.x - 10 && p.x <= pad.x + pad.w + 10;
        const hitY = Math.abs(p.y - (pad.y + pad.h)) < 18 && p.onGround;
        if (!hitX || !hitY) continue;

        if (pad.type === 'pausePad' && p.pauseUsedPad !== pad) {
          p.pauseUsedPad = pad;
          p.pauseTimer = 1.8;
          pad.active = true;
          this.addScore(0, pad.x + pad.w / 2, pad.y - 50, 'PAUSE! TAP JUMP', '#ffb4d2');
        } else if (pad.type === 'boostPad' && p.boostTimer < 0.8) {
          p.boostTimer = 1.25;
          this.sound.spring();
          this.spawnSparkles(p.x, p.y - 18, '#7ae2ff', 8);
          this.addScore(25, pad.x + pad.w / 2, pad.y - 36, 'BOOST!', '#7ae2ff');
        }
      }
    }

    updatePowerups(dt) {
      const p = this.state.player;
      for (const pwr of this.state.powerups) {
        if (pwr.collected) continue;
        pwr.vy += 900 * dt;
        pwr.x += pwr.vx * dt;
        pwr.y += pwr.vy * dt;
        if (pwr.y > global.DreamRun.GROUND_Y - 22) {
          pwr.y = global.DreamRun.GROUND_Y - 22;
          pwr.vy = -260;
        }

        const dx = p.x - pwr.x;
        const dy = (p.y - 44) - pwr.y;
        if (dx * dx + dy * dy < 54 * 54) {
          pwr.collected = true;
          this.sound.powerup();
          if (pwr.kind === 'bunny') {
            p.hasBunny = true;
            this.state.bunny.x = p.x - 52;
            this.state.bunny.y = p.y - 68;
            this.addScore(200, pwr.x, pwr.y - 24, 'BUNNY BUDDY! MAGNET', '#ffb4d2');
          } else {
            p.shadesTimer = 8.5;
            this.addScore(200, pwr.x, pwr.y - 24, 'STAY COOL! DASH!', '#7ae2ff');
          }
          this.spawnSparkles(pwr.x, pwr.y, '#ffe07d', 16, true);
        }
      }
    }

    updateCollectibles(dt) {
      const p = this.state.player;
      const magnetR = p.hasBunny ? 195 : 0;

      for (const item of this.state.level.collectibles) {
        if (item.collected) continue;

        const dx = p.x - item.x;
        const dy = (p.y - 46) - item.y;
        const distSq = dx * dx + dy * dy;

        if (magnetR > 0 && item.type === 'coin' && distSq < magnetR * magnetR) {
          const dist = Math.sqrt(distSq) || 1;
          item.x += (dx / dist) * 580 * dt;
          item.y += (dy / dist) * 580 * dt;
        }

        const hitR = item.type === 'coin' ? 38 : 44;
        if (distSq < hitR * hitR) {
          item.collected = true;
          if (item.type === 'coin') {
            const gain = p.hasBunny ? 2 : 1;
            this.state.coins += gain;
            this.addScore(10 * gain, item.x, item.y - 12, p.hasBunny ? '+20' : '+10', '#ffe07d');
            this.sound.coin();
            this.spawnSparkles(item.x, item.y, '#ffd166', 5);
          } else if (item.type === 'pinkCoin') {
            const slot = Math.max(0, Math.min(4, (item.index || 1) - 1));
            this.state.pinkCollected[slot] = true;
            const count = this.state.pinkCollected.filter(Boolean).length;
            this.state.coins += 5;
            this.addScore(150, item.x, item.y - 16, `PINK COIN ${count}/5!`, '#ff85b3');
            this.sound.pinkCoin(count);
            this.spawnSparkles(item.x, item.y, '#ff5ca0', 14, true);
          } else if (item.type === 'crown') {
            this.addScore(250, item.x, item.y - 20, 'ROYAL CROWN! +250', '#ffe07d');
            this.sound.powerup();
            this.spawnSparkles(item.x, item.y, '#ffe07d', 14, true);
          }
        }
      }
    }

    updateEnemies(dt, curH) {
      const p = this.state.player;
      for (const en of this.state.level.enemies) {
        if (en.defeated) continue;

        if (en.type === 'slime') {
          en.x += en.speed * (en.dir || -1) * dt;
          if (en.x < en.minX) {
            en.x = en.minX;
            en.dir = 1;
          } else if (en.x > en.maxX) {
            en.x = en.maxX;
            en.dir = -1;
          }
        } else if (en.type === 'crow') {
          en.y = en.baseY + Math.sin(this.state.time * en.speed + en.x * 0.01) * en.amp;
        }

        const ex = en.x;
        const ey = en.type === 'crow' ? en.y : en.y + 19;
        const dx = Math.abs(p.x - ex);
        const pyCenter = p.y - curH / 2;
        const dy = Math.abs(pyCenter - ey);

        if (dx > 36 || dy > 44) continue;

        // Cool Shades dash blasts right through all enemies!
        if (p.shadesTimer > 0) {
          en.defeated = true;
          this.addScore(100, ex, ey - 20, 'COOL! +100', '#7ae2ff');
          this.sound.stomp();
          this.spawnSparkles(ex, ey, '#7ae2ff', 12, true);
          continue;
        }

        // Stomp slimes or crows from above
        if (en.type !== 'spiky' && p.vy > 0 && p.y <= ey + 18) {
          en.defeated = true;
          p.vy = -590;
          p.twirlUsed = false;
          p.comboCount += 1;
          const pts = 100 * p.comboCount;
          this.addScore(pts, ex, ey - 20, `STOMP! +${pts}`, '#ffe07d');
          this.sound.stomp();
          this.spawnSparkles(ex, ey, '#ffb4d2', 10);
          continue;
        }

        // Mario Run ground auto-vault over slimes!
        if (en.type === 'slime' && p.onGround) {
          p.vy = -370;
          p.onGround = false;
          p.vaultTimer = 0.24;
          this.addScore(25, ex, ey - 32, 'VAULT!', '#ffffff');
          this.sound.vault();
          continue;
        }

        // Otherwise take hazard hit
        this.handleHazard(false);
      }
    }

    handleHazard(isPit) {
      const p = this.state.player;
      if (!isPit && p.invulnTimer > 0) return;

      // Bunny Buddy shields 1 non-pit hit!
      if (!isPit && p.hasBunny) {
        p.hasBunny = false;
        p.invulnTimer = 1.6;
        p.hurtTimer = 0.45;
        p.vy = -440;
        this.state.shakeTimer = 0.22;
        this.sound.hurt();
        this.addScore(0, p.x, p.y - 80, 'BUNNY SHIELD!', '#ffb4d2');
        this.spawnSparkles(p.x, p.y - 45, '#ffb4d2', 14);
        return;
      }

      if (p.bubbles > 0) {
        p.bubbles -= 1;
        p.inBubble = true;
        p.bubbleTimer = 0;
        p.hurtTimer = 0.4;
        p.vy = 0;
        this.state.shakeTimer = 0.22;
        this.sound.bubble();
        this.announce('Rescue bubble activated! Tap to pop.');
        return;
      }

      p.hearts -= 1;
      this.state.shakeTimer = 0.3;
      this.sound.hurt();

      if (p.hearts <= 0) {
        this.triggerGameOver();
      } else {
        // Recover cleanly above nearest platform
        p.invulnTimer = 1.8;
        p.hurtTimer = 0.45;
        if (isPit) {
          p.x = Math.max(180, p.x - 160);
          p.y = 220;
          p.vy = 0;
          p.inBubble = true;
          p.bubbleTimer = 0;
        } else {
          p.vy = -520;
        }
      }
    }

    triggerGoal() {
      const state = this.state;
      const p = state.player;
      state.goalReached = true;
      p.victory = true;
      p.vx = 0;
      p.shadesTimer = 0;
      this.mode = 'victory';
      state.victoryTimer = 0;

      // Height bonus from flagpole!
      const heightRatio = Math.max(0, Math.min(1, (state.level.goalY - p.y) / 300));
      const bonus = Math.round(100 + heightRatio * 400);
      this.addScore(bonus, state.level.goalX, p.y - 60, `CROWN CLEAR! +${bonus}`, '#ffe07d');
      this.sound.stopMusic();
      this.sound.win();
      this.spawnSparkles(state.level.goalX, p.y - 50, '#ff85b3', 28, true);
      this.spawnSparkles(state.level.goalX, p.y - 90, '#ffe07d', 24, true);
      this.saveRunResults(true);
    }

    triggerGameOver() {
      this.mode = 'gameover';
      this.sound.stopMusic();
      this.saveRunResults(false);
      this.showGameOverDialog();
    }

    saveRunResults(cleared) {
      const level = this.state.level;
      const prev = this.save.courses[level.id] || { bestScore: 0, pinkCount: 0, cleared: false };
      const pinkCount = this.state.pinkCollected.filter(Boolean).length;

      this.save.totalCoins += this.state.coins;
      if (cleared && !prev.cleared) {
        this.save.totalCrowns += 1;
      }
      if (cleared && pinkCount === 5 && prev.pinkCount < 5) {
        this.save.totalCrowns += 1;
      }

      this.save.courses[level.id] = {
        bestScore: Math.max(prev.bestScore, this.state.score),
        pinkCount: Math.max(prev.pinkCount, pinkCount),
        cleared: prev.cleared || cleared
      };
      persistSave(this.save);
    }

    showVictoryDialog() {
      const pinkCount = this.state.pinkCollected.filter(Boolean).length;
      document.getElementById('result-title').textContent = 'Course Clear!';
      document.getElementById('result-motto').textContent = pinkCount === 5 ? 'Peace! All 5 Pink Coins!' : 'Peace! You Got This!';
      document.getElementById('result-summary').textContent = `You cleared ${this.state.level.title} in style!`;
      document.getElementById('result-sticker').src = '61023159-4f7c-4024-944b-8ed2354a9856.webp';
      document.getElementById('res-score').textContent = String(this.state.score);
      document.getElementById('res-coins').textContent = String(this.state.coins);
      document.getElementById('res-pink').textContent = `${pinkCount} / 5`;
      document.getElementById('btn-next-course').hidden = false;
      this.resultDialog.showModal();
    }

    showGameOverDialog() {
      const pinkCount = this.state.pinkCollected.filter(Boolean).length;
      document.getElementById('result-title').textContent = 'Dream Big... Try Again!';
      document.getElementById('result-motto').textContent = 'You Got This!';
      document.getElementById('result-summary').textContent = this.state.level.endless
        ? 'Awesome endless run! Ready to beat your record?'
        : 'Out of hearts & bubbles — hop right back in!';
      document.getElementById('result-sticker').src = 'ce6cf223-fe4e-4215-9499-3a8154c639ec.webp';
      document.getElementById('res-score').textContent = String(this.state.score);
      document.getElementById('res-coins').textContent = String(this.state.coins);
      document.getElementById('res-pink').textContent = this.state.level.endless ? `${Math.floor(this.state.player.x / 100)}m` : `${pinkCount} / 5`;
      document.getElementById('btn-next-course').hidden = true;
      this.resultDialog.showModal();
    }

    addScore(points, x, y, text, color) {
      this.state.score += points;
      if (text) {
        this.state.popups.push({
          text,
          x,
          y,
          color,
          life: 0.9,
          maxLife: 0.9
        });
      }
    }

    spawnSparkles(x, y, color, count, star = false) {
      if (this.reducedMotionQuery.matches) count = Math.min(3, count);
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
        const speed = 70 + Math.random() * 190;
        this.state.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          size: 4 + Math.random() * 4,
          color,
          star,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.65
        });
      }
    }

    updateParticles(dt) {
      const state = this.state;
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 420 * dt;
        pt.life -= dt;
        if (pt.life <= 0) state.particles.splice(i, 1);
      }

      for (let i = state.popups.length - 1; i >= 0; i--) {
        const pop = state.popups[i];
        pop.y -= 48 * dt;
        pop.life -= dt;
        if (pop.life <= 0) state.popups.splice(i, 1);
      }
    }

    updateCamera(dt) {
      const p = this.state.player;
      const targetCam = Math.max(0, p.x - 340);
      this.state.cameraX += (targetCam - this.state.cameraX) * Math.min(1, dt * 10);
    }

    syncHUD() {
      const p = this.state.player;
      const level = this.state.level;
      document.getElementById('hud-hearts').textContent = String(Math.max(0, p.hearts));
      document.getElementById('hud-bubbles').textContent = String(Math.max(0, p.bubbles));
      document.getElementById('hud-coins').textContent = String(this.state.coins);
      document.getElementById('hud-score').textContent = String(this.state.score);
      document.getElementById('hud-course-badge').textContent = level.number;

      const slots = document.getElementById('hud-pink-slots').children;
      for (let i = 0; i < slots.length; i++) {
        slots[i].setAttribute('data-collected', String(this.state.pinkCollected[i]));
      }
      document.getElementById('hud-pink-wrap').hidden = Boolean(level.endless);

      const powerPill = document.getElementById('hud-power-pill');
      const powerLabel = document.getElementById('hud-power-label');
      if (p.shadesTimer > 0) {
        powerPill.hidden = false;
        powerLabel.textContent = `😎 Cool ${Math.ceil(p.shadesTimer)}s`;
      } else if (p.hasBunny) {
        powerPill.hidden = false;
        powerLabel.textContent = '🐰 Bunny Magnet';
      } else {
        powerPill.hidden = true;
      }

      const progressWrap = document.getElementById('hud-progress-wrap');
      if (Number.isFinite(level.goalX)) {
        progressWrap.hidden = false;
        const pct = Math.max(0, Math.min(1, (p.x - 180) / (level.goalX - 180)));
        document.getElementById('hud-progress-fill').style.setProperty('--course-progress', pct.toFixed(3));
      } else {
        progressWrap.hidden = true;
      }
    }
  }

  global.addEventListener('DOMContentLoaded', () => {
    new DreamRunGame();
  });
})(window);
