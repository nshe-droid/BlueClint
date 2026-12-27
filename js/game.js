/**
 * BlueClint - Spelmotor, Trafikhantering & Fordonsfysik
 */

// --- Ljudmotor: Riktiga ljudfiler (car-brake.mp3, passing-car.mp3) + grässtopp ---
class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuffer = null;
    this.unlocked = false;
    this.htmlAudioPrimed = false;

    // Ljudfil för den blå bilens tvärnit & sladd (audio/car-brake.mp3)
    this.carBrakeAudio = new Audio('audio/car-brake.mp3');
    this.carBrakeAudio.preload = 'auto';
    this.brakeFadeTimer = null;

    // Ljudfil för när den blå bilen kommer rusande nerför vägen innan sladden (audio/passing-car.mp3)
    this.blueCarApproachAudio = new Audio('audio/passing-car.mp3');
    this.blueCarApproachAudio.preload = 'auto';
    this.blueCarApproachFadeTimer = null;

    // Ljudfil för bildörren (audio/car-door-open.mp3) — delas upp i öppna (första halvan) & stänga (andra halvan)!
    this.carDoorAudio = new Audio('audio/car-door-open.mp3');
    this.carDoorAudio.preload = 'auto';
    this.carDoorCloseAudio = new Audio('audio/car-door-open.mp3');
    this.carDoorCloseAudio.preload = 'auto';
    this.doorOpenStopTimer = null;

    // Ljudpool för passerande bilar (audio/passing-car.mp3)
    this.passingCarPool = Array.from({ length: 3 }, () => {
      const a = new Audio('audio/passing-car.mp3');
      a.preload = 'auto';
      return a;
    });
    this.lastPassingCarTime = 0;

    // Ljudpool för passerande packmoppar (audio/moped-pass.mp3)
    this.mopedPassPool = Array.from({ length: 2 }, () => {
      const a = new Audio('audio/moped-pass.mp3');
      a.preload = 'auto';
      return a;
    });

    // Ljudpool för biltuta när en bil närmar sig kvinnan på vägen (audio/car-horn.mp3)
    this.carHornPool = Array.from({ length: 2 }, () => {
      const a = new Audio('audio/car-horn.mp3');
      a.preload = 'auto';
      return a;
    });
    this.lastCarHornTime = 0;

    // Kraschljud när kvinnan blir påkörd på vägen (audio/car-crash.mp3)
    // Delas upp så själva kraschsmällen (från ~0.45s) träffar EXAKT vid kollisionen, och skriket (0..0.38s) hörs direkt i luftfärden!
    this.carCrashAudio = new Audio('audio/car-crash.mp3');
    this.carCrashAudio.preload = 'auto';
    this.carCrashScreamAudio = new Audio('audio/car-crash.mp3');
    this.carCrashScreamAudio.preload = 'auto';
    this.carCrashScreamTimer = null;
    this.carCrashScreamDelay = null;

    // Bakgrundsljud med svensk fågelsång på ängen (audio/svenska_faglar.mp3, loopar sömlöst)
    this.meadowBirdsAudio = new Audio('audio/svenska_faglar.mp3');
    this.meadowBirdsAudio.preload = 'auto';
    this.meadowBirdsAudio.loop = true;
    this.meadowBirdsFadeTimer = null;
    this.meadowBirdsTargetVol = 0.42;
    this.meadowAmbienceWanted = false;

    // Ljudpool för bondens hagelgevär på ängen (audio/gun-shot.mp3)
    this.gunShotPool = Array.from({ length: 2 }, () => {
      const a = new Audio('audio/gun-shot.mp3');
      a.preload = 'auto';
      return a;
    });

    // Arga utbrott från bonden på ängen (audio/angry-sounds.mp3 — 5 olika korta utbrott i samma fil!)
    this.farmerAngryAudio = new Audio('audio/angry-sounds.mp3');
    this.farmerAngryAudio.preload = 'auto';
    this.farmerAngryTimer = null;
    this.lastFarmerAngryTime = 0;
    this.lastFarmerAngryIdx = -1;

    // Stegljud i gräs (audio/running-in-grass.mp3) & på asfalt (audio/running-on-concrete.mp3)
    this.grassRunAudio = new Audio('audio/running-in-grass.mp3');
    this.grassRunAudio.preload = 'auto';
    this.grassRunAudio.loop = true;
    this.grassRunAudio.volume = 0;
    this.grassRunTargetVol = 0.85;

    this.concreteRunAudio = new Audio('audio/running-on-concrete.mp3');
    this.concreteRunAudio.preload = 'auto';
    this.concreteRunAudio.loop = true;
    this.concreteRunAudio.volume = 0;
    this.concreteRunTargetVol = 0.42;

    const unlock = () => this.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const length = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  unlock(primeMobileAudio = false) {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'running') {
      this.unlocked = true;
    }
    // På iPhone (iOS Safari) och Android måste varje <audio>-element väckas tyst inom användarens klick
    if (primeMobileAudio && !this.htmlAudioPrimed) {
      this.htmlAudioPrimed = true;
      const allAudio = [
        this.carBrakeAudio,
        this.blueCarApproachAudio,
        this.carDoorAudio,
        this.carDoorCloseAudio,
        this.carCrashAudio,
        this.carCrashScreamAudio,
        this.meadowBirdsAudio,
        this.farmerAngryAudio,
        this.grassRunAudio,
        this.concreteRunAudio,
        ...this.passingCarPool,
        ...this.mopedPassPool,
        ...this.carHornPool,
        ...this.gunShotPool
      ].filter(Boolean);

      for (const a of allAudio) {
        if (!a.paused) continue;
        try {
          const prevVol = a.volume;
          a.muted = true;
          a.volume = 0;
          const p = a.play();
          if (p && typeof p.then === 'function') {
            p.then(() => {
              try {
                a.pause();
                a.currentTime = 0;
                a.volume = prevVol;
                a.muted = false;
              } catch {}
            }).catch(() => {
              try {
                a.volume = prevVol;
                a.muted = false;
              } catch {}
            });
          } else {
            a.pause();
            a.currentTime = 0;
            a.volume = prevVol;
            a.muted = false;
          }
        } catch {}
      }
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopTireScreech();
      this.stopBlueCarApproach();
      this.stopCarDoorOpen();
      this.stopPassingCars();
      this.stopCarCrash();
      this.stopGunShots();
      this.stopFarmerAngry();
      this.stopGrassRunning();
      this.pauseMeadowAmbienceForMute();
    } else {
      this.ensureContext();
      if (this.meadowAmbienceWanted) {
        this.startMeadowAmbience(350);
      }
    }
    return !this.muted;
  }

  startMeadowAmbience(fadeMs = 650) {
    this.meadowAmbienceWanted = true;
    if (this.muted) return;
    if (this.meadowBirdsFadeTimer) {
      clearInterval(this.meadowBirdsFadeTimer);
      this.meadowBirdsFadeTimer = null;
    }
    const audio = this.meadowBirdsAudio;
    try {
      audio.loop = true;
      if (audio.paused) {
        audio.volume = 0;
        audio.play().catch(() => {});
      }
      const startVol = audio.volume;
      const targetVol = this.meadowBirdsTargetVol;
      const steps = 14;
      const stepMs = Math.max(20, Math.round(fadeMs / steps));
      let step = 0;
      this.meadowBirdsFadeTimer = setInterval(() => {
        step++;
        const t = Math.min(1, step / steps);
        try {
          audio.volume = Math.min(1, startVol + (targetVol - startVol) * t);
        } catch {}
        if (step >= steps) {
          clearInterval(this.meadowBirdsFadeTimer);
          this.meadowBirdsFadeTimer = null;
        }
      }, stepMs);
    } catch {}
  }

  pauseMeadowAmbienceForMute() {
    if (this.meadowBirdsFadeTimer) {
      clearInterval(this.meadowBirdsFadeTimer);
      this.meadowBirdsFadeTimer = null;
    }
    try {
      this.meadowBirdsAudio.pause();
      this.meadowBirdsAudio.volume = 0;
    } catch {}
  }

  stopMeadowAmbience(fadeMs = 450) {
    this.meadowAmbienceWanted = false;
    if (this.meadowBirdsFadeTimer) {
      clearInterval(this.meadowBirdsFadeTimer);
      this.meadowBirdsFadeTimer = null;
    }
    const audio = this.meadowBirdsAudio;
    if (!audio || audio.paused) {
      try { audio.volume = 0; } catch {}
      return;
    }
    if (fadeMs <= 0) {
      try {
        audio.pause();
        audio.volume = 0;
      } catch {}
      return;
    }
    const startVol = audio.volume;
    const steps = 10;
    const stepMs = Math.max(20, Math.round(fadeMs / steps));
    let step = 0;
    this.meadowBirdsFadeTimer = setInterval(() => {
      step++;
      try {
        audio.volume = Math.max(0, startVol * (1 - step / steps));
      } catch {}
      if (step >= steps) {
        clearInterval(this.meadowBirdsFadeTimer);
        this.meadowBirdsFadeTimer = null;
        try {
          audio.pause();
          audio.volume = 0;
        } catch {}
      }
    }, stepMs);
  }

  // Spela bondens hagelskott (audio/gun-shot.mp3) med lätt naturlig tonvariation
  playGunShot() {
    if (this.muted) return;
    const slot = this.gunShotPool.find(a => a.paused || a.ended) || this.gunShotPool[0];
    if (!slot) return;
    try {
      slot.pause();
      slot.currentTime = 0;
      slot.volume = 0.58;
      slot.playbackRate = 0.95 + Math.random() * 0.10;
      slot.play().catch(() => {});
    } catch {}
  }

  stopGunShots() {
    for (const a of this.gunShotPool) {
      try {
        a.pause();
        a.currentTime = 0;
      } catch {}
    }
  }

  // Spela ett slumpat kort argt utbrott från bonden (delar upp audio/angry-sounds.mp3 i 5 fristående ljud!)
  playFarmerAngry(chance = 0.55) {
    if (this.muted) return;
    const now = performance.now();
    if (now - this.lastFarmerAngryTime < 6500) return; // Spela bara ibland så det känns naturligt
    if (Math.random() > chance) return;

    const audio = this.farmerAngryAudio;
    if (!audio) return;

    if (this.farmerAngryTimer) {
      clearInterval(this.farmerAngryTimer);
      this.farmerAngryTimer = null;
    }

    // 5 separata arga ljud inne i angry-sounds.mp3 (uttryckta som andel av klippets totallängd)
    const clips = [
      { start: 0.00, end: 0.19 }, // Frustrerat rop
      { start: 0.19, end: 0.37 }, // Djupt ilsket vrål
      { start: 0.38, end: 0.51 }, // Argt grymtande
      { start: 0.52, end: 0.69 }, // Sura muttranden
      { start: 0.70, end: 0.99 }  // Rasande utbrott
    ];
    let idx = Math.floor(Math.random() * clips.length);
    if (idx === this.lastFarmerAngryIdx) {
      idx = (idx + 1) % clips.length;
    }
    this.lastFarmerAngryIdx = idx;
    this.lastFarmerAngryTime = now;

    const clip = clips[idx];
    try {
      audio.pause();
      const d = (Number.isFinite(audio.duration) && audio.duration > 2.0) ? audio.duration : 9.8;
      const startSec = d * clip.start;
      const endSec = d * clip.end;
      audio.currentTime = startSec;
      audio.volume = 0.56;
      audio.playbackRate = 0.95 + Math.random() * 0.10;
      audio.play().catch(() => {});

      const startedAt = performance.now();
      const maxWallSec = (endSec - startSec) / audio.playbackRate + 0.15;
      this.farmerAngryTimer = setInterval(() => {
        const elapsed = (performance.now() - startedAt) / 1000;
        if (audio.paused || audio.ended || audio.currentTime >= endSec || elapsed >= maxWallSec) {
          clearInterval(this.farmerAngryTimer);
          this.farmerAngryTimer = null;
          try {
            audio.pause();
          } catch {}
        }
      }, 25);
    } catch {}
  }

  stopFarmerAngry() {
    if (this.farmerAngryTimer) {
      clearInterval(this.farmerAngryTimer);
      this.farmerAngryTimer = null;
    }
    try {
      this.farmerAngryAudio.pause();
      this.farmerAngryAudio.currentTime = 0;
    } catch {}
  }

  // Direkt, fördröjningsfritt stegljud: båda spåren rullar parallellt under löpning för 0 ms byte mellan gräs & asfalt!
  setFootstepSurface(surface = 'NONE', deltaTime = 0.016) {
    const isMoving = surface !== 'NONE' && !this.muted;
    const grassTarget = (isMoving && surface === 'GRASS') ? this.grassRunTargetVol : 0;
    const concreteTarget = (isMoving && surface === 'ASPHALT') ? this.concreteRunTargetVol : 0;

    const updateTrack = (audio, targetVol, keepAlive, startOffset = 0) => {
      if (!audio) return;
      try {
        if (keepAlive) {
          if (audio.paused) {
            audio.loop = true;
            if (audio.currentTime < startOffset && Number.isFinite(audio.duration) && audio.duration > startOffset + 0.2) {
              audio.currentTime = startOffset;
            }
            audio.volume = targetVol > 0 ? Math.min(targetVol, 0.25) : 0;
            audio.play().catch(() => {});
          }
          // Blixtsnabb (~35 ms) men klickfri övertoning när underlaget växlar
          const speed = 22;
          if (audio.volume < targetVol) {
            audio.volume = Math.min(targetVol, audio.volume + deltaTime * speed);
          } else if (audio.volume > targetVol) {
            audio.volume = Math.max(targetVol, audio.volume - deltaTime * speed);
          }
        } else if (!audio.paused) {
          const nextVol = Math.max(0, audio.volume - deltaTime * 14);
          audio.volume = nextVol;
          if (nextVol <= 0.005) {
            audio.pause();
            audio.volume = 0;
          }
        }
      } catch {}
    };

    updateTrack(this.grassRunAudio, grassTarget, isMoving, 0.05);
    updateTrack(this.concreteRunAudio, concreteTarget, isMoving, 0.12);
  }

  stopGrassRunning() {
    for (const audio of [this.grassRunAudio, this.concreteRunAudio]) {
      try {
        audio.pause();
        audio.currentTime = 0;
        audio.volume = 0;
      } catch {}
    }
  }

  // Spela bara första halvan av car-door-open.mp3 (själva öppnandet) och pausa i tystnaden före smällen
  playCarDoorOpen() {
    if (this.muted) return;
    if (this.doorOpenStopTimer) {
      clearInterval(this.doorOpenStopTimer);
      this.doorOpenStopTimer = null;
    }
    try {
      const audio = this.carDoorAudio;
      audio.pause();
      audio.currentTime = 0;
      audio.volume = 0.78;
      audio.play().catch(() => {});

      const startedAt = performance.now();
      this.doorOpenStopTimer = setInterval(() => {
        const d = audio.duration;
        const splitTime = (Number.isFinite(d) && d > 0.5) ? d * 0.45 : 0.50;
        const elapsedSec = (performance.now() - startedAt) / 1000;
        if (audio.paused || audio.ended || audio.currentTime >= splitTime || elapsedSec >= splitTime + 0.08) {
          clearInterval(this.doorOpenStopTimer);
          this.doorOpenStopTimer = null;
          try {
            audio.pause();
          } catch {}
        }
      }, 15);
    } catch {}
  }

  // Spela andra halvan av car-door-open.mp3 (själva stängningen/smällen) exakt när dörren slår igen
  playCarDoorClose() {
    if (this.muted) return;
    try {
      const audio = this.carDoorCloseAudio;
      audio.pause();
      const d = audio.duration;
      const closeStart = (Number.isFinite(d) && d > 0.5) ? d * 0.48 : 0.54;
      audio.currentTime = closeStart;
      audio.volume = 0.82;
      audio.play().catch(() => {});
    } catch {}
  }

  stopCarDoorOpen() {
    if (this.doorOpenStopTimer) {
      clearInterval(this.doorOpenStopTimer);
      this.doorOpenStopTimer = null;
    }
    try {
      this.carDoorAudio.pause();
      this.carDoorAudio.currentTime = 0;
    } catch {}
    try {
      this.carDoorCloseAudio.pause();
      this.carDoorCloseAudio.currentTime = 0;
    } catch {}
  }

  playPassingCar(carSpeed = 220, cameraZoom = 1.0) {
    if (this.muted) return;
    const now = performance.now();
    if (now - this.lastPassingCarTime < 650) return;

    const slot = this.passingCarPool.find(a => a.paused || a.ended);
    if (!slot) return;

    this.lastPassingCarTime = now;
    try {
      slot.currentTime = 0;
      // passing-car.mp3 är starkt inspelad — mjukt bakgrundssvisch som balanserar realistiskt mot mopeden
      slot.volume = cameraZoom > 1.3 ? 0.11 : 0.07;
      slot.playbackRate = Math.max(0.88, Math.min(1.22, carSpeed / 220));
      slot.play().catch(() => {});
    } catch {}
  }

  computeMopedVolume(distToCam = 420, cameraZoom = 1.0) {
    // Högst volym när packmoppen är mitt i bild och tystnar helt så snart den lämnar skärmen!
    const maxVol = cameraZoom > 1.3 ? 1.0 : 0.85;
    const minDist = cameraZoom > 1.3 ? 160 : 260;
    const maxDist = cameraZoom > 1.3 ? 660 : 1050;
    const t = Math.max(0, Math.min(1, 1 - (distToCam - minDist) / (maxDist - minDist)));
    if (t <= 0) return 0;
    return Math.min(1.0, maxVol * Math.pow(t, 1.35));
  }

  startMopedPass(mopedSpeed = 175, initialDist = 420, cameraZoom = 1.0) {
    if (this.muted) return null;
    const slot = this.mopedPassPool.find(a => a.paused || a.ended);
    if (!slot) return null;

    try {
      const rate = Math.max(0.95, Math.min(1.15, mopedSpeed / 185));
      slot.currentTime = 0;
      slot.volume = this.computeMopedVolume(initialDist, cameraZoom);
      slot.playbackRate = rate;
      slot.play().catch(() => {});
      return slot;
    } catch {
      return null;
    }
  }

  updateMopedPass(slot, distToListener, cameraZoom = 1.0) {
    if (!slot || this.muted || slot.paused || slot.ended) return;
    try {
      slot.volume = this.computeMopedVolume(distToListener, cameraZoom);
    } catch {}
  }

  stopMopedPass(slot) {
    if (!slot) return;
    try {
      slot.pause();
      slot.currentTime = 0;
    } catch {}
  }

  playCarHorn() {
    if (this.muted) return;
    const now = performance.now();
    if (now - this.lastCarHornTime < 550) return;

    const slot = this.carHornPool.find(a => a.paused || a.ended) || this.carHornPool[0];
    if (!slot) return;

    this.lastCarHornTime = now;
    try {
      slot.pause();
      slot.currentTime = 0;
      slot.volume = 0.56;
      slot.playbackRate = 0.94 + Math.random() * 0.14;
      slot.play().catch(() => {});
    } catch {}
  }

  playCarCrash() {
    if (this.muted) return;
    this.stopCarCrash();
    try {
      // 1. Spela själva kraschsmällen DIREKT vid kollisionen (hoppa över inledande skriket till ~0.45s)
      const crash = this.carCrashAudio;
      const d = crash.duration;
      const crashStart = (Number.isFinite(d) && d > 1.0) ? Math.min(0.46, d * 0.21) : 0.45;
      crash.currentTime = crashStart;
      crash.volume = 0.72;
      crash.play().catch(() => {});

      // 2. Spela skriket (0.00s -> 0.38s) precis när hon flyger iväg genom luften utan att dubbla smällen!
      const screamEnd = Math.max(0.28, crashStart - 0.08);
      this.carCrashScreamDelay = setTimeout(() => {
        this.carCrashScreamDelay = null;
        if (this.muted) return;
        try {
          const scream = this.carCrashScreamAudio;
          scream.pause();
          scream.currentTime = 0;
          scream.volume = 0.54;
          scream.play().catch(() => {});

          const startedAt = performance.now();
          this.carCrashScreamTimer = setInterval(() => {
            const elapsed = (performance.now() - startedAt) / 1000;
            const pos = Math.max(scream.currentTime, elapsed);
            // Mjuk uttoning precis före kraschen i klippet
            if (pos >= screamEnd - 0.07) {
              const fadeT = Math.max(0, 1 - (pos - (screamEnd - 0.07)) / 0.07);
              scream.volume = 0.54 * fadeT;
            }
            if (scream.paused || scream.ended || pos >= screamEnd) {
              clearInterval(this.carCrashScreamTimer);
              this.carCrashScreamTimer = null;
              try {
                scream.pause();
                scream.volume = 0.54;
              } catch {}
            }
          }, 15);
        } catch {}
      }, 45);
    } catch {}
  }

  stopCarCrash() {
    if (this.carCrashScreamDelay) {
      clearTimeout(this.carCrashScreamDelay);
      this.carCrashScreamDelay = null;
    }
    if (this.carCrashScreamTimer) {
      clearInterval(this.carCrashScreamTimer);
      this.carCrashScreamTimer = null;
    }
    for (const audio of [this.carCrashAudio, this.carCrashScreamAudio]) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {}
    }
  }

  stopPassingCars() {
    for (const a of this.passingCarPool) {
      try {
        a.pause();
        a.currentTime = 0;
      } catch {}
    }
    for (const a of this.mopedPassPool) {
      try {
        a.pause();
        a.currentTime = 0;
      } catch {}
    }
    for (const a of this.carHornPool) {
      try {
        a.pause();
        a.currentTime = 0;
      } catch {}
    }
  }

  // Spela när den blå bilen kommer rusande nerför vägen innan hon tvärnitar (audio/passing-car.mp3)
  playBlueCarApproach() {
    if (this.muted) return;
    if (this.blueCarApproachFadeTimer) {
      clearInterval(this.blueCarApproachFadeTimer);
      this.blueCarApproachFadeTimer = null;
    }
    try {
      const audio = this.blueCarApproachAudio;
      audio.pause();
      audio.currentTime = 0;
      audio.volume = 0.06;
      audio.playbackRate = 1.18; // Sportigare och snabbare ljud än vanlig trafik!
      audio.play().catch(() => {});
    } catch {}
  }

  updateBlueCarApproach(progress01 = 0.5) {
    const audio = this.blueCarApproachAudio;
    if (!audio || this.muted || audio.paused || audio.ended || this.blueCarApproachFadeTimer) return;
    const t = Math.max(0, Math.min(1, progress01));
    try {
      // Växer mjukt från 0.06 längst upp på vägen upp till 0.28 precis före tvärniten
      audio.volume = 0.06 + 0.22 * t;
    } catch {}
  }

  fadeOutBlueCarApproach(durationMs = 220) {
    const audio = this.blueCarApproachAudio;
    if (!audio || audio.paused) return;
    if (this.blueCarApproachFadeTimer) {
      clearInterval(this.blueCarApproachFadeTimer);
      this.blueCarApproachFadeTimer = null;
    }
    const startVol = audio.volume;
    const steps = 8;
    const stepMs = Math.max(15, Math.round(durationMs / steps));
    let step = 0;
    this.blueCarApproachFadeTimer = setInterval(() => {
      step++;
      try {
        audio.volume = Math.max(0, startVol * (1 - step / steps));
      } catch {}
      if (step >= steps) {
        clearInterval(this.blueCarApproachFadeTimer);
        this.blueCarApproachFadeTimer = null;
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {}
      }
    }, stepMs);
  }

  stopBlueCarApproach() {
    if (this.blueCarApproachFadeTimer) {
      clearInterval(this.blueCarApproachFadeTimer);
      this.blueCarApproachFadeTimer = null;
    }
    try {
      this.blueCarApproachAudio.pause();
      this.blueCarApproachAudio.currentTime = 0;
    } catch {}
  }

  stopTireScreech() {
    if (this.brakeFadeTimer) {
      clearInterval(this.brakeFadeTimer);
      this.brakeFadeTimer = null;
    }
    try {
      this.carBrakeAudio.pause();
      this.carBrakeAudio.currentTime = 0;
      this.carBrakeAudio.volume = 0.56;
    } catch {}
  }

  // Tonar mjukt ner bromsljudet precis när bilen stannar så det inte ligger kvar efteråt
  fadeOutTireScreech(durationMs = 240) {
    const audio = this.carBrakeAudio;
    if (!audio || audio.paused) return;
    if (this.brakeFadeTimer) {
      clearInterval(this.brakeFadeTimer);
      this.brakeFadeTimer = null;
    }
    const startVol = audio.volume;
    const steps = 10;
    const stepMs = Math.max(15, Math.round(durationMs / steps));
    let step = 0;
    this.brakeFadeTimer = setInterval(() => {
      step++;
      audio.volume = Math.max(0, startVol * (1 - step / steps));
      if (step >= steps) {
        clearInterval(this.brakeFadeTimer);
        this.brakeFadeTimer = null;
        try {
          audio.pause();
          audio.currentTime = 0;
          audio.volume = 0.56;
        } catch {}
      }
    }, stepMs);
  }

  // Spela upp riktig inspelad inbromsning/däckskrik (audio/car-brake.mp3)
  playTireScreech() {
    if (this.muted) return;
    if (this.brakeFadeTimer) {
      clearInterval(this.brakeFadeTimer);
      this.brakeFadeTimer = null;
    }
    try {
      this.carBrakeAudio.pause();
      this.carBrakeAudio.currentTime = 0;
      this.carBrakeAudio.volume = 0.56;
      this.carBrakeAudio.play().catch(() => {});
    } catch {}
  }

  // Tonar ut bromsljudet och spelar ett lätt gräsras precis när bilen stannar i gräskanten
  playGrassStop() {
    this.fadeOutTireScreech(240);
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;

    // Lätt gräs-/gruskras
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(720, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.34);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.38);
  }
}

// --- SplinePath: Hjälpklass för mjuka körvägar med Catmull-Rom ---
class SplinePath {
  constructor(controlPoints) {
    this.controlPoints = controlPoints;
    this.samples = [];
    this.totalLength = 0;
    this.generateSamples();
  }

  catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    const x = 0.5 * (
      (2 * p1.x) +
      (-p0.x + p2.x) * t +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3
    );
    const y = 0.5 * (
      (2 * p1.y) +
      (-p0.y + p2.y) * t +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3
    );
    return { x, y };
  }

  generateSamples(stepsPerSegment = 20) {
    const pts = this.controlPoints;
    if (pts.length < 2) return;

    this.samples = [];
    this.totalLength = 0;

    let prevPoint = pts[0];
    this.samples.push({
      x: prevPoint.x,
      y: prevPoint.y,
      angle: 0,
      distance: 0
    });

    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = i > 0 ? pts[i - 1] : pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = i + 2 < pts.length ? pts[i + 2] : p2;

      for (let s = 1; s <= stepsPerSegment; s++) {
        const t = s / stepsPerSegment;
        const pt = this.catmullRom(p0, p1, p2, p3, t);
        const dx = pt.x - prevPoint.x;
        const dy = pt.y - prevPoint.y;
        const segDist = Math.hypot(dx, dy);

        if (segDist > 0.001) {
          this.totalLength += segDist;
          const angle = Math.atan2(dy, dx);
          this.samples.push({
            x: pt.x,
            y: pt.y,
            angle: angle,
            distance: this.totalLength
          });
          prevPoint = pt;
        }
      }
    }
  }

  getPointAtDistance(dist) {
    if (this.samples.length === 0) return { x: 0, y: 0, angle: 0 };
    if (dist <= 0) return this.samples[0];
    if (dist >= this.totalLength) return this.samples[this.samples.length - 1];

    let low = 0;
    let high = this.samples.length - 1;

    while (low <= high) {
      const mid = (low + high) >> 1;
      const s = this.samples[mid];
      if (s.distance < dist) {
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    const idx0 = Math.max(0, low - 1);
    const idx1 = Math.min(this.samples.length - 1, low);

    const s0 = this.samples[idx0];
    const s1 = this.samples[idx1];

    if (idx0 === idx1) return s0;

    const span = s1.distance - s0.distance;
    const t = span > 0 ? (dist - s0.distance) / span : 0;

    return {
      x: s0.x + (s1.x - s0.x) * t,
      y: s0.y + (s1.y - s0.y) * t,
      angle: s0.angle + (s1.angle - s0.angle) * t
    };
  }
}

// --- 2.5D Bil-renderare i 3/4-perspektiv med mörka pixelkonturer (matchar kartan och kvinnan) ---
function drawCar25D(ctx, car, opts = {}) {
  const length = car.length || 102;
  const width = car.width || 48;
  const halfL = length / 2;
  const halfW = width / 2;

  const variant = opts.variant || 'sedan'; // 'sport', 'sedan', 'kombi', 'hatch'
  const mainColor = opts.mainColor || '#d13438';
  const darkColor = opts.darkColor || '#8a1c24';
  const lightColor = opts.lightColor || '#ef5b5b';
  const roofColor = opts.roofColor || mainColor;
  const outline = '#1d1a22';

  const bounceY = opts.bounceY || 0;
  const isBraking = !!opts.isBraking;
  const hazardBlink = !!opts.hazardBlink;
  const showHeadlightBeams = opts.showHeadlightBeams !== false;
  const isXenon = !!opts.isXenon;
  const doorAngle = opts.doorAngle || 0;

  // Kupéns proportioner per bilmodell
  let cabFront = halfL * 0.24;
  let cabRear = -halfL * 0.42;
  let roofFront = halfL * 0.08;
  let roofRear = -halfL * 0.30;

  if (variant === 'sport') {
    cabFront = halfL * 0.22;
    cabRear = -halfL * 0.44;
    roofFront = halfL * 0.04;
    roofRear = -halfL * 0.30;
  } else if (variant === 'kombi') {
    cabFront = halfL * 0.28;
    cabRear = -halfL * 0.72;
    roofFront = halfL * 0.14;
    roofRear = -halfL * 0.62;
  } else if (variant === 'hatch') {
    cabFront = halfL * 0.26;
    cabRear = -halfL * 0.62;
    roofFront = halfL * 0.10;
    roofRear = -halfL * 0.50;
  }

  // Hjälpfunktion för att rita varje 2.5D-skikt förskjutet uppåt i världens Y-led (-z)
  const drawLayer = (zOffset, drawFn) => {
    ctx.save();
    ctx.translate(car.x, car.y - zOffset + bounceY);
    ctx.rotate(car.angle);
    drawFn();
    ctx.restore();
  };

  // 0. Markskugga (förankrad på marken)
  ctx.save();
  ctx.translate(car.x + 4, car.y + 6);
  ctx.rotate(car.angle);
  ctx.fillStyle = 'rgba(15, 20, 30, 0.42)';
  ctx.beginPath();
  ctx.roundRect(-halfL - 2, -halfW - 2, length + 4, width + 4, 13);
  ctx.fill();
  ctx.restore();

  // 1. Däck & hjulhus (marknivå z = 0)
  drawLayer(0, () => {
    const frontWheelX = halfL * 0.56;
    const rearWheelX = -halfL * 0.58;
    const tireLen = 20;
    const tireW = 7;

    const wheelCoords = [
      { x: frontWheelX, y: -halfW - 1.5 },
      { x: frontWheelX, y: halfW - tireW + 1.5 },
      { x: rearWheelX, y: -halfW - 1.5 },
      { x: rearWheelX, y: halfW - tireW + 1.5 }
    ];

    wheelCoords.forEach(w => {
      ctx.fillStyle = '#181c24';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(w.x - tireLen / 2, w.y, tireLen, tireW, 2.5);
      ctx.fill();
      ctx.stroke();

      // Fälgdetalj
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(w.x - 4, w.y + (w.y < 0 ? 1 : tireW - 3), 8, 2);
    });
  });

  // 2. Nedre 3D-kaross / sidokjolar & stötfångare (extruderade skikt z = 1, 3, 5)
  [1, 3, 5].forEach((z, idx) => {
    drawLayer(z, () => {
      ctx.fillStyle = darkColor;
      ctx.strokeStyle = outline;
      ctx.lineWidth = idx === 0 ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.roundRect(-halfL, -halfW, length, width, 11);
      ctx.fill();
      ctx.stroke();

      if (idx === 1) {
        // Stötfångare fram och bak (mörk plast/krom)
        ctx.fillStyle = '#2d3340';
        ctx.beginPath();
        ctx.roundRect(halfL - 5, -halfW + 4, 6, width - 8, 3);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(-halfL - 1, -halfW + 4, 6, width - 8, 3);
        ctx.fill();

        // Kylargrill fram
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.roundRect(halfL - 2, -halfW * 0.42, 3, width * 0.42, 1.5);
        ctx.fill();

        // Avgasrör bak
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-halfL - 3, halfW - 11, 4, 3);
      }
    });
  });

  // 3. Huvudkaross, motorhuv, lyktor, backspeglar & öppningsbar dörr (z = 7)
  drawLayer(7, () => {
    // Ljuskäglor framför bilen
    if (showHeadlightBeams) {
      const beamGrad = ctx.createLinearGradient(halfL, 0, halfL + 115, 0);
      if (isXenon) {
        beamGrad.addColorStop(0, 'rgba(224, 242, 254, 0.28)');
        beamGrad.addColorStop(1, 'rgba(224, 242, 254, 0)');
      } else {
        beamGrad.addColorStop(0, 'rgba(254, 243, 199, 0.22)');
        beamGrad.addColorStop(1, 'rgba(254, 243, 199, 0)');
      }
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(halfL - 2, -halfW + 4);
      ctx.lineTo(halfL + 115, -halfW - 22);
      ctx.lineTo(halfL + 115, halfW + 22);
      ctx.lineTo(halfL - 2, halfW - 4);
      ctx.closePath();
      ctx.fill();
    }

    // Huvudplåt med mjuk toning
    const bodyGrad = ctx.createLinearGradient(-halfL, -halfW, halfL, halfW);
    bodyGrad.addColorStop(0, darkColor);
    bodyGrad.addColorStop(0.28, mainColor);
    bodyGrad.addColorStop(0.75, lightColor);
    bodyGrad.addColorStop(1, mainColor);
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-halfL, -halfW, length, width, 11);
    ctx.fill();
    ctx.stroke();

    // Ljus kant längs karossens övre sida
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-halfL + 3, -halfW + 3, length - 6, width - 6, 8);
    ctx.stroke();

    // Panellinjer för motorhuv & dörrar
    ctx.strokeStyle = 'rgba(29, 26, 34, 0.35)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    // Motorhuv
    ctx.moveTo(cabFront + 2, -halfW + 5);
    ctx.lineTo(halfL - 10, -halfW + 8);
    ctx.moveTo(cabFront + 2, halfW - 5);
    ctx.lineTo(halfL - 10, halfW - 8);
    // Baklucka
    if (variant === 'sedan' || variant === 'sport') {
      ctx.moveTo(cabRear - 2, -halfW + 6);
      ctx.lineTo(-halfL + 8, -halfW + 8);
      ctx.moveTo(cabRear - 2, halfW - 6);
      ctx.lineTo(-halfL + 8, halfW - 8);
    }
    ctx.stroke();

    // Sportränder på motorhuven (BlueCar)
    if (variant === 'sport') {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
      ctx.fillRect(cabFront + 4, -5.5, halfL - cabFront - 11, 3.2);
      ctx.fillRect(cabFront + 4, 2.3, halfL - cabFront - 11, 3.2);
    }

    // Interiör som syns när förardörren öppnas
    if (doorAngle > 0.05) {
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.roundRect(-14, -halfW + 1, 28, 12, 3);
      ctx.fill();
      // Förarsäte & ratt
      ctx.fillStyle = '#334155';
      ctx.fillRect(-10, -halfW + 3, 12, 8);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(8, -halfW + 7, 3.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Backspeglar
    const mirrorX = cabFront - 2;
    ctx.fillStyle = mainColor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;
    // Vänster (förarsidan) - bara om dörren är stängd, annars sitter den på dörren
    if (doorAngle <= 0.02) {
      ctx.beginPath();
      ctx.roundRect(mirrorX - 3, -halfW - 5, 7, 6, 2);
      ctx.fill();
      ctx.stroke();
    }
    // Höger backspegel
    ctx.beginPath();
    ctx.roundRect(mirrorX - 3, halfW - 1, 7, 6, 2);
    ctx.fill();
    ctx.stroke();

    // Öppningsbar förardörr (gångjärn fram vid x = +14, svänger utåt på -Y-sidan)
    if (doorAngle > 0.02) {
      ctx.save();
      ctx.translate(14, -halfW + 1);
      ctx.rotate(doorAngle);
      // Dörrblad
      ctx.fillStyle = mainColor;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-30, -5, 30, 6, 2);
      ctx.fill();
      ctx.stroke();
      // Fönsterlist
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-26, -3.5, 22, 2);
      // Backspegel på dörren
      ctx.fillStyle = mainColor;
      ctx.beginPath();
      ctx.roundRect(-5, -9, 6, 5, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Framlyktor
    ctx.fillStyle = isXenon ? '#e0f2fe' : '#fef08a';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(halfL - 6, -halfW + 4, 6, 10, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(halfL - 6, halfW - 14, 6, 10, 2.5);
    ctx.fill();
    ctx.stroke();

    // Baklyktor & bromsljus
    ctx.fillStyle = isBraking ? '#ff2a2a' : '#b91c1c';
    ctx.beginPath();
    ctx.roundRect(-halfL, -halfW + 4, 5, 10, 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-halfL, halfW - 14, 5, 10, 2);
    ctx.fill();
    ctx.stroke();

    // Kraftig bromsljusglöd vid tvärnit
    if (isBraking) {
      ctx.fillStyle = 'rgba(255, 30, 30, 0.45)';
      ctx.beginPath();
      ctx.arc(-halfL - 2, -halfW + 9, 13, 0, Math.PI * 2);
      ctx.arc(-halfL - 2, halfW - 9, 13, 0, Math.PI * 2);
      ctx.fill();
    }

    // Varningsblinkers (alla 4 hörn)
    if (hazardBlink) {
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(halfL - 4, -halfW + 2, 4, 4);
      ctx.fillRect(halfL - 4, halfW - 6, 4, 4);
      ctx.fillRect(-halfL, -halfW + 2, 4, 4);
      ctx.fillRect(-halfL, halfW - 6, 4, 4);

      ctx.fillStyle = 'rgba(245, 158, 11, 0.42)';
      ctx.beginPath();
      ctx.arc(halfL - 2, -halfW + 4, 9, 0, Math.PI * 2);
      ctx.arc(halfL - 2, halfW - 4, 9, 0, Math.PI * 2);
      ctx.arc(-halfL + 2, -halfW + 4, 9, 0, Math.PI * 2);
      ctx.arc(-halfL + 2, halfW - 4, 9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sportig bakspoiler (BlueCar)
    if (variant === 'sport') {
      ctx.fillStyle = darkColor;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-halfL + 2, -halfW + 3, 7, width - 6, 2);
      ctx.fill();
      ctx.stroke();
    }
  });

  // 4. Kupé, fönster och sluttande vindruta (z = 10)
  drawLayer(10, () => {
    const cabW = width - 10;
    const cabHalfW = cabW / 2;

    // Glasbas
    const glassGrad = ctx.createLinearGradient(cabRear, -cabHalfW, cabFront, cabHalfW);
    glassGrad.addColorStop(0, '#17253d');
    glassGrad.addColorStop(0.5, '#254269');
    glassGrad.addColorStop(1, '#1e3a5f');
    ctx.fillStyle = glassGrad;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cabRear, -cabHalfW, cabFront - cabRear, cabW, 7);
    ctx.fill();
    ctx.stroke();

    // Himlens spegling i vindrutan (framtill)
    ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.beginPath();
    ctx.moveTo(roofFront + 3, -cabHalfW + 5);
    ctx.lineTo(cabFront - 3, -cabHalfW + 7);
    ctx.lineTo(cabFront - 3, -cabHalfW + 15);
    ctx.lineTo(roofFront + 3, -cabHalfW + 12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
    ctx.beginPath();
    ctx.moveTo(roofFront + 3, -cabHalfW + 18);
    ctx.lineTo(cabFront - 3, -cabHalfW + 20);
    ctx.lineTo(cabFront - 3, -cabHalfW + 24);
    ctx.lineTo(roofFront + 3, -cabHalfW + 22);
    ctx.closePath();
    ctx.fill();

    // A-, B- och C-stolpar i karossfärg
    ctx.strokeStyle = mainColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    // A-stolpar
    ctx.moveTo(roofFront, -cabHalfW + 4);
    ctx.lineTo(cabFront - 1, -cabHalfW + 1);
    ctx.moveTo(roofFront, cabHalfW - 4);
    ctx.lineTo(cabFront - 1, cabHalfW - 1);
    // C-stolpar
    ctx.moveTo(roofRear, -cabHalfW + 4);
    ctx.lineTo(cabRear + 1, -cabHalfW + 1);
    ctx.moveTo(roofRear, cabHalfW - 4);
    ctx.lineTo(cabRear + 1, cabHalfW - 1);
    ctx.stroke();
  });

  // 5. Upphöjt 3D-tak (z = 14) - ger tydligt 3/4-djup i alla vinklar!
  drawLayer(14, () => {
    const roofW = width - 17;
    const roofHalfW = roofW / 2;
    const roofLen = roofFront - roofRear;

    const roofGrad = ctx.createLinearGradient(0, -roofHalfW, 0, roofHalfW);
    roofGrad.addColorStop(0, lightColor);
    roofGrad.addColorStop(0.55, roofColor);
    roofGrad.addColorStop(1, darkColor);

    ctx.fillStyle = roofGrad;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(roofRear, -roofHalfW, roofLen, roofW, 5);
    ctx.fill();
    ctx.stroke();

    // Mjuk takglans
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.roundRect(roofRear + 4, -roofHalfW + 3, roofLen - 8, 5, 2.5);
    ctx.fill();

    // Takräcken på kombibilar
    if (variant === 'kombi') {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(roofRear + 4, -roofHalfW + 2.5);
      ctx.lineTo(roofFront - 4, -roofHalfW + 2.5);
      ctx.moveTo(roofRear + 4, roofHalfW - 2.5);
      ctx.lineTo(roofFront - 4, roofHalfW - 2.5);
      ctx.stroke();
    }
  });
}

// Ritar tydliga små ljudvågor framför grillen när en bil tutar på kvinnan
function drawCarHornWaves(ctx, car) {
  if (!car || !car.hornVisualTimer || car.hornVisualTimer <= 0) return;
  const progress = 1 - Math.max(0, Math.min(1, car.hornVisualTimer / 0.55));
  const alpha = Math.max(0, 1 - progress);
  const frontOffset = (car.length || 102) / 2 + 8;

  ctx.save();
  ctx.translate(car.x, car.y - 8);
  ctx.rotate(car.angle);
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const r = 12 + progress * 28 + i * 11;
    ctx.strokeStyle = `rgba(15, 23, 42, ${(alpha * 0.7).toFixed(2)})`;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.arc(frontOffset, 0, r, -0.58, 0.58);
    ctx.stroke();

    ctx.strokeStyle = `rgba(250, 204, 21, ${(alpha * 0.95).toFixed(2)})`;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(frontOffset, 0, r, -0.58, 0.58);
    ctx.stroke();
  }
  ctx.restore();
}

// Skapar svarta bromsspår och lätt däckrök när ett fordon tvärnitar vid en påkörning
function recordVehicleCrashSkidmarks(car) {
  if (!car || !car.game) return;
  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  const isMoped = car.variant === 'packmoppe';

  const localTires = isMoped
    ? [
        { x: -26, y: 0, isRear: true },
        { x: 20, y: -18, isRear: false },
        { x: 20, y: 18, isRear: false }
      ]
    : [
        { x: -30, y: -21, isRear: true },
        { x: -30, y: 21, isRear: true },
        { x: 28, y: -21, isRear: false },
        { x: 28, y: 21, isRear: false }
      ];

  const currentTires = localTires.map(t => ({
    x: car.x + cos * t.x - sin * t.y,
    y: car.y + sin * t.x + cos * t.y,
    isRear: t.isRear
  }));

  if (car.prevTirePos && car.prevTirePos.length === currentTires.length) {
    for (let i = 0; i < currentTires.length; i++) {
      const t1 = car.prevTirePos[i];
      const t2 = currentTires[i];
      const dist = Math.hypot(t2.x - t1.x, t2.y - t1.y);
      if (dist > 0.5 && dist < 80) {
        car.game.addSkidmark({
          x1: t1.x,
          y1: t1.y,
          x2: t2.x,
          y2: t2.y,
          width: isMoped ? (t1.isRear ? 5.2 : 4.2) : (t1.isRear ? 8.0 : 6.2),
          opacity: t1.isRear ? 0.74 : 0.56
        });
      }
      // Däckrök från låsta hjul under inbromsningen
      if (car.speed > 28 && Math.random() < 0.42) {
        car.game.addParticle({
          x: t2.x + (Math.random() - 0.5) * 5,
          y: t2.y + (Math.random() - 0.5) * 5,
          vx: (Math.random() - 0.5) * 26,
          vy: -Math.random() * 28 - 6,
          radius: Math.random() * 7 + 5,
          color: 'rgba(220, 226, 236, 0.52)',
          life: 0,
          maxLife: 0.72
        });
      }
    }
  }
  car.prevTirePos = currentTires;
}

// --- Röd Bil: Lugn genomfartstrafik ---
class RedCar {
  constructor(path, options = {}) {
    this.path = path;
    this.game = options.game || null;
    this.speed = options.speed || 195;
    this.color = '#d13438';
    this.length = 104;
    this.width = 48;

    this.distance = 0;
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this.visible = false;
    this.isFinished = false;
    this.passedSoundPlayed = false;
    this.hornPlayed = false;
    this.hornVisualTimer = 0;
    this.isEmergencyBraking = false;
    this.emergencyBrakeTimer = 0;
    this.crashInitialSpeed = this.speed;
    this.crashYawDir = 1;
    this.prevTirePos = null;
    this.onFinishCallback = null;
  }

  spawn() {
    this.distance = 0;
    this.visible = true;
    this.isFinished = false;
    this.passedSoundPlayed = false;
    this.hornPlayed = false;
    this.hornVisualTimer = 0;
    this.isEmergencyBraking = false;
    this.emergencyBrakeTimer = 0;
    this.prevTirePos = null;
    this.updatePosition();
  }

  triggerCrashBrake() {
    if (this.isEmergencyBraking) return;
    this.isEmergencyBraking = true;
    this.emergencyBrakeTimer = 0;
    this.crashInitialSpeed = Math.max(160, this.speed);
    this.crashYawDir = Math.random() < 0.5 ? 1 : -1;
    this.prevTirePos = null;
    recordVehicleCrashSkidmarks(this);
  }

  update(deltaTime) {
    if (!this.visible || this.isFinished) return;

    if (this.isEmergencyBraking) {
      this.emergencyBrakeTimer += deltaTime;
      const decel = this.crashInitialSpeed * 1.45;
      this.speed = Math.max(0, this.speed - decel * deltaTime);
      if (this.speed > 0) {
        this.distance = Math.min(this.path.totalLength - 1, this.distance + this.speed * deltaTime);
        this.updatePosition();
        // Lätt sladdvinkel under nödbromsningen
        const skidRatio = Math.min(1, this.emergencyBrakeTimer / 0.7);
        this.angle += Math.sin(skidRatio * Math.PI * 0.65) * 0.14 * this.crashYawDir;
        recordVehicleCrashSkidmarks(this);
      }
      if (this.hornVisualTimer > 0) {
        this.hornVisualTimer = Math.max(0, this.hornVisualTimer - deltaTime);
      }
      return;
    }

    this.distance += this.speed * deltaTime;

    if (this.distance >= this.path.totalLength) {
      this.visible = false;
      this.isFinished = true;
      if (this.onFinishCallback) {
        this.onFinishCallback();
      }
      return;
    }

    this.updatePosition();

    // Spela upp passerande billjud när bilen susar förbi korsningen
    if (!this.passedSoundPlayed && this.game && this.game.currentScene === 'KORSNING') {
      const distToCrossing = Math.hypot(this.x - 1445, this.y - 880);
      if (distToCrossing < 460) {
        this.passedSoundPlayed = true;
        this.game.sound?.playPassingCar(this.speed, this.game.camera?.zoom || 1.0);
      }
    }

    // Tuta om kvinnan är ute på vägen framför bilen!
    this.game?.checkCarHorn(this, deltaTime);
  }

  updatePosition() {
    const pt = this.path.getPointAtDistance(this.distance);
    this.x = pt.x;
    this.y = pt.y;
    this.angle = pt.angle;
  }

  draw(ctx) {
    if (!this.visible) return;
    const hazardBlink = this.isEmergencyBraking && this.speed <= 5 && Math.floor(this.emergencyBrakeTimer * 2) % 2 === 0;
    drawCar25D(ctx, this, {
      variant: 'sedan',
      mainColor: '#d13438',
      darkColor: '#8a1c24',
      lightColor: '#f05656',
      roofColor: '#dc3f43',
      isBraking: this.isEmergencyBraking,
      hazardBlink,
      showHeadlightBeams: true
    });
    drawCarHornWaves(ctx, this);
  }
}

// --- Virtuellt Kamerasystem med mjuk interpolering och zoom ---
class Camera {
  constructor(mapWidth, mapHeight, game = null) {
    this.mapWidth = mapWidth;
    this.mapHeight = mapHeight;
    this.game = game;
    this.x = mapWidth / 2;
    this.y = 850;
    this.zoom = 1.0;
    this.targetX = mapWidth / 2;
    this.targetY = 850;
    this.targetZoom = 1.0;
    this.mode = 'OVERVIEW';
    this.autoFollow = false;
    this.shakeIntensity = 0;
    this.shakeDuration = 0;
    this.shakeTimer = 0;
  }

  triggerShake(intensity = 12, duration = 0.3) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeDuration = Math.max(this.shakeDuration, duration);
    this.shakeTimer = this.shakeDuration;
  }

  setOverview() {
    this.mode = 'OVERVIEW';
    this.autoFollow = false;
    this.targetX = this.mapWidth / 2;
    this.targetY = (this.game && this.game.currentScene === 'ANG') ? 990 : 850;
    this.targetZoom = 1.0;
  }

  focusOn(x, y, zoom = 1.65) {
    this.mode = 'FOLLOW';
    this.autoFollow = false;
    this.targetX = x;
    this.targetY = y;
    this.targetZoom = zoom;
  }

  startFollowing(zoom = 2.0) {
    this.mode = 'FOLLOW';
    this.autoFollow = true;
    this.targetZoom = zoom;
  }

  snapTo(x, y, zoom = 1.0) {
    this.x = x;
    this.y = y;
    this.targetX = x;
    this.targetY = y;
    this.zoom = zoom;
    this.targetZoom = zoom;
  }

  getViewState(canvas) {
    if (!canvas || !canvas.width || !canvas.height) {
      return { x: this.x, y: this.y, scaleX: this.zoom, scaleY: this.zoom };
    }
    const viewAspect = canvas.width / canvas.height;
    const isMeadow = this.game && this.game.currentScene === 'ANG';
    let scaleX;
    let scaleY;
    if (viewAspect >= 1.0) {
      if (isMeadow) {
        // Scen 2 (Ängen): 1:1 proportionerlig helskärm utan utdragning (Töreboda/Skövde-skyltar m.m.) upp till ~16:9!
        // På ännu bredare skärmar (t.ex. 20:9 mobil) hålls ändå hela höjden mellan bonden och skylten synlig.
        const playfieldHeight = 1340;
        const coverScale = Math.max(canvas.width / this.mapWidth, canvas.height / this.mapHeight) * this.zoom;
        const minScaleYForPlayfield = (canvas.height / playfieldHeight) * this.zoom;
        if (coverScale <= minScaleYForPlayfield) {
          scaleX = coverScale;
          scaleY = coverScale;
        } else {
          scaleX = (canvas.width / this.mapWidth) * this.zoom;
          scaleY = minScaleYForPlayfield;
        }
      } else {
        // Scen 1 (Korsningen): 1:1 proportionerlig helskärm utan utdragning och utan svarta kanter!
        const coverScale = Math.max(canvas.width / this.mapWidth, canvas.height / this.mapHeight) * this.zoom;
        scaleX = coverScale;
        scaleY = coverScale;
      }
    } else {
      // Stående mobil: Proportionerlig helvy så hela spelplanen syns utan att tryckas ihop
      const fitScale = Math.min(canvas.width / this.mapWidth, canvas.height / this.mapHeight) * this.zoom;
      scaleX = fitScale;
      scaleY = fitScale;
    }
    const halfVisW = (canvas.width / scaleX) / 2;
    const halfVisH = (canvas.height / scaleY) / 2;
    const camX = halfVisW * 2 >= this.mapWidth - 0.5
      ? this.mapWidth / 2
      : Math.max(halfVisW, Math.min(this.mapWidth - halfVisW, this.x));
    const camY = halfVisH * 2 >= this.mapHeight - 0.5
      ? this.mapHeight / 2
      : Math.max(halfVisH, Math.min(this.mapHeight - halfVisH, this.y));
    return { x: camX, y: camY, scaleX, scaleY };
  }

  getSpriteAspectComp(canvas) {
    const view = this.getViewState(canvas);
    if (!view.scaleX || !view.scaleY) return 1;
    return view.scaleY / view.scaleX;
  }

  update(deltaTime) {
    // Scen 1 centreras på korsningen/stången (y = 850), Scen 2 centreras mellan bonden och vägskylten (y = 990)
    const isMeadow = this.game && this.game.currentScene === 'ANG';
    this.targetX = this.mapWidth / 2;
    this.targetY = isMeadow ? 990 : 850;
    this.targetZoom = 1.0;

    // Uppdatera kameraskakning
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - deltaTime);
      if (this.shakeTimer === 0) {
        this.shakeIntensity = 0;
        this.shakeDuration = 0;
      }
    }

    // Mjuk Lerp
    const lerpSpeed = 4.0;
    const t = Math.min(1, deltaTime * lerpSpeed);
    this.x += (this.targetX - this.x) * t;
    this.y += (this.targetY - this.y) * t;
    this.zoom += (this.targetZoom - this.zoom) * t;
  }

  applyTransform(ctx, canvas) {
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0 && this.shakeDuration > 0) {
      const decay = this.shakeTimer / this.shakeDuration;
      const mag = this.shakeIntensity * decay * (this.game?.uiScale || 1);
      shakeX = (Math.random() - 0.5) * 2 * mag;
      shakeY = (Math.random() - 0.5) * 2 * mag;
    }
    const view = this.getViewState(canvas);
    ctx.translate(canvas.width / 2 + shakeX, canvas.height / 2 + shakeY);
    ctx.scale(view.scaleX, view.scaleY);
    ctx.translate(-view.x, -view.y);
  }

  screenToWorld(screenX, screenY, canvas) {
    const view = this.getViewState(canvas);
    const worldX = (screenX - canvas.width / 2) / view.scaleX + view.x;
    const worldY = (screenY - canvas.height / 2) / view.scaleY + view.y;
    return { x: worldX, y: worldY };
  }

  worldToScreen(worldX, worldY, canvas) {
    const view = this.getViewState(canvas);
    const screenX = (worldX - view.x) * view.scaleX + canvas.width / 2;
    const screenY = (worldY - view.y) * view.scaleY + canvas.height / 2;
    return { x: screenX, y: screenY };
  }
}

// --- 2.5D Svensk Packmoppe / Flakmoped (3-hjulig med träflak fram, last, förare & blårök!) ---
function drawPackmoppe25D(ctx, moped, opts = {}) {
  const frameColor = opts.mainColor || '#0f766e'; // Klassisk Crescent-turkos eller mörkblå/röd
  const frameDark = opts.darkColor || '#115e59';
  const cargoType = opts.cargoType || 'milk'; // 'milk', 'crate', 'hay'
  const outline = '#1d1a22';
  const vib = Math.sin(performance.now() * 0.045 + moped.x * 0.1) * 0.8; // Lätt tvåtaktsvibration

  const drawLayer = (zOffset, drawFn) => {
    ctx.save();
    ctx.translate(moped.x, moped.y - zOffset + vib);
    ctx.rotate(moped.angle);
    drawFn();
    ctx.restore();
  };

  // 0. Markskugga
  ctx.save();
  ctx.translate(moped.x + 3, moped.y + 5);
  ctx.rotate(moped.angle);
  ctx.fillStyle = 'rgba(15, 20, 30, 0.38)';
  ctx.beginPath();
  ctx.roundRect(-36, -18, 76, 36, 10);
  ctx.fill();
  ctx.restore();

  // 1. Hjul (2 framhjul under flaket + 1 centrerat bakhjul) & avgasrör (z = 0)
  drawLayer(0, () => {
    // 2 framhjul
    const frontWheels = [
      { x: 20, y: -19.5 },
      { x: 20, y: 13.5 }
    ];
    frontWheels.forEach(w => {
      ctx.fillStyle = '#181c24';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(w.x - 8, w.y, 16, 6, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(w.x - 3, w.y + (w.y < 0 ? 1 : 3), 6, 2);
    });

    // 1 centrerat bakhjul
    ctx.fillStyle = '#181c24';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-36, -4.5, 20, 9, 3.5);
    ctx.fill();
    ctx.stroke();

    // Avgasrör / ljuddämpare på höger baksida
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-38, 6, 24, 4, 1.5);
    ctx.fill();
    ctx.stroke();
  });

  // 2. Nedre flakstomme & bakram / stänkskärm (z = 4)
  drawLayer(4, () => {
    // Bakre mopedram + bakskärm
    ctx.fillStyle = frameDark;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-37, -7, 42, 14, 5);
    ctx.fill();
    ctx.stroke();

    // Underrede på flaket (mörkbrunt trä / stålram)
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.roundRect(2, -18, 37, 36, 4);
    ctx.fill();
    ctx.stroke();
  });

  // 3. Huvudflak i trä, last, lykta, bensintank & sadel (z = 8)
  drawLayer(8, () => {
    // Ljuskägla från framlyktan
    const beamGrad = ctx.createLinearGradient(39, 0, 125, 0);
    beamGrad.addColorStop(0, 'rgba(254, 243, 199, 0.28)');
    beamGrad.addColorStop(1, 'rgba(254, 243, 199, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(39, -5);
    ctx.lineTo(125, -26);
    ctx.lineTo(125, 26);
    ctx.lineTo(39, 5);
    ctx.closePath();
    ctx.fill();

    // Träflak med brädor och stålkant
    ctx.fillStyle = '#c88b43';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.roundRect(2, -18, 37, 36, 4);
    ctx.fill();
    ctx.stroke();

    // Träplankor (horisontella skarvar)
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.42)';
    ctx.lineWidth = 1.2;
    for (let py = -12; py <= 12; py += 6) {
      ctx.beginPath();
      ctx.moveTo(4, py);
      ctx.lineTo(37, py);
      ctx.stroke();
    }

    // Flaklämmar / sargkant runt träflaket
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(4, -16, 33, 32, 2.5);
    ctx.stroke();

    // Last på flaket (mjölkkannor, trälåda eller liten höbal!)
    if (cargoType === 'milk') {
      // Två blanka svenska mjölkkannor i stål
      [
        { x: 16, y: -7 },
        { x: 26, y: 5 }
      ].forEach(can => {
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(can.x, can.y, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(can.x - 2, can.y - 2, 3, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (cargoType === 'crate') {
      // Trälåda med grönsaker / blåklint
      ctx.fillStyle = '#a16207';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(10, -11, 20, 22, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(17, -4, 4, 0, Math.PI * 2);
      ctx.arc(23, 3, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(22, -5, 3, 0, Math.PI * 2);
      ctx.arc(16, 5, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Liten gyllene höbal med snöre på flaket
      ctx.fillStyle = '#eab308';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(9, -12, 22, 24, 5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#854d0e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(15, -12);
      ctx.lineTo(15, 12);
      ctx.moveTo(25, -12);
      ctx.lineTo(25, 12);
      ctx.stroke();
    }

    // Rund kromad framlykta på flakets nos
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(39, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bakre ram, bensintank, sadel & litet rött bakljus
    ctx.fillStyle = frameColor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-36, -6.5, 38, 13, 5);
    ctx.fill();
    ctx.stroke();

    // Svart mopedsadel
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(-20, 0, 10, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Litet rött bakljus
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-38, -2.5, 3, 5);
  });

  // 4. Styre & Mopedförare (axlar + armar som håller i styret, z = 12)
  drawLayer(12, () => {
    // Brett kromstyre bakom flaket
    ctx.strokeStyle = outline;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(2, 0);
    ctx.lineTo(0, 14);
    ctx.stroke();

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(2, 0);
    ctx.lineTo(0, 14);
    ctx.stroke();

    // Svarta handtag
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(0.5, -10);
    ctx.moveTo(0, 10);
    ctx.lineTo(0.5, 15);
    ctx.stroke();

    // Förarens armar ut mot styret
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(-16, -9);
    ctx.lineTo(-1, -12);
    ctx.moveTo(-16, 9);
    ctx.lineTo(-1, 12);
    ctx.stroke();

    // Förarens jacka / överkropp
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-18, 0, 9.5, 12.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // 5. Förarens huvud / retro mopedhjälm (z = 16)
  drawLayer(16, () => {
    // Klassisk vit/gräddvit retrohjälm med mörk skärm
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-16, 0, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Färgad hjälmrand
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-23, 0);
    ctx.lineTo(-9, 0);
    ctx.stroke();

    // Liten svart hjälmskärm framåt
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(-8.5, 0, 3, 5.5, 0, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
  });
}

// --- Trafikbilar & Packmoppe (tvåvägstrafik) ---
class TrafficCar {
  constructor(path, options = {}) {
    this.path = path;
    this.game = options.game || null;
    this.speed = options.speed || (185 + Math.random() * 55);
    this.variant = options.variant || 'sedan';
    this.color = options.color || '#8e9aaf';
    this.darkColor = options.darkColor || '#5c677d';
    this.lightColor = options.lightColor || '#b8c4d9';
    this.roofColor = options.roofColor || this.color;
    this.cargoType = options.cargoType || 'milk';
    this.length = options.length || (
      this.variant === 'packmoppe' ? 82 :
      this.variant === 'kombi' ? 112 :
      this.variant === 'hatch' ? 92 : 102
    );
    this.width = options.width || (
      this.variant === 'packmoppe' ? 40 :
      this.variant === 'hatch' ? 46 : 48
    );
    this.distance = 0;
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this.active = true;
    this.isSouthbound = options.isSouthbound !== false;
    this.isRally = !!options.isRally;
    this.distance = options.initialDistance || 0;
    this.passedSoundPlayed = false;
    this.hornPlayed = false;
    this.hornVisualTimer = 0;
    this.isEmergencyBraking = false;
    this.emergencyBrakeTimer = 0;
    this.crashInitialSpeed = this.speed;
    this.crashYawDir = 1;
    this.prevTirePos = null;
    this.mopedAudio = null;
  }

  triggerCrashBrake() {
    if (this.isEmergencyBraking) return;
    this.isEmergencyBraking = true;
    this.emergencyBrakeTimer = 0;
    this.crashInitialSpeed = Math.max(150, this.speed);
    this.crashYawDir = Math.random() < 0.5 ? 1 : -1;
    this.prevTirePos = null;
    recordVehicleCrashSkidmarks(this);
  }

  update(deltaTime) {
    if (!this.active) return;

    if (this.isEmergencyBraking) {
      this.emergencyBrakeTimer += deltaTime;
      const decel = this.crashInitialSpeed * 1.45;
      this.speed = Math.max(0, this.speed - decel * deltaTime);
      if (this.speed > 0) {
        this.distance = Math.min(this.path.totalLength - 1, this.distance + this.speed * deltaTime);
        const pt = this.path.getPointAtDistance(this.distance);
        this.x = pt.x;
        this.y = pt.y;
        const skidRatio = Math.min(1, this.emergencyBrakeTimer / 0.7);
        this.angle = pt.angle + Math.sin(skidRatio * Math.PI * 0.65) * 0.14 * this.crashYawDir;
        recordVehicleCrashSkidmarks(this);
      } else if (this.mopedAudio) {
        this.game?.sound?.stopMopedPass(this.mopedAudio);
        this.mopedAudio = null;
      }
      if (this.hornVisualTimer > 0) {
        this.hornVisualTimer = Math.max(0, this.hornVisualTimer - deltaTime);
      }
      return;
    }

    this.distance += this.speed * deltaTime;
    if (this.distance >= this.path.totalLength) {
      if (this.mopedAudio) {
        this.game?.sound?.stopMopedPass(this.mopedAudio);
        this.mopedAudio = null;
      }
      this.active = false;
      return;
    }
    const pt = this.path.getPointAtDistance(this.distance);
    this.x = pt.x;
    this.y = pt.y;
    this.angle = pt.angle;

    // Spela upp passerande billjud (audio/passing-car.mp3) för bilar när de susar förbi korsningen
    if (!this.passedSoundPlayed && this.variant !== 'packmoppe' && this.game && this.game.currentScene === 'KORSNING') {
      const distToCrossing = Math.hypot(this.x - 1445, this.y - 880);
      if (distToCrossing < 460) {
        this.passedSoundPlayed = true;
        this.game.sound?.playPassingCar(this.speed, this.game.camera?.zoom || 1.0);
      }
    }

    // Tuta (car-horn.mp3) om kvinnan befinner sig på asfaltsvägen rakt framför bilen!
    if (this.variant !== 'packmoppe') {
      this.game?.checkCarHorn(this, deltaTime);
    }

    // Spela upp och följ packmoppen med mopedljud (audio/moped-pass.mp3) synkat mot skärmen
    if (this.variant === 'packmoppe' && this.game && this.game.currentScene === 'KORSNING') {
      const distToCrossing = Math.hypot(this.x - 1445, this.y - 880);
      const camX = this.game.camera ? this.game.camera.x : 1445;
      const camY = this.game.camera ? this.game.camera.y : 880;
      const camZoom = this.game.camera?.zoom || 1.0;
      const distToCam = Math.hypot(this.x - camX, this.y - camY);

      // Starta mopedljudet ~3.7 ljudsekunder före korsningen så själva doppler-toppen hamnar mitt i bild!
      const rate = Math.max(0.95, Math.min(1.15, this.speed / 185));
      const triggerDist = Math.min(960, Math.max(580, this.speed * (3.7 / rate)));
      if (!this.passedSoundPlayed && distToCrossing < triggerDist) {
        this.passedSoundPlayed = true;
        this.mopedAudio = this.game.sound?.startMopedPass(this.speed, distToCam, camZoom) || null;
      }

      if (this.mopedAudio) {
        if (this.mopedAudio.paused || this.mopedAudio.ended) {
          this.mopedAudio = null;
        } else {
          this.game.sound?.updateMopedPass(this.mopedAudio, distToCam, camZoom);
        }
      }
    }

    // Fartstreck bakom snabba rally-/sportbilar (Steg 2+)
    if (this.isRally && this.game && Math.random() < 0.5) {
      const cos = Math.cos(this.angle);
      const sin = Math.sin(this.angle);
      this.game.addParticle({
        x: this.x - cos * 50 + (Math.random() - 0.5) * 18,
        y: this.y - sin * 50 + (Math.random() - 0.5) * 18,
        vx: -cos * 55 + (Math.random() - 0.5) * 18,
        vy: -sin * 55 + (Math.random() - 0.5) * 18,
        radius: Math.random() * 4 + 2.2,
        color: 'rgba(254, 240, 138, 0.48)',
        life: 0,
        maxLife: 0.35
      });
    }

    // Tvåtakts-blårök från packmoppens avgasrör!
    if (this.variant === 'packmoppe' && this.game && Math.random() < 0.42) {
      const cos = Math.cos(this.angle);
      const sin = Math.sin(this.angle);
      this.game.addParticle({
        x: this.x - cos * 38 - sin * 8 + (Math.random() - 0.5) * 4,
        y: this.y - sin * 38 + cos * 8 + (Math.random() - 0.5) * 4,
        vx: -cos * 28 + (Math.random() - 0.5) * 16,
        vy: -sin * 28 - 10 + (Math.random() - 0.5) * 14,
        radius: Math.random() * 4.5 + 3,
        color: 'rgba(196, 215, 240, 0.52)',
        life: 0,
        maxLife: 0.72
      });
    }
  }

  draw(ctx) {
    if (!this.active) return;
    if (this.variant === 'packmoppe') {
      drawPackmoppe25D(ctx, this, {
        mainColor: this.color,
        darkColor: this.darkColor,
        cargoType: this.cargoType
      });
      return;
    }
    const hazardBlink = this.isEmergencyBraking && this.speed <= 5 && Math.floor(this.emergencyBrakeTimer * 2) % 2 === 0;
    drawCar25D(ctx, this, {
      variant: this.variant,
      mainColor: this.color,
      darkColor: this.darkColor,
      lightColor: this.lightColor,
      roofColor: this.roofColor,
      isBraking: this.isEmergencyBraking,
      hazardBlink,
      showHeadlightBeams: true,
      isXenon: this.isRally
    });
    drawCarHornWaves(ctx, this);
  }
}

// --- Spelarkaraktär: Kvinna i blå klänning ---
class WomanCharacter {
  constructor(game) {
    this.game = game;
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this.speed = 200; // px/s - Snabb och alert löphastighet
    this.state = 'IN_CAR'; // 'IN_CAR', 'EXITING', 'CONTROLLABLE', 'HIT', 'SAFE'
    this.visible = false;
    this.exitTimer = 0;
    this.walkPhase = 0;
    this.isMoving = false;
    this.hitTimer = 0;
    this.celebrateTimer = 0;
    this.radius = 12; // Kollisionsradie
    this.lives = 3; // 3 hjärtan
    this.invulnerableTimer = 0; // Odödlighetsrespit efter träff

    this.spawnX = 0;
    this.spawnY = 0;
    this.exitStartX = 0;
    this.exitStartY = 0;
    this.targetStepX = 0;
    this.targetStepY = 0;

    // Kontroller
    this.keys = {
      up: false,
      down: false,
      left: false,
      right: false
    };

    // Målzon på andra sidan vägen
    this.goal = {
      x: 1610,
      y: 890,
      radius: 52
    };

    // Sprite-animation (används i både Scen 1 Korsningen & Scen 2 Ängen)
    this.facing = 'RIGHT'; // 'RIGHT', 'LEFT', 'DOWN', 'UP'
    this.spriteAnimFrame = 0;
    this.spriteAnimTimer = 0;
    this.isPicking = false;
    this.pickFrame = 0;
    this.pickTimer = 0;
    this.hasFlower = false;
    this.flowersPicked = 0; // Antal blåklint i famnen just nu (0..4)
    this.maxCarry = 4;
    this.activePatch = null;
    this.velX = 0;
    this.velY = 0;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.crossingSide = 'WEST'; // 'WEST' (bil/gräsplätt) eller 'EAST' (ängssidan)
    this.zoneCooldown = 0; // Förhindrar direkt dubbeltriggning vid scenbyte

    // Fysik för krasch-sekvens vid påkörning (flygning -> studs -> blodig landning)
    this.crashPhase = 'NONE'; // 'NONE', 'FLYING', 'BOUNCING', 'LANDED'
    this.crashVx = 0;
    this.crashVy = 0;
    this.crashZ = 0;
    this.crashVz = 0;
    this.crashSpinAngle = 0;
    this.crashSpinSpeed = 0;
    this.crashTimer = 0;
    this.crashModalShown = false;

    this.setupInput();
  }

  setupInput() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') { this.keys.up = true; e.preventDefault(); }
      if (e.code === 'KeyS' || e.code === 'ArrowDown') { this.keys.down = true; e.preventDefault(); }
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') { this.keys.left = true; e.preventDefault(); }
      if (e.code === 'KeyD' || e.code === 'ArrowRight') { this.keys.right = true; e.preventDefault(); }

      // Interagera / plocka blåklint i Scen 2
      if ((e.code === 'KeyE' || e.code === 'Space') && this.state === 'CONTROLLABLE' && this.game.currentScene === 'ANG') {
        this.interactFlower();
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') this.keys.up = false;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') this.keys.down = false;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.keys.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') this.keys.right = false;
    });

    window.addEventListener('blur', () => {
      this.keys.up = false;
      this.keys.down = false;
      this.keys.left = false;
      this.keys.right = false;
      this.touchMoveX = 0;
      this.touchMoveY = 0;
    });
  }

  interactFlower() {
    if (this.isPicking) return;
    // Kolla först om kvinnan står vid en sällsynt Guldblomma (+1 ❤️) — kan plockas även med full famn!
    const nearbyHeart = this.game.getNearbyHeartFlower(this.x, this.y, 185);
    if (nearbyHeart && this.lives < 3) {
      this.startPickingFlower(nearbyHeart);
      return;
    }
    if (this.flowersPicked >= this.maxCarry) {
      this.game.showToast('💐 Famnen är full (4/4)! Spring ner till vägen och bär hem dem till midsommarstången!');
      return;
    }
    const nearbyPatch = this.game.getNearbyFlowerPatch(this.x, this.y, 185);
    if (nearbyPatch) {
      this.startPickingFlower(nearbyPatch);
    } else {
      this.game.showToast('🌸 Gå närmare en av blåklintsplättarna på ängen!');
    }
  }

  startPickingFlower(patch) {
    if (this.isPicking) return;
    if (!patch.isHeartBonus && this.flowersPicked >= this.maxCarry) {
      this.game.showToast('💐 Famnen är redan full (4/4)! Spring ner till vägen för att gå tillbaka över korsningen!');
      return;
    }
    this.isPicking = true;
    this.activePatch = patch;
    this.pickFrame = 0;
    this.pickTimer = 0;
    this.isMoving = false;
    this.velX = 0;
    this.velY = 0;

    // Vänd henne mot blomman när hon plockar
    if (patch.x < this.x) {
      this.facing = 'LEFT';
    } else {
      this.facing = 'RIGHT';
    }

    if (patch.isHeartBonus) {
      this.game.updateWomanStatus('Kvinna: Plockar sällsynt Guldblomma (+1 ❤️)... ✨');
      this.game.showToast('💛 Plockar Guldblomma (+1 ❤️)...');
    } else {
      this.game.updateWomanStatus(`Kvinna: Plockar blåklint vid ${patch.name}... 🌸`);
      this.game.showToast(`🌸 Plockar blåklint vid ${patch.name}...`);
    }
  }

  exitFromCar(carX, carY, carAngle) {
    // Förarsidan vetter mot vänster sida om bilen (perpendikulär vinkel)
    const perpAngle = carAngle - Math.PI / 2;
    this.exitStartX = carX + Math.cos(perpAngle) * 26;
    this.exitStartY = carY + Math.sin(perpAngle) * 26;
    this.x = this.exitStartX;
    this.y = this.exitStartY;
    this.angle = perpAngle;
    this.visible = true;
    this.state = 'EXITING';
    this.exitTimer = 0;
    this.walkPhase = 0;
    this.isMoving = true;
    this.spriteAnimFrame = 0;
    this.spriteAnimTimer = 0;

    // Slutposition för att hoppa ur den större bilen och stå fritt på den öppna vägkanten norr om träddungen
    this.targetStepX = carX + Math.cos(perpAngle) * 52 + 44;
    this.targetStepY = carY + Math.sin(perpAngle) * 52;
    this.spawnX = this.targetStepX;
    this.spawnY = this.targetStepY;

    // Vänd kvinnan mot vägen så man direkt känner igen hennes silhuett i blå klänning
    this.facing = (this.targetStepX >= this.exitStartX - 10) ? 'RIGHT' : 'LEFT';

    this.game.camera.setOverview();

    this.game.updateWomanStatus('Kvinna: Hoppar ur bilen...');
    this.game.showToast('🚪 Bildörren öppnas... Kvinnan hoppar ut ur bilen!');
  }

  update(deltaTime) {
    if (!this.visible) return;
    if (this.invulnerableTimer > 0) this.invulnerableTimer -= deltaTime;
    if (this.zoneCooldown > 0) this.zoneCooldown -= deltaTime;

    if (this.state === 'EXITING') {
      const exitDuration = 0.78;
      this.exitTimer += deltaTime;
      const t = Math.min(1, this.exitTimer / exitDuration);
      const ease = 1 - Math.pow(1 - t, 2);

      // Mjuk rörelse direkt från förardörren ut på gräset
      this.x = this.exitStartX + (this.targetStepX - this.exitStartX) * ease;
      this.y = this.exitStartY + (this.targetStepY - this.exitStartY) * ease;
      this.walkPhase += deltaTime * 14;

      // Animera löpstegen medan hon hoppar ur bilen
      this.spriteAnimTimer += deltaTime;
      if (this.spriteAnimTimer >= 0.085) {
        this.spriteAnimTimer = 0;
        this.spriteAnimFrame = (this.spriteAnimFrame + 1) % 8;
      }

      if (this.exitTimer >= exitDuration) {
        this.x = this.targetStepX;
        this.y = this.targetStepY;
        this.state = 'CONTROLLABLE';
        this.isMoving = false;
        this.spriteAnimFrame = 0;
        this.spriteAnimTimer = 0;
        this.facing = 'RIGHT';
        this.angle = 0.1; // Tittar mot vägen (öster)

        // Liten landningspuff i gräset
        for (let i = 0; i < 8; i++) {
          this.game.addParticle({
            x: this.x + (Math.random() - 0.5) * 14,
            y: this.y + (Math.random() - 0.5) * 6,
            vx: (Math.random() - 0.5) * 45,
            vy: -Math.random() * 25 - 5,
            radius: Math.random() * 2.5 + 1.2,
            color: 'rgba(134, 239, 172, 0.7)',
            life: 0,
            maxLife: 0.45
          });
        }

        this.game.camera.setOverview();
        this.game.updateWomanStatus('Kvinna: Redo att springa! [WASD/Pilar]');
        this.game.showControlsHint(true);
        this.game.showToast('🏃‍♀️ Spring över vägen! Se upp för bilarna!');
      }
      return;
    }

    if (this.state === 'CONTROLLABLE') {
      // Om kvinna plockar blåklint i Scen 2 (Ängen):
      if (this.isPicking) {
        this.pickTimer += deltaTime;
        const frameDuration = 0.13; // Rapp plockning: 6 ramar * 0.13s = ca 0.78 sekunder
        this.pickFrame = Math.min(5, Math.floor(this.pickTimer / frameDuration));

        // Små glittrande kronbladspartiklar under plockningen
        if (Math.random() < 0.45) {
          this.game.addParticle({
            x: this.x + (Math.random() - 0.5) * 24,
            y: this.y - 20 + (Math.random() - 0.5) * 20,
            vx: (Math.random() - 0.5) * 35,
            vy: -Math.random() * 45 - 15,
            radius: Math.random() * 2.8 + 1.2,
            color: Math.random() < 0.7 ? '#60a5fa' : '#fde047',
            life: 0,
            maxLife: 0.75
          });
        }

        if (this.pickTimer >= frameDuration * 6) {
          this.isPicking = false;
          const pickedPatch = this.activePatch;
          this.activePatch = null;
          if (pickedPatch && pickedPatch.isHeartBonus) {
            pickedPatch.picked = true;
            this.lives = Math.min(3, this.lives + 1);
            this.game.onHeartFlowerPicked(pickedPatch);
          } else {
            this.hasFlower = true;
            this.flowersPicked++;
            if (pickedPatch) {
              pickedPatch.picked = true;
            }
            this.game.onFlowerPicked(pickedPatch, this.flowersPicked);
          }
        }
        return; // Rörelse blockerad under plocksekvensen
      }

      let vx = 0;
      let vy = 0;
      if (this.keys.up) vy -= 1;
      if (this.keys.down) vy += 1;
      if (this.keys.left) vx -= 1;
      if (this.keys.right) vx += 1;

      // Lägg till analog styrspak från mobil/pekskärm om inga tangenter trycks
      if (vx === 0 && vy === 0 && (this.touchMoveX !== 0 || this.touchMoveY !== 0)) {
        vx = this.touchMoveX;
        vy = this.touchMoveY;
      }

      const len = Math.hypot(vx, vy);
      // På Ängen (helkarta 1.0x zoom) behövs högre löphastighet; på Korsningen med full famn (4/4) blir hon ~11% tyngre!
      const carrySlowdown = (this.game.currentScene === 'KORSNING' && this.flowersPicked >= this.maxCarry) ? 0.89 : 1.0;
      const moveSpeed = (this.game.currentScene === 'ANG') ? 410 : (this.speed * carrySlowdown);
      if (len > 0) {
        const speedFactor = Math.min(1, len);
        vx /= len;
        vy /= len;
        this.isMoving = true;
        this.velX = vx * moveSpeed * speedFactor;
        this.velY = vy * moveSpeed * speedFactor;
        const deltaDist = moveSpeed * speedFactor * deltaTime;

        // Separat kollisionstest för X och Y för mjuk glidning längs hinder (träd, bäck, bil, staket, höbalar)
        const obsRadius = (this.game.currentScene === 'KORSNING') ? 14 : 20;
        const wasInObstacle = this.game.isObstacle(this.x, this.y, obsRadius);

        const nextX = this.x + vx * deltaDist;
        const allowEscapeX = wasInObstacle && (
          this.game.currentScene === 'KORSNING'
            ? Math.abs(nextX - 1340) < Math.abs(this.x - 1340)
            : Math.abs(nextX - 1180) > Math.abs(this.x - 1180)
        );
        if (!this.game.isObstacle(nextX, this.y, obsRadius) || allowEscapeX) {
          this.x = nextX;
        }

        const nextY = this.y + vy * deltaDist;
        const allowEscapeY = wasInObstacle && (
          this.game.currentScene === 'KORSNING'
            ? Math.abs(nextY - 825) < Math.abs(this.y - 825)
            : Math.abs(nextY - 1572) > Math.abs(this.y - 1572)
        );
        if (!this.game.isObstacle(this.x, nextY, obsRadius) || allowEscapeY) {
          this.y = nextY;
        }

        // Vänd gradvis mot rörelseriktningen (används i Korsningen)
        const targetAngle = Math.atan2(vy, vx);
        let diff = targetAngle - this.angle;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        this.angle += diff * Math.min(1, deltaTime * 14);

        this.walkPhase += deltaTime * 16;

        // Uppdatera spriteanimering i båda scenerna (Korsningen & Ängen)
        if (Math.abs(vx) >= Math.abs(vy)) {
          this.facing = vx > 0 ? 'RIGHT' : 'LEFT';
        } else {
          this.facing = vy > 0 ? 'DOWN' : 'UP';
        }

        const frameInterval = (this.game.currentScene === 'ANG') ? 0.075 : 0.085;
        this.spriteAnimTimer += deltaTime;
        if (this.spriteAnimTimer >= frameInterval) {
          this.spriteAnimTimer = 0;
          this.spriteAnimFrame = (this.spriteAnimFrame + 1) % 8;
        }

        // Skapa lätta språngpartiklar vid löpning
        if (Math.random() < 0.4) {
          this.game.addParticle({
            x: this.x + (Math.random() - 0.5) * 8,
            y: this.y + 6 + (Math.random() - 0.5) * 4,
            vx: -vx * 25 + (Math.random() - 0.5) * 15,
            vy: -vy * 25 + (Math.random() - 0.5) * 15,
            radius: Math.random() * 2.5 + 1,
            color: this.game.currentScene === 'ANG' ? 'rgba(147, 197, 253, 0.6)' : 'rgba(100, 116, 139, 0.45)',
            life: 0,
            maxLife: 0.35
          });
        }
      } else {
        this.isMoving = false;
        this.velX = 0;
        this.velY = 0;
        this.spriteAnimTimer = 0;
        this.spriteAnimFrame = 0;
      }

      if (this.game.currentScene === 'ANG') {
        // På Ängen: Fri utforskning inom hela den synliga ängen (från bonden ner till vägskylten)
        this.x = Math.max(70, Math.min(2350, this.x));
        this.y = Math.max(360, Math.min(1655, this.y));

        // Ingen zoom i Scen 2 - behåll bilden som den är (zoom 1.0)
        this.game.camera.targetZoom = 1.0;

        // Kontrollera om kvinnan springer ut till vägen (utgångszon längst ner) — kräver FULL FAMN (4/4)!
        const exitZone = this.game.meadowExitZone;
        if (exitZone && this.zoneCooldown <= 0 && this.game.transition.state === 'IDLE') {
          const distToExit = Math.hypot(this.x - exitZone.x, this.y - exitZone.y);
          if (distToExit <= exitZone.radius) {
            if (this.flowersPicked >= this.maxCarry) {
              this.zoneCooldown = 2.0;
              this.game.returnFromMeadow();
            } else {
              this.zoneCooldown = 2.2;
              const missing = this.maxCarry - this.flowersPicked;
              this.game.showToast(`🔒 Du måste plocka alla 4 blåklintar (${this.flowersPicked}/4) innan du får lämna ängen! (${missing} kvar)`);
            }
          }
        }
      } else {
        // I Korsningen: Ge plats för både gräsplätten (midsommarstången) och hela korsningen
        this.x = Math.max(685, Math.min(1720, this.x));
        this.y = Math.max(585, Math.min(1150, this.y));
        this.game.camera.targetZoom = 1.0;

        // 1. Kontrollera om hon levererar blommor till midsommarstången på gräsplätten
        const poleZone = this.game.poleZone;
        if (poleZone && this.flowersPicked > 0 && !this.game.midsommarComplete) {
          const distToPole = Math.hypot(this.x - poleZone.x, this.y - poleZone.y);
          if (distToPole <= poleZone.radius) {
            this.game.deliverFlowersToPole();
          }
        }

        // 2. Kontrollera om hon nått ängsingången på östra sidan av vägen
        const goal = this.game.goal || this.goal;
        const distToGoal = Math.hypot(this.x - goal.x, this.y - goal.y);
        if (distToGoal <= goal.radius && this.zoneCooldown <= 0 && !this.game.midsommarComplete && this.game.transition.state === 'IDLE') {
          if (this.flowersPicked >= this.maxCarry) {
            this.zoneCooldown = 2.0;
            this.game.showToast('💐 Famnen är full (4/4)! Spring över vägen till gräsplätten och bygg på midsommarstången!');
          } else {
            this.reachGoal();
          }
        }
      }
    } else if (this.state === 'HIT') {
      this.hitTimer += deltaTime;
      this.angle += deltaTime * 14;
      if (this.hitTimer > 1.2) {
        this.respawnAtCar();
      }
    } else if (this.state === 'DEAD' && this.crashPhase !== 'NONE') {
      // Animerad kraschsekvens: flyger genom luften -> studsar -> glider & landar i blodpöl
      this.crashTimer += deltaTime;
      const gravity = 780;

      if (this.crashPhase === 'FLYING' || this.crashPhase === 'BOUNCING') {
        this.x += this.crashVx * deltaTime;
        this.y += this.crashVy * deltaTime;
        this.x = Math.max(60, Math.min(this.game.mapWidth - 60, this.x));
        this.y = Math.max(60, Math.min(this.game.mapHeight - 60, this.y));

        this.crashVz -= gravity * deltaTime;
        this.crashZ += this.crashVz * deltaTime;
        this.crashSpinAngle += this.crashSpinSpeed * deltaTime;

        // Droppande blodspår i luften under luftfärden
        if (Math.random() < 0.65) {
          this.game.addParticle({
            x: this.x + (Math.random() - 0.5) * 14,
            y: this.y - this.crashZ - 14 + (Math.random() - 0.5) * 14,
            vx: this.crashVx * 0.15 + (Math.random() - 0.5) * 45,
            vy: this.crashVy * 0.15 + (Math.random() - 0.5) * 45 + 30,
            radius: Math.random() * 3.2 + 1.4,
            color: Math.random() < 0.6 ? '#b91c1c' : '#dc2626',
            life: 0,
            maxLife: 0.55
          });
        }

        // Nedslag i marken!
        if (this.crashZ <= 0) {
          this.crashZ = 0;
          if (this.crashPhase === 'FLYING') {
            // Första nedslaget -> liten studs + blodstänk på marken!
            this.crashPhase = 'BOUNCING';
            this.crashVz = 125;
            this.crashVx *= 0.46;
            this.crashVy *= 0.46;
            this.crashSpinSpeed *= 0.55;
            this.game.camera.triggerShake(7, 0.18);
            this.game.addBloodPool(this.x, this.y, 17, true);

            for (let i = 0; i < 16; i++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 40 + Math.random() * 110;
              this.game.addParticle({
                x: this.x,
                y: this.y - 4,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 20,
                radius: Math.random() * 3.5 + 1.5,
                color: Math.random() < 0.55 ? '#991b1b' : '#dc2626',
                life: 0,
                maxLife: 0.65
              });
            }
          } else {
            // Andra nedslaget -> sladdar kort och landar i en växande blodpöl!
            this.crashPhase = 'LANDED';
            this.crashVz = 0;
            this.crashVx *= 0.45;
            this.crashVy *= 0.45;
            this.crashSpinSpeed = 0;
            this.crashSpinAngle = (this.crashVx >= 0) ? Math.PI / 2 : -Math.PI / 2;
            this.game.camera.triggerShake(4, 0.12);
            this.game.addBloodPool(this.x, this.y, 38, false);

            for (let i = 0; i < 20; i++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 25 + Math.random() * 85;
              this.game.addParticle({
                x: this.x + (Math.random() - 0.5) * 14,
                y: this.y - 2 + (Math.random() - 0.5) * 10,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                radius: Math.random() * 3.5 + 1.5,
                color: Math.random() < 0.5 ? '#7f1d1d' : '#dc2626',
                life: 0,
                maxLife: 0.75
              });
            }
          }
        }
      } else if (this.crashPhase === 'LANDED') {
        // Liten friktionsglidning på marken precis vid landningen
        if (Math.hypot(this.crashVx, this.crashVy) > 5) {
          this.x += this.crashVx * deltaTime;
          this.y += this.crashVy * deltaTime;
          this.x = Math.max(60, Math.min(this.game.mapWidth - 60, this.x));
          this.y = Math.max(60, Math.min(this.game.mapHeight - 60, this.y));
          const damp = Math.pow(0.03, deltaTime);
          this.crashVx *= damp;
          this.crashVy *= damp;
          if (Math.random() < 0.4) {
            this.game.addBloodPool(this.x, this.y, 12, true);
          }
        }
      }

      // Visa Game Over-rutan först när hela flyg-, studs- och landningssekvensen hunnit synas!
      if (!this.crashModalShown && this.crashTimer >= 2.25) {
        this.crashModalShown = true;
        const msg = this.crashByMoped
          ? 'Du blev påkörd av en vrålande packmoppe på landsvägen och flög all världens väg! Akta dig för både bilar och flakmopeder!'
          : 'Du blev påkörd på landsvägen och flög all världens väg! På vägen finns inga extraliv — tajma luckorna i trafiken noggrant!';
        this.game.showEndModal('GAMEOVER', msg);
      }
    } else if (this.state === 'SAFE') {
      this.celebrateTimer += deltaTime;
      this.walkPhase += deltaTime * 6;
      // Konfettipartiklar
      if (this.celebrateTimer < 2.0 && Math.random() < 0.45) {
        const colors = ['#38bdf8', '#fbbf24', '#34d399', '#f472b6', '#60a5fa', '#ec4899'];
        this.game.addParticle({
          x: this.x + (Math.random() - 0.5) * 50,
          y: this.y + (Math.random() - 0.5) * 50,
          vx: (Math.random() - 0.5) * 80,
          vy: -Math.random() * 90 - 25,
          radius: Math.random() * 4 + 2,
          color: colors[Math.floor(Math.random() * colors.length)],
          life: 0,
          maxLife: 1.2
        });
      }
    }
  }

  hitByCar(hittingCar = null) {
    if (this.state !== 'CONTROLLABLE' || this.invulnerableTimer > 0) return;
    // Påkörd av en bil = dramatisk luftfärd, studs, blodig landning och Game Over!
    this.game.sound?.stopGrassRunning();
    this.game.sound?.playCarCrash();
    this.lives = 0;
    this.state = 'DEAD';
    this.hitTimer = 0;
    this.isMoving = false;
    this.keys.up = false;
    this.keys.down = false;
    this.keys.left = false;
    this.keys.right = false;

    // Räkna ut utskjutningsriktning längs den påkörande bilens färdriktning + sidoknuff
    let launchAngle = -0.4;
    let carSpeed = 240;
    if (hittingCar) {
      // Låt den påkörande bilen tvärnita med svarta bromsspår, däckrök och bromsljus!
      if (typeof hittingCar.triggerCrashBrake === 'function') {
        hittingCar.triggerCrashBrake();
      }
      carSpeed = Math.max(200, hittingCar.crashInitialSpeed || hittingCar.speed || hittingCar.currentSpeed || 240);
      const carDirX = Math.cos(hittingCar.angle);
      const carDirY = Math.sin(hittingCar.angle);
      const awayAngle = Math.atan2(this.y - hittingCar.y, this.x - hittingCar.x);
      const blendX = carDirX * 0.78 + Math.cos(awayAngle) * 0.35;
      const blendY = carDirY * 0.78 + Math.sin(awayAngle) * 0.35;
      launchAngle = Math.atan2(blendY, blendX);
    }

    const isMoped = hittingCar && hittingCar.variant === 'packmoppe';
    this.crashByMoped = isMoped;

    const launchSpeed = Math.min(520, Math.max(360, carSpeed * 1.65));
    this.crashPhase = 'FLYING';
    this.crashVx = Math.cos(launchAngle) * launchSpeed;
    this.crashVy = Math.sin(launchAngle) * launchSpeed;
    this.crashZ = 10;
    this.crashVz = 300; // Hög båge genom luften!
    this.crashSpinAngle = 0;
    this.crashSpinSpeed = (this.crashVx >= 0 ? 1 : -1) * 16.5;
    this.crashTimer = 0;
    this.crashModalShown = false;

    // Kameraskakning vid påkörning
    this.game.camera.triggerShake(16, 0.36);

    // Liten initial blodstänk-markering vid kollisionspunkten
    this.game.addBloodPool(this.x, this.y, 14, true);

    if (this.flowersPicked > 0) {
      // Blå kronblad sprängs ut i luften vid kraschen
      for (let i = 0; i < 32; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 150;
        this.game.addParticle({
          x: this.x + (Math.random() - 0.5) * 16,
          y: this.y - 24 + (Math.random() - 0.5) * 16,
          vx: Math.cos(ang) * spd + this.crashVx * 0.25,
          vy: Math.sin(ang) * spd - 50 + this.crashVy * 0.25,
          radius: Math.random() * 3.8 + 2,
          color: Math.random() < 0.8 ? '#3b82f6' : '#93c5fd',
          life: 0,
          maxLife: 1.5
        });
      }
      this.flowersPicked = 0;
      this.hasFlower = false;
    }

    // Kraftig kraschexplosion av röda stänk och gula kollisionsstjärnor
    for (let i = 0; i < 30; i++) {
      const ang = launchAngle + (Math.random() - 0.5) * 1.8;
      const spd = 60 + Math.random() * 180;
      this.game.addParticle({
        x: this.x,
        y: this.y - 22,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        radius: Math.random() * 4.2 + 1.8,
        color: i % 4 === 0 ? '#facc15' : (i % 2 === 0 ? '#dc2626' : '#991b1b'),
        life: 0,
        maxLife: 0.95
      });
    }

    this.game.updateLivesUI();
    this.game.updateFlowerUI();
    this.game.updateWomanStatus(isMoped ? 'Kvinna: PÅKÖRD AV PACKMOPPE! 💀' : 'Kvinna: PÅKÖRD – FLÖG IVÄG! 💀');
    this.game.showToast(isMoped
      ? '💥🛵 PÅKÖRD AV PACKMOPPEN! Kvinnan flög iväg i luften — GAME OVER!'
      : '💥🚗 PÅKÖRD! Kvinnan flög iväg i luften — GAME OVER!');
  }

  takeShotDamage(sourceX, sourceY) {
    if (this.invulnerableTimer > 0 || this.state === 'DEAD' || this.state === 'IN_CAR' || this.game.transition.state !== 'IDLE') return;

    this.lives--;
    this.invulnerableTimer = 1.6;

    // Tappa alla plockade blommor vid träff!
    if (this.flowersPicked > 0 || this.hasFlower) {
      for (let i = 0; i < 28; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 130;
        this.game.addParticle({
          x: this.x + (Math.random() - 0.5) * 20,
          y: this.y - 80 + (Math.random() - 0.5) * 40,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 30,
          radius: Math.random() * 3.5 + 2,
          color: Math.random() < 0.85 ? '#3b82f6' : '#93c5fd',
          life: 0,
          maxLife: 1.4
        });
      }
      this.flowersPicked = 0;
      this.hasFlower = false;
      this.game.resetFlowerPatches();
    }

    // Knuff / rekyl bort från skottet
    const pushAngle = Math.atan2(this.y - sourceY, this.x - sourceX);
    this.x += Math.cos(pushAngle) * 40;
    this.y += Math.sin(pushAngle) * 40;
    this.x = Math.max(80, Math.min(2340, this.x));
    this.y = Math.max(120, Math.min(1680, this.y));

    // Stjärnpartiklar runt huvudet
    for (let i = 0; i < 16; i++) {
      this.game.addParticle({
        x: this.x,
        y: this.y - 140,
        vx: (Math.random() - 0.5) * 80,
        vy: (Math.random() - 0.5) * 80,
        radius: Math.random() * 3 + 2,
        color: '#facc15',
        life: 0,
        maxLife: 0.9
      });
    }

    this.game.updateLivesUI();
    this.game.updateFlowerUI();

    if (this.lives > 0) {
      this.game.showToast(`💥 AJ! Bonden sköt dig! Du tappade blommorna — nya blåklintar växte upp på ängen! (${'❤️'.repeat(this.lives)})`);
      this.game.updateWomanStatus(`Kvinna: Skjuten! Plocka 4/4 nya blåklintar (❤️ x ${this.lives})`);
    } else {
      this.state = 'DEAD';
      this.isMoving = false;
      this.game.showToast('💀 GAME OVER! Bonden sänkte dig och drev bort dig från ängen!');
      this.game.updateWomanStatus('Kvinna: GAME OVER!');
      setTimeout(() => {
        this.game.showEndModal('GAMEOVER', 'Bonden fick in en fullträff och drev bort dig från ängen. Ta skydd bakom höbalarna och vägskylten!');
      }, 900);
    }
  }

  respawnAtCar() {
    if (this.crossingSide === 'EAST') {
      // Återuppstå på ängssidan av vägen (redo att antingen korsa hem eller gå in på ängen igen)
      this.x = 1585;
      this.y = 890;
      this.angle = Math.PI;
      this.facing = 'LEFT';
      this.zoneCooldown = 1.6;
    } else {
      this.x = this.spawnX || 1113;
      this.y = this.spawnY || 800;
      this.angle = 0.1;
      this.facing = 'RIGHT';
    }
    this.isMoving = false;
    this.spriteAnimFrame = 0;
    this.spriteAnimTimer = 0;
    this.invulnerableTimer = 1.2;
    this.crashPhase = 'NONE';
    this.crashZ = 0;
    this.crashSpinAngle = 0;
    this.crashModalShown = false;
    this.state = 'CONTROLLABLE';
    this.game.camera.setOverview();
    this.game.updateWomanStatus('Kvinna: Styrbar! [WASD/Piltangenter]');
    this.game.showToast(this.crossingSide === 'EAST'
      ? '🚶‍♀️ Tillbaka vid ängskanten! Plocka nya blommor på ängen eller spring över vägen!'
      : '🚶‍♀️ Försök korsa vägen igen! Se upp för bilarna från båda hållen!');
  }

  reachGoal() {
    if (this.state === 'SAFE') return;
    this.state = 'SAFE';
    this.celebrateTimer = 0;
    this.isMoving = false;
    this.game.updateWomanStatus('Kvinna: FRAMME! Säker över vägen! 🎉');
    this.game.showToast('🎉 Du klarade det! Reser vidare till Ängen...');

    // Festliga konfettipartiklar
    for (let i = 0; i < 30; i++) {
      const colors = ['#38bdf8', '#fbbf24', '#34d399', '#f472b6', '#60a5fa', '#ec4899'];
      this.game.addParticle({
        x: this.x + (Math.random() - 0.5) * 40,
        y: this.y + (Math.random() - 0.5) * 40,
        vx: (Math.random() - 0.5) * 120,
        vy: -Math.random() * 140 - 40,
        radius: Math.random() * 4 + 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0,
        maxLife: 1.5
      });
    }

    // Mjuk övergång till Scen 2 (Ängen / BakMap_Ang.jpg)
    setTimeout(() => {
      this.game.switchScene('ANG');
    }, 1000);
  }

  draw(ctx) {
    if (!this.visible) return;

    if (this.game.assets.womanSpriteSheet) {
      this.drawPixelSprite(ctx);
      return;
    }

    this.drawVectorCharacter(ctx);
  }

  drawPixelSprite(ctx) {
    const isCrossing = this.game.currentScene === 'KORSNING';
    const aspectComp = this.game.camera ? this.game.camera.getSpriteAspectComp(this.game.canvas) : 1;

    ctx.save();
    ctx.translate(this.x, this.y);
    if (aspectComp !== 1) {
      ctx.scale(aspectComp, 1);
    }
    if (isCrossing) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
    }

    // Blinka vid skada / respit eller påkörning
    if ((this.invulnerableTimer > 0 && Math.floor(this.invulnerableTimer * 14) % 2 === 0) ||
        (this.state === 'HIT' && Math.floor(this.hitTimer * 16) % 2 === 0)) {
      ctx.globalAlpha = 0.45;
    }

    // Mjuk perspektivskalning anpassad efter respektive scen:
    let perspectiveScale;
    let dh;
    if (isCrossing) {
      // I Scen 1 (Korsningen): Tydlig och igenkännbar 3/4 pixel-sprite i helvy i harmoni med kartan och bilarna
      const t = Math.max(0, Math.min(1, (this.y - 680) / (1150 - 680)));
      dh = Math.round(92 + t * 12);
      perspectiveScale = dh / 320;
    } else {
      // I Scen 2 (Ängen): Vid vägen i förgrunden (y = 1550) ca 320 px hög, uppe på kullen (y = 550) ca 230 px
      const t = Math.max(0, Math.min(1, (this.y - 550) / (1550 - 550)));
      perspectiveScale = 0.72 + t * 0.28;
      dh = Math.round(320 * perspectiveScale);
    }

    // Hopp-, krasch- och rekylhöjd
    let hopY = 0;
    let tiltAngle = 0;
    if (this.state === 'EXITING') {
      const exitT = Math.min(1, this.exitTimer / 0.85);
      hopY = -Math.sin(exitT * Math.PI) * 14;
    } else if (this.state === 'SAFE') {
      hopY = -Math.abs(Math.sin(this.celebrateTimer * 9)) * 10;
    } else if (this.state === 'HIT') {
      hopY = -Math.abs(Math.sin(this.hitTimer * 8)) * 10;
      tiltAngle = Math.sin(this.hitTimer * 20) * 0.32;
    } else if (this.state === 'DEAD') {
      if (this.crashPhase === 'FLYING' || this.crashPhase === 'BOUNCING') {
        hopY = -this.crashZ;
        tiltAngle = this.crashSpinAngle;
      } else {
        tiltAngle = this.crashSpinAngle || (Math.PI / 2);
        hopY = 4;
      }
    }

    // 1. Skugga på marken under fötterna (krymper realistiskt ju högre upp i luften hon flyger)
    const shadowScale = Math.max(0.35, 1 + hopY / 110);
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.44)';
    ctx.beginPath();
    ctx.ellipse(0, isCrossing ? 2 : 4, 52 * perspectiveScale * shadowScale, 19 * perspectiveScale * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Beräkna ram från spritearket (8 kolumner, 5 rader)
    const colW = 2426 / 8; // 303.25 px
    const rowH = 1760 / 5; // 352 px
    let row = 4;
    let col = 0;
    let flipX = false;

    if (this.isPicking) {
      row = 3;
      col = Math.max(0, Math.min(5, this.pickFrame));
      flipX = (this.facing === 'LEFT');
    } else if (this.state === 'HIT' || this.state === 'SAFE') {
      row = 4;
      col = 0;
      flipX = false;
    } else if (this.isMoving || this.state === 'EXITING') {
      col = this.spriteAnimFrame;
      if (this.facing === 'RIGHT') {
        row = 0;
        flipX = false;
      } else if (this.facing === 'LEFT') {
        row = 0;
        flipX = true;
      } else if (this.facing === 'DOWN') {
        row = 1;
        flipX = false;
      } else if (this.facing === 'UP') {
        row = 2;
        flipX = false;
      }
    } else {
      // Står stilla (Idle)
      if (this.flowersPicked > 0) {
        row = 3;
        col = 5; // Håller blåklinten stolt framför sig i båda scenerna!
        flipX = (this.facing === 'LEFT');
      } else if (this.facing === 'UP') {
        row = 2; // Visar ryggen till spelaren
        col = 0;
        flipX = false;
      } else if (this.facing === 'LEFT') {
        row = 4; // Står stadigt vänd åt vänster
        col = 0;
        flipX = true;
      } else {
        row = 4; // Står stadigt vänd framåt/höger
        col = 0;
        flipX = false;
      }
    }

    const sx = col * colW;
    const sy = row * rowH;
    const sw = colW;
    const sh = rowH;

    // Rita figuren med fötterna centrerade på markplanet
    const dw = Math.round(dh * (colW / rowH));
    const dx = -dw / 2;
    const dy = -dh + Math.round(12 * perspectiveScale);

    ctx.save();
    if (this.state === 'DEAD' && (this.crashPhase === 'FLYING' || this.crashPhase === 'BOUNCING')) {
      // Rotera runt kroppens mittpunkt när hon snurrar genom luften!
      const centerY = -dh * 0.45;
      ctx.translate(0, hopY + centerY);
      ctx.rotate(tiltAngle);
      ctx.translate(0, -centerY);
    } else if (this.state === 'DEAD') {
      // Ligger utslagen på marken i blodpölen
      const centerY = -dh * 0.35;
      ctx.translate(0, hopY + centerY);
      ctx.rotate(tiltAngle);
      ctx.translate(0, -centerY);
    } else {
      ctx.translate(0, hopY);
      if (tiltAngle !== 0) {
        ctx.rotate(tiltAngle);
      }
    }
    if (flipX) {
      ctx.scale(-1, 1);
    }
    ctx.drawImage(this.game.assets.womanSpriteSheet, sx, sy, sw, sh, dx, dy, dw, dh);

    // Blodfläckar på figuren efter kraschen
    if (this.state === 'DEAD' && this.crashPhase !== 'NONE') {
      ctx.fillStyle = 'rgba(185, 28, 28, 0.85)';
      ctx.beginPath();
      ctx.ellipse(-dw * 0.08, -dh * 0.48, Math.max(3, dw * 0.12), Math.max(2, dh * 0.06), 0.4, 0, Math.PI * 2);
      ctx.ellipse(dw * 0.1, -dh * 0.28, Math.max(2.5, dw * 0.09), Math.max(2, dh * 0.05), -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(127, 29, 29, 0.9)';
      ctx.beginPath();
      ctx.arc(dw * 0.02, -dh * 0.62, Math.max(2, dw * 0.06), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Snurrande stjärnor ovanför huvudet vid skada / omtumling / död
    if (this.invulnerableTimer > 0 || this.state === 'HIT' || this.state === 'DEAD') {
      ctx.fillStyle = '#facc15';
      const starAng = performance.now() * 0.012;
      const orbitX = Math.max(12, 30 * perspectiveScale);
      const orbitY = Math.max(4, 10 * perspectiveScale);
      const starRadius = Math.max(2.2, 3.5 * perspectiveScale);
      for (let s = 0; s < 3; s++) {
        const sa = starAng + (s * (Math.PI * 2 / 3));
        const starX = Math.cos(sa) * orbitX;
        const starY = -dh + hopY - 6 + Math.sin(sa) * orbitY;
        ctx.beginPath();
        ctx.arc(starX, starY, starRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Liten blombukett-indikator ovanför kvinnan när hon bär blåklint
    if (this.flowersPicked > 0 && this.state !== 'DEAD') {
      ctx.save();
      const badgeY = -dh + hopY - (isCrossing ? 16 : 18);
      const label = `🌸 ${this.flowersPicked}/${this.maxCarry}`;
      ctx.font = isCrossing ? '700 15px Outfit, sans-serif' : '700 16px Outfit, sans-serif';
      const w = ctx.measureText(label).width + (isCrossing ? 16 : 18);
      const h = isCrossing ? 24 : 26;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = this.flowersPicked >= this.maxCarry ? '#facc15' : '#60a5fa';
      ctx.lineWidth = isCrossing ? 1.8 : 2;
      ctx.beginPath();
      ctx.roundRect(-w / 2, badgeY - h / 2, w, h, h / 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, badgeY + 0.5);
      ctx.restore();
    }

    ctx.restore();

    // 3. Om nära en blåklintsplätt eller Guldblomma på ängen och inte redan plockar, visa interaktionsprompt!
    if (!isCrossing && !this.isPicking) {
      const nearHeart = this.lives < 3 ? this.game.getNearbyHeartFlower(this.x, this.y, 185) : null;
      const nearPatch = nearHeart || (this.flowersPicked < this.maxCarry ? this.game.getNearbyFlowerPatch(this.x, this.y, 185) : null);
      if (nearPatch) {
        this.drawFlowerPrompt(ctx, nearPatch, dh);
      }
    }
  }

  drawFlowerPrompt(ctx, patch, charHeight = 300) {
    const aspectComp = this.game.camera ? this.game.camera.getSpriteAspectComp(this.game.canvas) : 1;
    ctx.save();
    ctx.translate(this.x, this.y - charHeight - 22);
    if (aspectComp !== 1) {
      ctx.scale(aspectComp, 1);
    }

    const pulse = 1.0 + Math.sin(performance.now() * 0.006) * 0.04;
    ctx.scale(pulse, pulse);

    const text = patch.isHeartBonus
      ? `Tryck [E] / Mellanslag för Guldblomma (+1 ❤️) ✨`
      : `Tryck [E] / Mellanslag för att plocka blåklint 🌸`;
    ctx.font = '600 14px Outfit, sans-serif';
    const textMetrics = ctx.measureText(text);
    const boxW = textMetrics.width + 26;
    const boxH = 34;

    // Bakgrundsbubbla (utan tung shadowBlur för hög FPS)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.9)';
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    // Liten pil nedåt
    ctx.beginPath();
    ctx.moveTo(-6, boxH / 2);
    ctx.lineTo(0, boxH / 2 + 7);
    ctx.lineTo(6, boxH / 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.fill();
    ctx.stroke();

    // Text
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 0);

    ctx.restore();
  }

  drawVectorCharacter(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // 1. Skugga på marken
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 5, 13, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.rotate(this.angle);

    const legSwing = this.isMoving ? Math.sin(this.walkPhase) * 8.5 : 0;
    const armSwing = this.isMoving ? Math.cos(this.walkPhase) * 7.5 : 0;
    const hairSway = this.isMoving ? Math.sin(this.walkPhase * 0.9) * 2.5 : 0;

    // 2. Ben / Fötter (Svarta skor)
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(-4.5, legSwing, 2.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(4.5, -legSwing, 2.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Blå Klänning (Kjol med djup och veck)
    const skirtGrad = ctx.createLinearGradient(-10, 0, 10, 0);
    skirtGrad.addColorStop(0, '#1d4ed8');
    skirtGrad.addColorStop(0.5, '#3b82f6');
    skirtGrad.addColorStop(1, '#1e40af');
    ctx.fillStyle = skirtGrad;

    ctx.beginPath();
    ctx.moveTo(-5, -4);
    ctx.lineTo(5, -4);
    ctx.lineTo(10 + legSwing * 0.2, 8);
    ctx.lineTo(-10 - legSwing * 0.2, 8);
    ctx.closePath();
    ctx.fill();

    // Kantlinje på kjolen
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-10 - legSwing * 0.2, 8);
    ctx.lineTo(10 + legSwing * 0.2, 8);
    ctx.stroke();

    // 4. Överkropp / Livstycke i blå klänning
    ctx.fillStyle = '#1e40af';
    ctx.beginPath();
    ctx.roundRect(-6.5, -8, 13, 8, 3);
    ctx.fill();

    // 5. Armar och Händer
    ctx.fillStyle = '#fbcfe8'; // Hudton
    ctx.beginPath();
    ctx.ellipse(-7.5, -armSwing * 0.7, 2.2, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(7.5, armSwing * 0.7, 2.2, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 6. Huvud & Hår
    // Huvud (hudton)
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, -6.5, 4.8, 0, Math.PI * 2);
    ctx.fill();

    // Hår (Gyllenblond frisyr)
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.arc(0, -7.5, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Hästsvans / tofs bakåt som svänger vid löpning
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.ellipse(-0.5 + hairSway, -12, 3.2, 5.5, hairSway * 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Hårrosett i blått
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-2.5, -10, 5, 2.2);

    // 7. Om träffad: stjärnor snurrande
    if (this.state === 'HIT') {
      ctx.fillStyle = '#facc15';
      const starAng = this.hitTimer * 9;
      for (let s = 0; s < 3; s++) {
        const sa = starAng + (s * (Math.PI * 2 / 3));
        const sx = Math.cos(sa) * 16;
        const sy = Math.sin(sa) * 16;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }
}

// --- Bonde med Hagelgevär (Vaktar Ängen i Scen 2) ---
class FarmerCharacter {
  constructor(game) {
    this.game = game;
    this.x = 1650;
    this.y = 605; // Uppe vid kullen och traktorvägen bakom staketet (alltid synlig i 16:9!)
    this.patrolMinX = 1420;
    this.patrolMaxX = 1880;
    this.speed = 95; // px/s
    this.direction = 1; // 1 = höger, -1 = vänster
    this.facing = 'LEFT'; // 'LEFT' or 'RIGHT'
    this.state = 'PATROL'; // 'PATROL', 'AIM', 'SHOOT', 'RELOAD', 'IDLE'
    this.stateTimer = 0;
    this.shootCooldown = 2.0; // Fördröjning innan första skott
    this.shotsRemaining = 1; // 2 skott i följd (dubbelpipa) efter att stången växt första gången (Steg 1, 8+ blommor)
    this.animFrame = 0;
    this.animTimer = 0;

    this.speechText = '';
    this.speechTimer = 0;

    this.pellets = [];
  }

  reset() {
    const stage = this.game ? (this.game.midsommarStage || 0) : 0;
    this.x = 1650;
    this.y = stage >= 4 ? 645 : (stage >= 3 ? 635 : (stage >= 2 ? 620 : 605));
    this.patrolMinX = stage >= 4 ? 1040 : (stage >= 2 ? 1220 : 1420);
    this.patrolMaxX = stage >= 4 ? 2050 : (stage >= 2 ? 1980 : 1880);
    this.direction = 1;
    this.facing = 'LEFT';
    this.state = 'PATROL';
    this.stateTimer = 0;
    this.shootCooldown = stage >= 4 ? 1.5 : (stage >= 2 ? 1.9 : 2.3);
    this.shotsRemaining = 1;
    this.speechText = '';
    this.speechTimer = 0;
    this.pellets = [];
  }

  getLeadTarget(woman) {
    // Sikta rakt på kvinnans nuvarande position (ingen framförhållning) så spelaren kan finta och ducka skotten!
    return { x: woman.x, y: woman.y - 120 };
  }

  update(deltaTime, woman) {
    if (this.game.currentScene !== 'ANG') return;

    if (this.speechTimer > 0) {
      this.speechTimer -= deltaTime;
    }

    const distToWoman = Math.hypot(this.x - woman.x, this.y - woman.y);
    const womanOnMeadow = woman.y < 1565 && woman.visible && woman.state === 'CONTROLLABLE';
    const diff = this.game.getDifficultyLevel ? this.game.getDifficultyLevel() : 0;
    const stage = this.game.midsommarStage || 0;
    const scaledDiff = Math.min(3, diff);
    const scaledStage = Math.min(2, Math.max(0, stage - 1));
    // Anpassa patrullområde & aggressivitet efter midsommarstångens byggsteg (4 / 8 / 12 / 16 / 20)
    const targetY = stage >= 4 ? 645 : (stage >= 3 ? 635 : (stage >= 2 ? 620 : 605));
    if (Math.abs(this.y - targetY) > 1) {
      this.y += (targetY - this.y) * Math.min(1, deltaTime * 2);
    }
    this.patrolMinX = stage >= 4 ? 1040 : (stage >= 2 ? 1220 : 1420);
    this.patrolMaxX = stage >= 4 ? 2050 : (stage >= 2 ? 1980 : 1880);

    const currentSpeed = 115 + scaledDiff * 18 + scaledStage * 28;
    const aimTime = Math.max(0.85, 1.25 - scaledDiff * 0.06 - scaledStage * 0.09);
    const reloadCooldown = Math.max(1.2, 2.5 - scaledDiff * 0.22 - scaledStage * 0.32);

    // 1. AI-tillståndsmaskin
    if (this.state === 'PATROL') {
      this.shootCooldown -= deltaTime;
      this.x += this.direction * currentSpeed * deltaTime;
      if (this.x >= this.patrolMaxX) {
        this.x = this.patrolMaxX;
        this.direction = -1;
      } else if (this.x <= this.patrolMinX) {
        this.x = this.patrolMinX;
        this.direction = 1;
      }
      this.facing = this.direction > 0 ? 'RIGHT' : 'LEFT';

      this.animTimer += deltaTime;
      if (this.animTimer >= 0.12) {
        this.animTimer = 0;
        this.animFrame = (this.animFrame + 1) % 8;
      }

      // Om kvinnan rör sig på ängen (även långt nere nedanför staketet) -> börja sikta!
      if (womanOnMeadow && distToWoman < 2200 && this.shootCooldown <= 0) {
        this.state = 'AIM';
        this.stateTimer = aimTime;
        this.shotsRemaining = stage >= 2 ? 2 : 1; // Dubbelpipa från 8+ blommor (Steg 2: tvärslån uppe)!
        this.facing = woman.x < this.x ? 'LEFT' : 'RIGHT';
        const phrases = stage >= 4
          ? ['🔥 NU FÅR DU DUBBELPIPAN!', '💢 DU KOMMER INTE UNDAN!', '💥 RÖR INTE MIN BLÅKLINT!']
          : (stage >= 2
            ? ['💥 DUBBELSKOTT PÅ GÅNG!', '🌾 STICK FRÅN MIN ÅKER!', '💢 HÄR PLOCKAS INGA BLOMMOR!']
            : ['💥 Ge fan i min blåklint!', '🌾 Stick från min åker!', '💢 Här plockas inga blommor!', '🪓 Hörru du! Låt bli blommorna!']);
        this.speechText = phrases[Math.floor(Math.random() * phrases.length)];
        this.speechTimer = 2.2;
        this.game.sound?.playFarmerAngry(0.5);
      }
    } else if (this.state === 'AIM') {
      this.stateTimer -= deltaTime;
      this.facing = woman.x < this.x ? 'LEFT' : 'RIGHT';

      // När sikttiden löpt ut -> avfyra första skottet!
      if (this.stateTimer <= 0) {
        this.fireShot(woman);
        this.shotsRemaining = Math.max(0, this.shotsRemaining - 1);
        this.state = 'SHOOT';
        this.stateTimer = this.shotsRemaining > 0 ? 0.24 : 0.28;
      }
    } else if (this.state === 'SHOOT') {
      this.stateTimer -= deltaTime;
      if (this.stateTimer <= 0) {
        if (this.shotsRemaining > 0 && womanOnMeadow) {
          // Andra pipan i dubbelskottet!
          this.facing = woman.x < this.x ? 'LEFT' : 'RIGHT';
          this.fireShot(woman);
          this.shotsRemaining = 0;
          this.state = 'SHOOT';
          this.stateTimer = 0.28;
        } else {
          this.state = 'RELOAD';
          this.stateTimer = 0.8; // Ladda om
          this.shootCooldown = reloadCooldown;
        }
      }
    } else if (this.state === 'RELOAD') {
      this.stateTimer -= deltaTime;
      if (this.stateTimer <= 0) {
        this.state = 'PATROL';
      }
    }

    // 2. Uppdatera hagelkorn (pellets)
    for (let i = this.pellets.length - 1; i >= 0; i--) {
      const p = this.pellets[i];
      p.x += p.vx * deltaTime;
      p.y += p.vy * deltaTime;
      p.life += deltaTime;

      // Rökspår bakom hagelkorn
      if (Math.random() < 0.3) {
        this.game.addParticle({
          x: p.x,
          y: p.y,
          vx: (Math.random() - 0.5) * 15,
          vy: (Math.random() - 0.5) * 15,
          radius: Math.random() * 2 + 1,
          color: 'rgba(203, 213, 225, 0.45)',
          life: 0,
          maxLife: 0.4
        });
      }

      // Kontrollera skyddskollision (Cover check mot höbalar, staket och vägskylt)
      if (this.game.isCoverObstacle(p.x, p.y)) {
        // Skottet träffade en höbal eller staketet!
        // Skapa partiklar (hö/träflis)
        for (let k = 0; k < 6; k++) {
          this.game.addParticle({
            x: p.x,
            y: p.y,
            vx: -p.vx * 0.15 + (Math.random() - 0.5) * 60,
            vy: -p.vy * 0.15 + (Math.random() - 0.5) * 60,
            radius: Math.random() * 3 + 1.5,
            color: p.y < 650 ? '#fde047' : '#d97706', // gul hö eller brunt trä
            life: 0,
            maxLife: 0.5
          });
        }
        this.pellets.splice(i, 1);
        continue;
      }

      // Kontrollera träff på kvinnan
      const dx = p.x - woman.x;
      const dy = p.y - (woman.y - 120);
      const dist = Math.hypot(dx, dy);

      if (dist < 50 && woman.visible && woman.state === 'CONTROLLABLE') {
        woman.takeShotDamage(this.x, this.y);
        this.pellets.splice(i, 1);
        continue;
      }

      // Ta bort pellets om de flugit för långt eller nått maxLife
      if (p.life >= p.maxLife || p.y > 1750 || p.x < 0 || p.x > 2426) {
        this.pellets.splice(i, 1);
      }
    }
  }

  fireShot(woman) {
    this.game.sound?.playGunShot();

    const barrelX = this.x + (this.facing === 'RIGHT' ? 85 : -85);
    const barrelY = this.y - 145; // Gevärsmynningens höjd

    const aimTarget = this.getLeadTarget(woman);
    const targetX = aimTarget.x;
    const targetY = aimTarget.y;
    const baseAngle = Math.atan2(targetY - barrelY, targetX - barrelX);

    // Mynningsflamma och krutrök
    for (let i = 0; i < 18; i++) {
      const ang = baseAngle + (Math.random() - 0.5) * 0.8;
      const spd = 70 + Math.random() * 120;
      this.game.addParticle({
        x: barrelX,
        y: barrelY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: Math.random() * 5 + 3,
        color: Math.random() < 0.6 ? '#f97316' : (Math.random() < 0.5 ? '#facc15' : 'rgba(148, 163, 184, 0.7)'),
        life: 0,
        maxLife: 0.65
      });
    }

    // Skjut en snabb, farlig hagelsvärm som ökar för varje vända (5 -> 6 -> 7 -> 8 -> 9 korn) över hela ängen
    const diff = this.game.getDifficultyLevel ? this.game.getDifficultyLevel() : 0;
    const pelletCount = Math.min(9, 5 + Math.floor((diff + 1) / 2));
    const basePelletSpeed = 980 + diff * 80;
    for (let i = 0; i < pelletCount; i++) {
      const spread = (Math.random() - 0.5) * (0.15 + diff * 0.015); // Naturlig hagelspridning
      const angle = baseAngle + spread;
      const speed = basePelletSpeed + (Math.random() - 0.5) * 75;

      this.pellets.push({
        x: barrelX,
        y: barrelY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: 3.4
      });
    }
  }

  draw(ctx) {
    if (this.game.currentScene !== 'ANG' || !this.game.assets.farmerSpriteSheet) return;

    ctx.save();
    ctx.translate(this.x, this.y);

    // 2.5D perspektivskalning som matchar kullen
    const t = Math.max(0, Math.min(1, (this.y - 550) / (1550 - 550)));
    const perspectiveScale = 0.72 + t * 0.28;
    const dh = Math.round(320 * perspectiveScale);
    const aspectComp = this.game.camera ? this.game.camera.getSpriteAspectComp(this.game.canvas) : 1;

    // Kompensera breddförhållande för bondens figur, skugga, pratbubbla & mynningsflamma så han aldrig blir utdragen
    ctx.save();
    if (aspectComp !== 1) {
      ctx.scale(aspectComp, 1);
    }

    // Skugga på marken
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 52 * perspectiveScale, 19 * perspectiveScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sprite-ram från arket (8 kolumner, 5 rader)
    const colW = 2426 / 8; // 303.25
    const rowH = 1760 / 5; // 352
    let row = 0;
    let col = 0;
    let flipX = (this.facing === 'LEFT');

    if (this.state === 'SHOOT') {
      row = 3;
      col = 4; // Avfyra med mynningsflamma!
    } else if (this.state === 'AIM') {
      row = 3;
      col = 2; // Sikta geväret rakt fram
    } else if (this.state === 'RELOAD') {
      row = 3;
      col = 6; // Rekyl / ladda om
    } else if (this.state === 'PATROL') {
      row = 0;
      col = this.animFrame;
    } else {
      row = 4;
      col = 0; // Stå still
    }

    const sx = col * colW;
    const sy = row * rowH;
    const sw = colW;
    const sh = rowH;

    const dw = Math.round(dh * (colW / rowH));
    const dx = -dw / 2;
    const dy = -dh + Math.round(12 * perspectiveScale);

    if (flipX) {
      ctx.save();
      ctx.scale(-1, 1);
      ctx.drawImage(this.game.assets.farmerSpriteSheet, sx, sy, sw, sh, dx, dy, dw, dh);
      ctx.restore();
    } else {
      ctx.drawImage(this.game.assets.farmerSpriteSheet, sx, sy, sw, sh, dx, dy, dw, dh);
    }

    // Pratbubbla om han ropar
    if (this.speechTimer > 0 && this.speechText) {
      this.drawSpeechBubble(ctx, this.speechText, dh);
    }

    // Tydlig mynningsflamma precis när skottet brinner av!
    if (this.state === 'SHOOT') {
      const barrelX = (this.facing === 'RIGHT' ? 85 : -85);
      const barrelY = -145 * perspectiveScale;
      ctx.save();
      ctx.translate(barrelX, barrelY);
      const flashScale = 0.85 + (this.stateTimer / 0.28) * 0.55;
      ctx.scale(flashScale, flashScale);
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const r = (i % 2 === 0) ? 28 : 11;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore(); // Avsluta breddkompensation före världskoordinaternas siktlinje

    // Siktlinje (röd prickad linje sista 0.78s av AIM så man hinner läsa siktet och finta!)
    if (this.state === 'AIM' && this.stateTimer < 0.78) {
      const barrelX = (this.facing === 'RIGHT' ? 85 : -85) * aspectComp;
      const barrelY = -145 * perspectiveScale;
      const aimTarget = this.getLeadTarget(this.game.woman);
      const relTargetX = aimTarget.x - this.x;
      const relTargetY = aimTarget.y - this.y;

      ctx.save();
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.82)';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(barrelX, barrelY);
      ctx.lineTo(relTargetX, relTargetY);
      ctx.stroke();

      // Varningskryss vid målet
      ctx.setLineDash([]);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(relTargetX, relTargetY, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  drawSpeechBubble(ctx, text, charHeight) {
    ctx.save();
    ctx.translate(0, -charHeight - 26);

    const pulse = 1.0 + Math.sin(performance.now() * 0.008) * 0.04;
    ctx.scale(pulse, pulse);

    ctx.font = 'bold 15px Outfit, sans-serif';
    const metrics = ctx.measureText(text);
    const boxW = metrics.width + 28;
    const boxH = 36;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.96)';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.2;

    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    // Spets nedåt
    ctx.beginPath();
    ctx.moveTo(-6, boxH / 2);
    ctx.lineTo(0, boxH / 2 + 8);
    ctx.lineTo(6, boxH / 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.96)';
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 0);

    ctx.restore();
  }

  drawPellets(ctx) {
    if (this.pellets.length === 0) return;

    ctx.save();
    ctx.lineCap = 'round';
    this.pellets.forEach(p => {
      const spd = Math.hypot(p.vx, p.vy) || 1;
      const nx = p.vx / spd;
      const ny = p.vy / spd;
      const tailLen = 46;
      const tx = p.x - nx * tailLen;
      const ty = p.y - ny * tailLen;

      // 1. Mörk kontrastkontur bakom spårstrecket (syns tydligt mot ljusa sommarängen!)
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      // 2. Eldröd-orange spårljusstrimma
      const grad = ctx.createLinearGradient(tx, ty, p.x, p.y);
      grad.addColorStop(0, 'rgba(239, 68, 68, 0.08)');
      grad.addColorStop(0.55, '#f97316');
      grad.addColorStop(1, '#fef08a');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      // 3. Tydlig, konturerad hagelkula längst fram
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }
}

// --- Blå Bil: Kör snabbt, har bråttom, tvärnitar och parkerar slarvigt i gräset ---
class BlueCar {
  constructor(path, game) {
    this.path = path;
    this.game = game;
    this.maxSpeed = 430; // Mycket hög hastighet för att kännas stressad
    this.currentSpeed = 430;
    this.length = 102;
    this.width = 48;

    this.distance = 0;
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this.driftAngle = 0; // Vinkelavvikelse under sladd
    this.visible = false;
    this.state = 'IDLE'; // 'DRIVING', 'BRAKING', 'PARKED'
    
    // Sladd & Bromsinställningar
    this.brakeDistance = 215;
    this.brakeTriggerDistance = 0;
    this.prevTirePos = null;
    this.suspensionBounce = 0;
    this.parkedTimer = 0;
    this.hazardBlink = false;

    // Dörr & sekvens för att kliva ur och stänga dörren
    this.doorAngle = 0;
    this.doorProgress = 0;
    this.doorState = 'CLOSED'; // 'CLOSED', 'OPENING', 'OPEN', 'CLOSING', 'SHUT'
    this.doorSoundPlayed = false;
    this.doorTurnedWoman = false;
    this.doorShutTimer = 0;
    this.zoomInitiated = false;
    this.womanExited = false;
  }

  setPath(path) {
    this.path = path;
  }

  spawn() {
    this.distance = 0;
    this.currentSpeed = this.maxSpeed;
    this.visible = true;
    this.state = 'DRIVING';
    this.driftAngle = 0;
    this.suspensionBounce = 0;
    this.parkedTimer = 0;
    this.prevTirePos = null;

    this.doorAngle = 0;
    this.doorProgress = 0;
    this.doorState = 'CLOSED';
    this.doorSoundPlayed = false;
    this.doorTurnedWoman = false;
    this.doorShutTimer = 0;
    this.zoomInitiated = false;
    this.womanExited = false;

    // Återställ kvinna och kamera till översikt
    if (this.game) {
      this.game.sound?.stopTireScreech();
      this.game.sound?.stopBlueCarApproach();
      this.game.sound?.stopCarDoorOpen();
      if (!this.game.gameStarted) {
        this.game.gameStarted = true;
        this.game.startOverlay?.classList.add('hidden');
        this.game.sound?.unlock();
      }
      if (this.game.woman) {
        this.game.woman.visible = false;
        this.game.woman.state = 'IN_CAR';
        this.game.woman.crossingSide = 'WEST';
        this.game.woman.zoneCooldown = 0;
        this.game.showControlsHint(false);
        this.game.updateWomanStatus('Kvinna: I bilen');
      }
      if (this.game.camera) {
        this.game.camera.setOverview();
      }
    }
    
    // Börja tvärnita sista ~215 pixlarna före slutpositionen
    this.brakeTriggerDistance = Math.max(0, this.path.totalLength - this.brakeDistance);

    this.updatePosition();
    this.game?.sound?.playBlueCarApproach();
    this.game.updateBlueCarStatus('Blå bil: Har bråttom! (430 px/s)');
  }

  updatePosition() {
    const pt = this.path.getPointAtDistance(this.distance);
    this.x = pt.x;
    this.y = pt.y;
    this.angle = pt.angle + this.driftAngle;
  }

  update(deltaTime) {
    if (!this.visible) return;

    if (this.state === 'DRIVING') {
      this.distance += this.currentSpeed * deltaTime;
      this.updatePosition();

      // Svag fartvibration när den dundrar fram i hög fart
      this.driftAngle = (Math.random() - 0.5) * 0.025;

      // Generera fartstreck / dammpuff bakom bilen i hög fart
      if (Math.random() < 0.4) {
        this.emitSpeedParticle();
      }

      // Öka billjudet mjukt medan den blå bilen rusar närmare korsningen
      const approachProgress = this.brakeTriggerDistance > 0
        ? Math.min(1, this.distance / this.brakeTriggerDistance)
        : 1;
      this.game.sound?.updateBlueCarApproach(approachProgress);

      // Närmar sig korsningen -> börja tvärnita!
      if (this.distance >= this.brakeTriggerDistance) {
        this.state = 'BRAKING';
        this.game.updateBlueCarStatus('Blå bil: TVÄRNITAR!');
        this.game.sound?.fadeOutBlueCarApproach(220);
        this.game.sound?.playTireScreech(1.35);
      }
    } else if (this.state === 'BRAKING') {
      // Kraftig inbromsning och sladd!
      const remaining = this.path.totalLength - this.distance;
      const progressToStop = 1 - Math.max(0, remaining / this.brakeDistance);

      // Hastigheten avtar hastigt (kraftig retardation)
      this.currentSpeed = Math.max(35, this.maxSpeed * (1 - Math.pow(progressToStop, 0.72)));
      this.distance += this.currentSpeed * deltaTime;

      // Bakdelen kastar ut i en sladd mot höger/mot gräskanten
      this.driftAngle = Math.sin(progressToStop * Math.PI * 0.85) * 0.48;

      this.updatePosition();

      // Lägg ut svarta sladdspår (gummi på asfalten) och rök
      this.recordSkidmarks();
      this.emitSmokeParticles();

      // Nått gräskanten och stoppläget
      if (this.distance >= this.path.totalLength) {
        this.distance = this.path.totalLength;
        this.state = 'PARKED';
        this.currentSpeed = 0;
        this.suspensionBounce = 0.75; // Karossen gungar till vid tvärstoppet
        // Slarvig slutvinkel: Bilen står snett in på gräset
        this.driftAngle = 0.42;
        this.updatePosition();
        
        // Puffa gräs/jordpartiklar när hjulen kör in i gräset
        this.emitGrassParticles();
        this.game.sound?.playGrassStop();

        this.game.updateBlueCarStatus('Blå bil: Stannade slarvigt i gräset');
      }
    } else if (this.state === 'PARKED') {
      this.parkedTimer += deltaTime;

      // Fjädringsdämpning efter det hastiga stoppet
      if (this.suspensionBounce > 0) {
        this.suspensionBounce = Math.max(0, this.suspensionBounce - deltaTime * 1.8);
      }

      // Behåll full helvy över korsningen (ingen zoom)
      if (this.parkedTimer >= 0.4 && !this.zoomInitiated) {
        this.zoomInitiated = true;
      }

      // Steg 2: Öppna förardörren mjukt med första halvan av bildörrsljudet (öppningen)
      if (this.parkedTimer >= 0.9 && this.doorState === 'CLOSED') {
        this.doorState = 'OPENING';
        this.doorSoundPlayed = true;
        this.game.sound?.playCarDoorOpen();
      }

      if (this.doorState === 'OPENING') {
        this.doorProgress = Math.min(1.0, this.doorProgress + deltaTime * 2.6);
        this.doorAngle = this.doorProgress * 1.1; // ca 63 grader
        if (this.doorProgress >= 1.0) {
          this.doorState = 'OPEN';
        }
      }

      // Steg 3: Kvinnan kliver ur bilen och ut på gräset
      if (this.parkedTimer >= 1.30 && !this.womanExited) {
        this.womanExited = true;
        this.game.woman.exitFromCar(this.x, this.y, this.angle);
      }

      // Steg 4: När kvinnan klivit ut helt vänder hon sig kort och stänger dörren — exakt synkat med stängningsljudet!
      if (this.doorState === 'OPEN' && this.womanExited) {
        const woman = this.game.woman;
        const womanLanded = !woman || woman.state !== 'EXITING';
        if (womanLanded && this.parkedTimer >= 2.15) {
          this.doorState = 'CLOSING';
          this.game.sound?.playCarDoorClose();
          // Vänd henne kort mot bildörren om hon står kvar intill bilen och inte börjat springa än
          if (woman && woman.state === 'CONTROLLABLE' && !woman.isMoving && Math.hypot(woman.x - this.x, woman.y - this.y) < 140) {
            woman.facing = 'LEFT';
            this.doorTurnedWoman = true;
          }
        }
      }

      if (this.doorState === 'CLOSING') {
        this.doorProgress = Math.max(0, this.doorProgress - deltaTime * 5.0);
        this.doorAngle = this.doorProgress * 1.1;
        if (this.doorProgress <= 0) {
          this.doorProgress = 0;
          this.doorAngle = 0;
          this.doorState = 'SHUT';
          this.doorShutTimer = 0;
          this.suspensionBounce = 0.32; // Skakning i karossen precis när dörren slår igen!
        }
      }

      if (this.doorState === 'SHUT' && this.doorTurnedWoman) {
        this.doorShutTimer += deltaTime;
        if (this.doorShutTimer >= 0.16) {
          this.doorTurnedWoman = false;
          const woman = this.game.woman;
          if (woman && woman.state === 'CONTROLLABLE' && !woman.isMoving) {
            woman.facing = 'RIGHT';
          }
        }
      }

      // Varningsblinkers blinkar var 0.5 sekund
      this.hazardBlink = Math.floor(this.parkedTimer * 2) % 2 === 0;
    }
  }

  // Beräkna hjulens globala koordinater på kartan (anpassat till 102x48 bil)
  getTirePositions() {
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);

    const tires = [
      { x: -30, y: -22, isRear: true },  // Bak-vänster
      { x: -30, y: 22, isRear: true },   // Bak-höger
      { x: 28, y: -22, isRear: false },  // Fram-vänster
      { x: 28, y: 22, isRear: false }    // Fram-höger
    ];

    return tires.map(t => ({
      x: this.x + cos * t.x - sin * t.y,
      y: this.y + sin * t.x + cos * t.y,
      isRear: t.isRear
    }));
  }

  // Skapa permanenta svarta sladdspår på asfalten
  recordSkidmarks() {
    const currentTires = this.getTirePositions();

    if (this.prevTirePos) {
      for (let i = 0; i < currentTires.length; i++) {
        // Främst bakhjulen som lägger tjocka spår under sladd
        const t1 = this.prevTirePos[i];
        const t2 = currentTires[i];
        const dist = Math.hypot(t2.x - t1.x, t2.y - t1.y);

        if (dist > 1 && dist < 75) {
          this.game.addSkidmark({
            x1: t1.x,
            y1: t1.y,
            x2: t2.x,
            y2: t2.y,
            width: t1.isRear ? 8.0 : 6.0,
            opacity: t1.isRear ? 0.68 : 0.42
          });
        }
      }
    }

    this.prevTirePos = currentTires;
  }

  emitSpeedParticle() {
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    this.game.addParticle({
      x: this.x - cos * 50 + (Math.random() - 0.5) * 18,
      y: this.y - sin * 50 + (Math.random() - 0.5) * 18,
      vx: -cos * 55 + (Math.random() - 0.5) * 20,
      vy: -sin * 55 + (Math.random() - 0.5) * 20,
      radius: Math.random() * 4.5 + 2.5,
      color: 'rgba(255, 255, 255, 0.38)',
      life: 0,
      maxLife: 0.4
    });
  }

  emitSmokeParticles() {
    const tires = this.getTirePositions();
    // Skapa rökpuffar från däcken
    tires.forEach(t => {
      if (Math.random() < 0.5) {
        this.game.addParticle({
          x: t.x + (Math.random() - 0.5) * 6,
          y: t.y + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 28,
          vy: -Math.random() * 32 - 8,
          radius: Math.random() * 9 + 6,
          color: 'rgba(220, 225, 235, 0.55)',
          life: 0,
          maxLife: 0.78
        });
      }
    });
  }

  emitGrassParticles() {
    for (let i = 0; i < 24; i++) {
      this.game.addParticle({
        x: this.x + (Math.random() - 0.5) * 64,
        y: this.y + (Math.random() - 0.5) * 44,
        vx: (Math.random() - 0.5) * 90,
        vy: (Math.random() - 0.5) * 80 - 15,
        radius: Math.random() * 4.5 + 2.2,
        color: Math.random() < 0.6 ? 'rgba(92, 133, 49, 0.85)' : 'rgba(180, 145, 95, 0.85)',
        life: 0,
        maxLife: 0.85
      });
    }
  }

  draw(ctx) {
    if (!this.visible) return;
    const bounceY = Math.sin(this.parkedTimer * 18) * this.suspensionBounce * 4;
    drawCar25D(ctx, this, {
      variant: 'sport',
      mainColor: '#2f6fd6',
      darkColor: '#1b3d7a',
      lightColor: '#5ca0f8',
      roofColor: '#3b7de3',
      bounceY,
      isBraking: this.state === 'BRAKING',
      hazardBlink: this.state === 'PARKED' && this.hazardBlink,
      showHeadlightBeams: this.state === 'DRIVING' || this.state === 'BRAKING',
      isXenon: true,
      doorAngle: this.doorAngle
    });
  }
}

// --- Huvudspel & Scenhanterare ---
class BlueClintGame {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    this.stageContainer = document.getElementById('stage-container');
    this.uiScale = 1;

    // UI-element
    this.coordXElem = document.getElementById('coord-x');
    this.coordYElem = document.getElementById('coord-y');
    this.fpsCounter = document.getElementById('fps-counter');
    this.statusText = document.getElementById('status-text');
    this.carStatus = document.getElementById('car-status');
    this.blueCarStatus = document.getElementById('blue-car-status');
    this.womanStatus = document.getElementById('woman-status');
    this.flowerBadge = document.getElementById('flower-badge');
    this.flowerCount = document.getElementById('flower-count');
    this.poleBadge = document.getElementById('pole-badge');
    this.poleCount = document.getElementById('pole-count');
    this.controlsHint = document.getElementById('controls-hint');
    this.loadingOverlay = document.getElementById('loading-overlay');
    this.gameModal = document.getElementById('game-modal');
    this.gameModalCard = document.getElementById('game-modal-card');
    this.gameModalIcon = document.getElementById('game-modal-icon');
    this.gameModalTitle = document.getElementById('game-modal-title');
    this.gameModalDesc = document.getElementById('game-modal-desc');
    this.gameModalStats = document.getElementById('game-modal-stats');
    this.btnModalRestart = document.getElementById('btn-modal-restart');
    this.startOverlay = document.getElementById('start-overlay');
    this.btnStartGame = document.getElementById('btn-start-game');
    this.introCrawlOverlay = document.getElementById('intro-crawl-overlay');
    this.crawlContent = document.getElementById('crawl-content');
    this.btnSkipIntro = document.getElementById('btn-skip-intro');
    this.introPlaying = false;
    this.introStartedAt = 0;
    this.introFinishedAt = 0;
    this.introFallbackTimer = null;

    // Mobil-pekkontroller (virtuell joystick + plocka-knapp)
    this.touchControls = document.getElementById('touch-controls');
    this.touchJoystick = document.getElementById('touch-joystick');
    this.touchJoystickKnob = document.getElementById('touch-joystick-knob');
    this.btnTouchPick = document.getElementById('btn-touch-pick');
    this.touchPickIcon = document.getElementById('touch-pick-icon');
    this.touchPickLabel = document.getElementById('touch-pick-label');
    this.rotateHint = document.getElementById('rotate-hint');
    this.isTouchDevice = ('ontouchstart' in window) ||
      (navigator.maxTouchPoints > 0) ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    if (this.isTouchDevice) {
      document.body.classList.add('is-touch-device');
    }
    this.btnRestart = document.getElementById('btn-restart');
    this.btnSound = document.getElementById('btn-sound');
    this.btnFullscreen = document.getElementById('btn-fullscreen');

    // Ljudmotor & startläge
    this.sound = new SoundManager();
    this.gameStarted = false;
    this.toastTimer = null;
    this.controlsHintTimer = null;
    this.btnToggleGrid = document.getElementById('btn-toggle-grid');
    this.btnTogglePath = document.getElementById('btn-toggle-path');
    this.btnSpawnCar = document.getElementById('btn-spawn-car');
    this.btnSpawnBlueCar = document.getElementById('btn-spawn-blue-car');
    this.btnWomanStart = document.getElementById('btn-woman-start');
    this.btnToggleScene = document.getElementById('btn-toggle-scene');
    this.btnPickFlower = document.getElementById('btn-pick-flower');
    this.btnToggleCamera = document.getElementById('btn-toggle-camera');
    this.btnToggleBlueRoute = document.getElementById('btn-toggle-blue-route');
    this.btnClearSkids = document.getElementById('btn-clear-skids');
    this.sceneTag = document.getElementById('scene-tag');
    this.livesDisplay = document.getElementById('lives-display');

    // Scenhantering: Scen 1 (KORSNING) & Scen 2 (ANG)
    this.currentScene = 'KORSNING';
    this.transition = {
      state: 'IDLE', // 'IDLE', 'FADE_OUT', 'FADE_IN'
      alpha: 0,
      speed: 2.2,
      pendingScene: null,
      onComplete: null
    };

    // Mappens storlek
    this.mapWidth = 2426;
    this.mapHeight = 1760;

    // Miljöhinder i Scen 1 (Korsningen): Trädstammar, tät träddunge och bäckkant så kvinnan inte springer över träden
    this.crossingObstacles = [
      // Stora lövträd till vänster om gräsplätten (vid gården)
      { x: 640, y: 745, r: 44, name: 'Gårdsträd (övre)' },
      { x: 635, y: 825, r: 46, name: 'Gårdsträd (nedre)' },
      // Två granar väster om byvägen (smala stammar så man lätt springer in på gräsplätten till midsommarstången!)
      { x: 924, y: 804, r: 16, name: 'Gran (vänster)' },
      { x: 966, y: 745, r: 15, name: 'Gran (övre)' },
      // Treträdsklungan norr om korsningen (vid åkerhörnet)
      { x: 1330, y: 745, r: 22, name: 'Gran (norra hörnet 1)' },
      { x: 1400, y: 752, r: 22, name: 'Gran (norra hörnet 2)' },
      { x: 1492, y: 718, r: 24, name: 'Lövträd (norra hörnet)' },
      // Täta träddungen och bäcken sydväst om korsningen (ger bred, öppen passage mellan bilen och dungen!)
      { x: 1072, y: 882, r: 28, name: 'Dunge-gran 1' },
      { x: 1140, y: 894, r: 30, name: 'Dunge-gran 2' },
      { x: 955, y: 958, r: 54, name: 'Träddunge (väst)' },
      { x: 1035, y: 950, r: 62, name: 'Träddunge (mitt)' },
      { x: 1118, y: 952, r: 58, name: 'Träddunge (öst)' },
      { x: 1185, y: 965, r: 56, name: 'Vägkantsbuskage' },
      { x: 1228, y: 1035, r: 56, name: 'Träd vid södra vägkanten' },
      { x: 1190, y: 1120, r: 68, name: 'Södra träddungen & vass' }
    ];

    // Midsommarstångens framsteg & zoner: växer VARJE vända i 5 steg — 4 (stång), 8 (tvärslå), 12 (vänster ring), 16 (höger ring), 20 (band & flagga!)
    this.midsommarFlowers = 0;
    this.poleGrowthVisual = 0;
    this.midsommarMilestones = [4, 8, 12, 16, 20];
    this.midsommarGoal = 20;
    this.midsommarStage = 0; // 0 (0-3), 1 (4-7), 2 (8-11), 3 (12-15), 4 (16-19), 5 (20 = färdig!)
    this.midsommarComplete = false;
    this.tripsCompleted = 0;
    this.gameStartTime = performance.now();
    this.poleZone = { x: 815, y: 710, radius: 68 }; // Öppna gräsplätten väster om granarna
    this.meadowExitZone = { x: 860, y: 1615, radius: 88 }; // Vägen längst ner på Ängen (alltid synlig i 16:9!)
    this.pendingCrossingEntry = 'CAR'; // 'CAR' eller 'MEADOW'

    // Trädkronor som ritas som Y-sorterade förgrundslager från BakMap_Korsning.jpg när kvinnan går bakom träden
    this.crossingTreeOverlays = [
      // Två granar väster om byvägen
      { type: 'pine', cx: 924, topY: 678, baseY: 812, halfW: 40 },
      { type: 'pine', cx: 966, topY: 625, baseY: 752, halfW: 34 },
      // Treträdsklungan norr om korsningen
      { type: 'pine', cx: 1330, topY: 620, baseY: 758, halfW: 34 },
      { type: 'pine', cx: 1400, topY: 644, baseY: 764, halfW: 32 },
      { type: 'leafy', cx: 1492, topY: 604, baseY: 734, halfW: 40 },
      // Norra granarna i träddungen söder om bilen
      { type: 'pine', cx: 1072, topY: 796, baseY: 884, halfW: 36 },
      { type: 'pine', cx: 1138, topY: 814, baseY: 900, halfW: 36 }
    ];

    // Kandidatplatser för blåklint över hela Ängen (nedre + övre fältet, matchar de riktiga blåklintsplättarna i BakMap_Ang.jpg)
    this.flowerPatchCandidates = [
      // Nedre ängen (söder om staketet)
      { x: 340, y: 1210, name: 'Västra blåklintsbacken', zone: 'LOWER' },
      { x: 640, y: 1270, name: 'Södra dikeskanten', zone: 'LOWER' },
      { x: 520, y: 1030, name: 'Höbalens skugga', zone: 'LOWER' },
      { x: 1060, y: 975, name: 'Blåklintsdungen', zone: 'LOWER' },
      { x: 1140, y: 1440, name: 'Vid vägskylten', zone: 'LOWER' },
      { x: 1470, y: 1120, name: 'Traktorspåret', zone: 'LOWER' },
      { x: 1710, y: 1420, name: 'Östra vägkanten', zone: 'LOWER' },
      { x: 2040, y: 1390, name: 'Sydöstra ängen', zone: 'LOWER' },
      { x: 1890, y: 1040, name: 'Vid östra höbalen', zone: 'LOWER' },
      // Övre ängen (norr om staketet, närmare bonden!)
      { x: 780, y: 670, name: 'Västra kullens bryn', zone: 'UPPER' },
      { x: 1150, y: 660, name: 'Mellersta kullen', zone: 'UPPER' },
      { x: 1380, y: 640, name: 'Övre fältet', zone: 'UPPER' },
      { x: 1620, y: 685, name: 'Övre traktorspåret', zone: 'UPPER' },
      { x: 2220, y: 685, name: 'Östra åkerhörnet', zone: 'UPPER' }
    ];
    this.lastPatchNames = new Set();
    this.flowerPatches = [];
    this.heartFlower = null; // Sällsynt guldblomma (+1 ❤️) högt upp nära bonden när liv saknas!
    this.resetFlowerPatches();

    // Ängens miljöpartiklar (svävande blåklintkronblad och pollen)
    this.meadowParticles = [];
    this.initMeadowParticles();

    // Virtuell Kamera med scenstöd
    this.camera = new Camera(this.mapWidth, this.mapHeight, this);

    // Spelarkaraktär (Kvinna i blå klänning)
    this.woman = new WomanCharacter(this);

    // Bonde med hagelgevär (Scen 2: Ängen)
    this.farmer = new FarmerCharacter(this);

    // Målzon på andra sidan vägen
    this.goal = {
      x: 1610,
      y: 890,
      radius: 52
    };

    // Inställningar
    this.showGrid = false;
    this.showPath = false;
    this.isLoaded = false;
    this.activeBlueRouteIndex = 0; // 0 = Byvägen (övre), 1 = Östra vägen (högra)

    // FPS-räknare
    this.lastTime = performance.now();
    this.frameCount = 0;
    this.lastFpsUpdate = performance.now();
    this.currentFps = 60;

    // Mus- & Klick-markörer
    this.mouseMapPos = { x: 0, y: 0 };
    this.waypoints = [];

    // Partiklar, Sladdspår & Blodpölar (på asfalten / gräset)
    this.skidmarks = [];
    this.bloodPools = [];
    this.particles = [];

    // Resurser (båda scenerna, karaktär, vägskylt, höbalar och staket förladdas för omedelbar växling)
    this.assets = {
      background: null,
      backgroundCrossing: null,
      backgroundMeadow: null,
      womanSpriteSheet: null,
      farmerSpriteSheet: null,
      signRoad: null,
      baleCenter: null,
      baleRight: null,
      baleLeft: null,
      fenceMeadow: null
    };

    // Skapa rutter
    this.asphaltMainRoad = this.getMainRoadCenterline();
    this.asphaltVillageRoad = [
      { x: 480, y: -60 },
      { x: 520, y: 0 },
      { x: 600, y: 100 },
      { x: 700, y: 200 },
      { x: 785, y: 300 },
      { x: 877, y: 400 },
      { x: 965, y: 500 },
      { x: 1065, y: 615 },
      { x: 1175, y: 740 },
      { x: 1295, y: 830 },
      { x: 1410, y: 890 }
    ];
    this.redRoadPath = this.createRedRoadPath();
    this.northboundPath = this.createNorthboundRoadPath();
    this.blueRoadPaths = [
      this.createBlueRoadPathVillage(), // Route 0: Byvägen (Uppe från husen)
      this.createBlueRoadPathEastern()  // Route 1: Östra vägen (Uppe från fältet)
    ];

    // Trafikbilar (tvåvägstrafik)
    this.trafficCars = [];
    this.trafficSpawnTimer = 2.0;

    // Bilar
    this.redCar = new RedCar(this.redRoadPath, { speed: 195, game: this });
    this.redCar.onFinishCallback = () => this.handleRedCarFinished();
    this.redRespawnTimer = null;

    this.blueCar = new BlueCar(this.blueRoadPaths[0], this);

    this.init();
  }

  // Gemensam mittlinje för huvudvägen (övre högra -> botten)
  getMainRoadCenterline() {
    return [
      { x: 2450, y: -60 },
      { x: 2404, y: 0 },
      { x: 2350, y: 60 },
      { x: 2250, y: 140 },
      { x: 2140, y: 220 },
      { x: 2030, y: 300 },
      { x: 1920, y: 390 },
      { x: 1820, y: 480 },
      { x: 1730, y: 580 },
      { x: 1645, y: 680 },
      { x: 1570, y: 780 },
      { x: 1520, y: 840 },
      { x: 1475, y: 885 },
      { x: 1435, y: 930 },
      { x: 1410, y: 975 },
      { x: 1395, y: 1030 },
      { x: 1380, y: 1080 },
      { x: 1360, y: 1160 },
      { x: 1340, y: 1220 },
      { x: 1318, y: 1290 },
      { x: 1295, y: 1360 },
      { x: 1275, y: 1430 },
      { x: 1255, y: 1500 },
      { x: 1238, y: 1570 },
      { x: 1225, y: 1630 },
      { x: 1215, y: 1690 },
      { x: 1208, y: 1750 },
      { x: 1204, y: 1840 }
    ];
  }

  // Förskjuter en vägrutt åt förarens högersida (svensk högertrafik) så mötande bilar inte kör genom varandra
  offsetRoadPoints(points, rightOffset) {
    return points.map((p, i) => {
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(points.length - 1, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const rx = -dy / len; // 90° medurs i skärmkoordinater = förarens högersida
      const ry = dx / len;
      return {
        x: p.x + rx * rightOffset,
        y: p.y + ry * rightOffset
      };
    });
  }

  // Rutt för motgående trafik (norrgående högerfil)
  createNorthboundRoadPath() {
    const northboundCenter = this.getMainRoadCenterline().slice().reverse();
    return new SplinePath(this.offsetRoadPoints(northboundCenter, 27));
  }

  // Rutt för Röd bil & södergående trafik (södergående högerfil)
  createRedRoadPath() {
    const southboundCenter = this.getMainRoadCenterline();
    return new SplinePath(this.offsetRoadPoints(southboundCenter, 27));
  }

  // Rutt 0 för Blå bil: Kommer uppifrån längs byvägen (från husen) och stannar med god marginal norr om träddungen
  createBlueRoadPathVillage() {
    const points = [
      { x: 480, y: -60 },
      { x: 520, y: 0 },
      { x: 600, y: 100 },
      { x: 700, y: 200 },
      { x: 785, y: 300 },
      { x: 877, y: 400 },
      { x: 965, y: 500 },
      { x: 1045, y: 590 },
      { x: 1082, y: 646 },
      { x: 1086, y: 680 }, // Tvärniten inleds
      { x: 1068, y: 696 }, // Sladden vrider bilen mot gräskanten
      { x: 1045, y: 700 }  // Slarvig parkering på gräskanten – bred, fri passage ner mot träddungen och in till stången!
    ];
    return new SplinePath(points);
  }

  // Rutt 1 för Blå bil: Alternativ från övre fältvägen
  createBlueRoadPathEastern() {
    const points = [
      { x: 2450, y: -60 },
      { x: 2350, y: 60 },
      { x: 2140, y: 220 },
      { x: 1920, y: 390 },
      { x: 1730, y: 580 },
      { x: 1570, y: 740 },
      { x: 1410, y: 755 }, // Tvärnit i hög fart
      { x: 1210, y: 730 }, // Sladdar tvärs över korsningen
      { x: 1045, y: 700 }  // Stannar på samma gräskant med bred passage!
    ];
    return new SplinePath(points);
  }

  async init() {
    this.resizeCanvas();
    this.setupEventListeners();
    this.updateFullscreenButton();
    this.updateLivesUI();
    this.updateFlowerUI();
    this.updatePoleUI();
    await this.loadBackground();
    this.resizeCanvas();

    // Spela Star Wars-rulltexten FÖRST, och visa sedan "Starta spelet"-skärmen!
    if (this.introCrawlOverlay && this.crawlContent) {
      this.startIntroCrawl();
    } else if (this.startOverlay) {
      this.startOverlay.classList.remove('hidden');
    } else {
      this.startGame();
    }

    this.startLoop();
  }

  startIntroCrawl() {
    if (this.gameStarted || this.introPlaying) return;

    if (this.startOverlay) {
      this.startOverlay.classList.add('hidden');
    }

    if (!this.introCrawlOverlay || !this.crawlContent) {
      if (this.startOverlay) this.startOverlay.classList.remove('hidden');
      else this.startGame();
      return;
    }

    this.introPlaying = true;
    this.introStartedAt = performance.now();
    this.introCrawlOverlay.classList.remove('hidden', 'fade-out', 'playing');
    // Tvinga reflow så CSS-animationen alltid startar från början
    void this.crawlContent.offsetWidth;
    this.introCrawlOverlay.classList.add('playing');

    const onAnimEnd = () => {
      this.crawlContent?.removeEventListener('animationend', onAnimEnd);
      this.finishIntroCrawl();
    };
    this.crawlContent.addEventListener('animationend', onAnimEnd, { once: true });

    if (this.introFallbackTimer) clearTimeout(this.introFallbackTimer);
    this.introFallbackTimer = setTimeout(() => {
      this.finishIntroCrawl();
    }, 53500);
  }

  finishIntroCrawl() {
    if (!this.introPlaying) return;
    this.introPlaying = false;
    this.introFinishedAt = performance.now();
    if (this.introFallbackTimer) {
      clearTimeout(this.introFallbackTimer);
      this.introFallbackTimer = null;
    }
    // Visa "Starta spelet"-rutan direkt bakom medan stjärnhimlen tonar ut mjukt!
    if (this.startOverlay && !this.gameStarted) {
      this.startOverlay.classList.remove('hidden');
    }
    if (this.introCrawlOverlay) {
      this.introCrawlOverlay.classList.add('fade-out');
      setTimeout(() => {
        this.introCrawlOverlay?.classList.add('hidden');
        this.introCrawlOverlay?.classList.remove('playing', 'fade-out');
      }, 600);
    }
  }

  startGame() {
    if (this.gameStarted) return;
    this.gameStarted = true;
    this.gameStartTime = performance.now();

    // Lås upp både Web Audio och alla <audio>-filer för mobil (iOS Safari / Android) direkt i klicket!
    this.sound?.unlock(true);

    // Gå automatiskt in i helskärm på mobil vid start (döljer webbläsarens adressfält)
    if (this.isTouchDevice && !this.isFullscreen()) {
      this.enterFullscreen({ silent: true });
      window.scrollTo(0, 1);
    }

    if (this.startOverlay) {
      this.startOverlay.classList.add('hidden');
    }
    if (this.introCrawlOverlay && !this.introCrawlOverlay.classList.contains('fade-out')) {
      this.introCrawlOverlay.classList.add('hidden');
      this.introCrawlOverlay.classList.remove('playing', 'fade-out');
    }

    // Starta trafiken och den blå bilen med däckskrik direkt!
    this.redCar.spawn();
    this.updateRedCarStatus('Röd bil: Kör');
    this.showToast('⚡ Blå bil rusar ner mot korsningen — hör däckskriket!');

    setTimeout(() => {
      if (this.gameStarted && this.currentScene === 'KORSNING') {
        this.blueCar.spawn();
      }
    }, 350);
  }

  loadBackground() {
    const loadImg = (src) => new Promise((resolve, reject) => {
      const img = new Image();
      img.src = src;
      img.onload = () => resolve(img);
      img.onerror = (err) => reject(err);
    });

    return Promise.all([
      loadImg('images/BakMap_Korsning.jpg'),
      loadImg('images/BakMap_Ang.jpg'),
      loadImg('images/Kvinna_blaklint_transparent.png'),
      loadImg('images/blåklints_bonde_transparent.png'),
      loadImg('images/Vagskylt_Toreboda_Skovde.png'),
      loadImg('images/Hobal_Center.png'),
      loadImg('images/Hobal_Hoger.png'),
      loadImg('images/Hobal_Vanster.png'),
      loadImg('images/Staket_Ang.png')
    ]).then(([crossingImg, meadowImg, womanSprite, farmerSprite, signRoadImg, baleCenterImg, baleRightImg, baleLeftImg, fenceMeadowImg]) => {
      this.assets.backgroundCrossing = crossingImg;
      this.assets.backgroundMeadow = meadowImg;
      this.assets.womanSpriteSheet = womanSprite;
      this.assets.farmerSpriteSheet = farmerSprite;
      this.assets.signRoad = signRoadImg;
      this.assets.baleCenter = baleCenterImg;
      this.assets.baleRight = baleRightImg;
      this.assets.baleLeft = baleLeftImg;
      this.assets.fenceMeadow = fenceMeadowImg;
      this.assets.background = crossingImg;
      this.isLoaded = true;

      if (this.loadingOverlay) {
        this.loadingOverlay.classList.add('hidden');
      }
      if (this.statusText) {
        this.statusText.textContent = `Scener redo (${this.mapWidth} × ${this.mapHeight} px)`;
      }
    }).catch(err => {
      console.error('Kunde inte ladda bakgrundsbilder:', err);
      if (this.statusText) {
        this.statusText.textContent = 'Fel vid laddning av scener';
      }
    });
  }

  setupEventListeners() {
    this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
    this.canvas.addEventListener('mouseleave', () => {
      if (this.coordXElem) this.coordXElem.textContent = 'X: -';
      if (this.coordYElem) this.coordYElem.textContent = 'Y: -';
    });

    this.canvas.addEventListener('click', (e) => this.handleCanvasClick(e));

    this.btnFullscreen?.addEventListener('click', () => this.toggleFullscreen());

    // Dynamisk helskärms- och rotationsanpassning (dator + mobil stående/liggande)
    window.addEventListener('resize', () => this.resizeCanvas());
    window.addEventListener('orientationchange', () => {
      this.resizeCanvas();
      setTimeout(() => {
        this.resizeCanvas();
        if (this.isTouchDevice) window.scrollTo(0, 1);
      }, 160);
      setTimeout(() => this.resizeCanvas(), 420);
    });
    window.visualViewport?.addEventListener('resize', () => this.resizeCanvas());
    document.addEventListener('fullscreenchange', () => this.handleFullscreenChange());
    document.addEventListener('webkitfullscreenchange', () => this.handleFullscreenChange());

    // Starta om-knapp i toppmenyn
    this.btnRestart?.addEventListener('click', () => {
      if (this.introPlaying) {
        this.finishIntroCrawl();
      }
      if (!this.gameStarted) {
        this.startGame();
      } else {
        this.restartFullGame();
      }
    });

    // Ljud på/av toggle
    this.btnSound?.addEventListener('click', () => {
      const enabled = this.sound.toggleMute();
      this.btnSound.textContent = enabled ? '🔊' : '🔇';
      this.showToast(enabled ? '🔊 Ljud på' : '🔇 Ljud avstängt');
    });

    // Grid toggle
    this.btnToggleGrid?.addEventListener('click', () => {
      this.showGrid = !this.showGrid;
      this.btnToggleGrid.classList.toggle('active', this.showGrid);
    });

    // Körvägar toggle
    this.btnTogglePath?.addEventListener('click', () => {
      this.showPath = !this.showPath;
      this.btnTogglePath.classList.toggle('active', this.showPath);
    });

    // Starta röd bil
    this.btnSpawnCar?.addEventListener('click', () => {
      if (this.redRespawnTimer) clearTimeout(this.redRespawnTimer);
      this.redCar.spawn();
      this.updateRedCarStatus('Röd bil: Startad');
    });

    // Starta blå bil (bråttom!)
    this.btnSpawnBlueCar?.addEventListener('click', () => {
      if (this.currentScene !== 'KORSNING') {
        this.switchScene('KORSNING', {
          onComplete: () => {
            this.blueCar.spawn();
          }
        });
      } else {
        this.blueCar.spawn();
      }
    });

    // Korsa vägen
    this.btnWomanStart?.addEventListener('click', () => {
      this.startWomanCrossing();
    });

    // Plocka blåklint på ängen
    this.btnPickFlower?.addEventListener('click', () => {
      this.pickFlowerButtonAction();
    });

    // Växla scen manuellt mellan Korsningen och Ängen
    this.btnToggleScene?.addEventListener('click', () => {
      const nextScene = this.currentScene === 'KORSNING' ? 'ANG' : 'KORSNING';
      this.switchScene(nextScene);
    });

    // Växla zoom
    this.btnToggleCamera?.addEventListener('click', () => {
      this.toggleCamera();
    });

    // Växla rutt för blå bil
    this.btnToggleBlueRoute?.addEventListener('click', () => {
      this.activeBlueRouteIndex = (this.activeBlueRouteIndex + 1) % this.blueRoadPaths.length;
      this.blueCar.setPath(this.blueRoadPaths[this.activeBlueRouteIndex]);
      const routeName = this.activeBlueRouteIndex === 0 ? 'Byvägen (Uppe)' : 'Östra vägen (Höger)';
      this.btnToggleBlueRoute.innerHTML = `<span>🔄</span> Rutt: ${routeName}`;
      this.blueCar.spawn();
    });

    // Rensa sladdspår (och ev. blodpölar)
    this.btnClearSkids?.addEventListener('click', () => {
      this.skidmarks = [];
      this.bloodPools = [];
    });

    // Starta spelet-knapp (efter introt) & Hoppa över intro-knapp
    this.btnStartGame?.addEventListener('click', () => {
      this.startGame();
    });
    this.btnSkipIntro?.addEventListener('click', () => {
      this.finishIntroCrawl();
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        this.toggleFullscreen();
        return;
      }
      if (this.introPlaying && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) {
        if (performance.now() - this.introStartedAt > 350) {
          e.preventDefault();
          this.finishIntroCrawl();
        }
        return;
      }
      if (!this.gameStarted && !this.introPlaying && this.isLoaded && (e.code === 'Enter' || e.code === 'Space')) {
        // Liten spärr så man inte råkar starta spelet på samma tangenttryck som hoppade över introt
        if (performance.now() - this.introFinishedAt > 450) {
          e.preventDefault();
          this.startGame();
        }
      }
    });

    // Spela igen-knapp i Vinst / Game Over-modalen
    this.btnModalRestart?.addEventListener('click', () => {
      this.hideEndModal();
      this.restartFullGame();
    });

    // Stäng stående-mobil-tipset vid tryck
    this.rotateHint?.addEventListener('click', () => {
      this.rotateHint.classList.add('dismissed');
    });

    // Aktivera mobila pekkontroller automatiskt vid första beröringen (även på hybriddatorer/surfplattor)
    this.setupTouchControls();
  }

  setupTouchControls() {
    window.addEventListener('touchstart', () => {
      if (!this.isTouchDevice) {
        this.isTouchDevice = true;
        document.body.classList.add('is-touch-device');
      }
    }, { passive: true, once: true });

    const joy = this.touchJoystick;
    const knob = this.touchJoystickKnob;
    if (joy && knob) {
      let activeTouchId = null;

      const updateKnobFromPoint = (clientX, clientY) => {
        const rect = joy.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const maxR = Math.max(24, rect.width * 0.40);
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;

        const nx = dx / maxR;
        const ny = dy / maxR;
        if (Math.hypot(nx, ny) < 0.14) {
          this.woman.touchMoveX = 0;
          this.woman.touchMoveY = 0;
        } else {
          this.woman.touchMoveX = nx;
          this.woman.touchMoveY = ny;
        }
      };

      const resetJoystick = () => {
        activeTouchId = null;
        joy.classList.remove('active');
        knob.style.transform = 'translate(0px, 0px)';
        this.woman.touchMoveX = 0;
        this.woman.touchMoveY = 0;
      };
      this.resetTouchJoystick = resetJoystick;

      joy.addEventListener('touchstart', (e) => {
        if (activeTouchId !== null) return;
        const t = e.changedTouches[0];
        if (!t) return;
        e.preventDefault();
        activeTouchId = t.identifier;
        joy.classList.add('active');
        updateKnobFromPoint(t.clientX, t.clientY);
      }, { passive: false });

      window.addEventListener('touchmove', (e) => {
        if (activeTouchId === null) return;
        for (const t of e.changedTouches) {
          if (t.identifier === activeTouchId) {
            e.preventDefault();
            updateKnobFromPoint(t.clientX, t.clientY);
            break;
          }
        }
      }, { passive: false });

      const handleTouchEnd = (e) => {
        if (activeTouchId === null) return;
        for (const t of e.changedTouches) {
          if (t.identifier === activeTouchId) {
            resetJoystick();
            break;
          }
        }
      };
      window.addEventListener('touchend', handleTouchEnd, { passive: true });
      window.addEventListener('touchcancel', handleTouchEnd, { passive: true });
      window.addEventListener('blur', resetJoystick);
    }

    // Plocka-knapp på mobil (direkt svar utan 300 ms klickfördröjning!)
    if (this.btnTouchPick) {
      let lastPickTap = 0;
      const triggerPick = (e) => {
        const now = performance.now();
        if (now - lastPickTap < 250) return;
        lastPickTap = now;
        if (e) e.preventDefault();
        if (this.woman.state === 'CONTROLLABLE' && this.currentScene === 'ANG') {
          this.woman.interactFlower();
        }
      };
      this.btnTouchPick.addEventListener('touchstart', triggerPick, { passive: false });
      this.btnTouchPick.addEventListener('click', triggerPick);
    }
  }

  updateTouchControlsUI() {
    if (!this.touchControls) return;
    const canSteer = (
      this.isTouchDevice &&
      this.gameStarted &&
      !this.introPlaying &&
      this.woman.visible &&
      this.woman.state === 'CONTROLLABLE'
    );
    this.touchControls.classList.toggle('hidden', !canSteer);
    if (!canSteer) {
      if (this.woman.touchMoveX !== 0 || this.woman.touchMoveY !== 0) {
        this.resetTouchJoystick?.();
      }
      return;
    }

    if (this.btnTouchPick) {
      const showPick = this.currentScene === 'ANG';
      this.btnTouchPick.classList.toggle('hidden', !showPick);
      if (showPick) {
        const nearHeart = this.woman.lives < 3 ? this.getNearbyHeartFlower(this.woman.x, this.woman.y, 185) : null;
        const nearFlower = this.woman.flowersPicked < this.woman.maxCarry
          ? this.getNearbyFlowerPatch(this.woman.x, this.woman.y, 185)
          : null;

        this.btnTouchPick.classList.toggle('in-range', !!(nearHeart || nearFlower));
        this.btnTouchPick.classList.toggle('heart-range', !!nearHeart);
        if (this.touchPickIcon && this.touchPickLabel) {
          if (nearHeart) {
            this.touchPickIcon.textContent = '❤️';
            this.touchPickLabel.textContent = '+1 LIV!';
          } else if (nearFlower) {
            this.touchPickIcon.textContent = '🌸';
            this.touchPickLabel.textContent = 'Plocka!';
          } else {
            this.touchPickIcon.textContent = '🌸';
            this.touchPickLabel.textContent = 'Plocka';
          }
        }
      }
    }
  }

  handleRedCarFinished() {
    this.updateRedCarStatus('Röd bil: Lämnade kartan');
    if (this.redRespawnTimer) clearTimeout(this.redRespawnTimer);
    this.redRespawnTimer = setTimeout(() => {
      this.redCar.spawn();
      this.updateRedCarStatus('Röd bil: Kör');
    }, 3000);
  }

  updateRedCarStatus(text) {
    if (this.carStatus) this.carStatus.textContent = text;
  }

  updateBlueCarStatus(text) {
    if (this.blueCarStatus) this.blueCarStatus.textContent = text;
  }

  updateWomanStatus(text) {
    if (this.womanStatus) this.womanStatus.textContent = text;
  }

  showControlsHint(show) {
    if (!this.controlsHint) return;
    if (this.controlsHintTimer) {
      clearTimeout(this.controlsHintTimer);
      this.controlsHintTimer = null;
    }
    if (show) {
      this.controlsHint.classList.remove('hidden');
      this.controlsHintTimer = setTimeout(() => {
        this.controlsHint?.classList.add('hidden');
        this.controlsHintTimer = null;
      }, 5000);
    } else {
      this.controlsHint.classList.add('hidden');
    }
  }

  showToast(text, durationMs = 4500) {
    const toast = document.getElementById('stage-info-toast');
    if (toast) {
      if (this.toastTimer) {
        clearTimeout(this.toastTimer);
        this.toastTimer = null;
      }
      toast.innerHTML = text;
      toast.classList.remove('hidden');
      toast.style.animation = 'none';
      toast.offsetHeight;
      toast.style.animation = '';
      this.toastTimer = setTimeout(() => {
        toast.classList.add('hidden');
        this.toastTimer = null;
      }, durationMs);
    }
  }

  // --- Ängens atmosfärpartiklar (sommarbris, blåklintkronblad och pollen) ---
  initMeadowParticles() {
    this.meadowParticles = [];
    for (let i = 0; i < 45; i++) {
      this.meadowParticles.push({
        x: Math.random() * this.mapWidth,
        y: Math.random() * this.mapHeight,
        vx: 14 + Math.random() * 22,
        vy: -6 + (Math.random() - 0.5) * 10,
        radius: 1.8 + Math.random() * 2.8,
        color: Math.random() < 0.65 ? '#60a5fa' : (Math.random() < 0.85 ? '#fde047' : '#ffffff'),
        alpha: 0.35 + Math.random() * 0.45,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 1.5 + Math.random() * 2.5
      });
    }
  }

  updateMeadowParticles(deltaTime) {
    for (const p of this.meadowParticles) {
      p.wobble += deltaTime * p.wobbleSpeed;
      p.x += (p.vx + Math.sin(p.wobble) * 8) * deltaTime;
      p.y += (p.vy + Math.cos(p.wobble) * 6) * deltaTime;

      if (p.x > this.mapWidth + 50) p.x = -30;
      if (p.x < -50) p.x = this.mapWidth + 30;
      if (p.y > this.mapHeight + 50) p.y = -30;
      if (p.y < -50) p.y = this.mapHeight + 30;
    }
  }

  renderMeadowAtmosphere() {
    const ctx = this.ctx;
    ctx.save();
    for (const p of this.meadowParticles) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Ritar ett stiliserat blåklintshuvud (stjärnformade kronblad i klarblått med mörk kontur)
  drawBlaklintHead(ctx, fx, fy, radius, rot = 0) {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(rot);

    const petals = 8;
    const outerR = radius;
    const innerR = radius * 0.42;

    // 1. Mörk pixel-kontur + kornblå kronblad (typisk taggig blåklintsform)
    ctx.beginPath();
    for (let i = 0; i < petals; i++) {
      const a0 = (i / petals) * Math.PI * 2;
      const aMid = ((i + 0.5) / petals) * Math.PI * 2;
      const aNext = ((i + 1) / petals) * Math.PI * 2;
      const tipX = Math.cos(aMid) * outerR;
      const tipY = Math.sin(aMid) * outerR;
      const notchX = Math.cos(a0) * innerR;
      const notchY = Math.sin(a0) * innerR;
      if (i === 0) ctx.moveTo(notchX, notchY);
      ctx.quadraticCurveTo(
        Math.cos(aMid - 0.16) * (outerR * 1.05),
        Math.sin(aMid - 0.16) * (outerR * 1.05),
        tipX,
        tipY
      );
      ctx.quadraticCurveTo(
        Math.cos(aMid + 0.16) * (outerR * 1.05),
        Math.sin(aMid + 0.16) * (outerR * 1.05),
        Math.cos(aNext) * innerR,
        Math.sin(aNext) * innerR
      );
    }
    ctx.closePath();

    ctx.fillStyle = '#2563eb';
    ctx.fill();
    ctx.strokeStyle = '#1d1a22';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // 2. Ljusare himmelsblå högdager på kronbladen
    ctx.fillStyle = '#60a5fa';
    for (let i = 0; i < petals; i++) {
      const aMid = ((i + 0.5) / petals) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(aMid) * (outerR * 0.62), Math.sin(aMid) * (outerR * 0.62), radius * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Mörk indigoblå mitt + små ljusa ståndare
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#dbeafe';
    ctx.beginPath();
    ctx.arc(-radius * 0.1, -radius * 0.08, radius * 0.1, 0, Math.PI * 2);
    ctx.arc(radius * 0.12, -radius * 0.05, radius * 0.08, 0, Math.PI * 2);
    ctx.arc(0, radius * 0.11, radius * 0.09, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // --- Blåklintsplättar på Ängen (stora, tydliga, vajande blåklintsknippen) ---
  renderFlowerPatches() {
    const time = performance.now() * 0.0035;
    const ctx = this.ctx;
    const outline = '#1d1a22';

    for (const patch of this.flowerPatches) {
      ctx.save();
      ctx.translate(patch.x, patch.y);

      if (!patch.picked) {
        const distToWoman = Math.hypot(this.woman.x - patch.x, this.woman.y - patch.y);
        const isInRange = distToWoman <= 185;
        const pulse = Math.sin(time * 2.2 + patch.id) * 5;
        const sway = Math.sin(time * 1.4 + patch.id * 1.7) * 5;

        // 1. Tydlig, mjuk markglöd och pulserande cirkel på ängen
        ctx.fillStyle = isInRange ? 'rgba(250, 204, 21, 0.28)' : 'rgba(59, 130, 246, 0.26)';
        ctx.beginPath();
        ctx.ellipse(0, 8, 58 + pulse, (58 + pulse) * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = isInRange ? '#fde047' : '#93c5fd';
        ctx.lineWidth = isInRange ? 4.5 : 3.5;
        ctx.setLineDash([10, 7]);
        ctx.beginPath();
        ctx.ellipse(0, 8, 58 + pulse, (58 + pulse) * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // 2. Markskugga & grön grästuva vid stjälkarna
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 10, 34, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        // 3. Gröna stjälkar & blad som vajar i sommarbrisen
        const stems = [
          { bx: -14, tx: -34 + sway * 0.9, ty: -34, r: 16, rot: -0.3 },
          { bx: 14, tx: 34 + sway * 0.9, ty: -32, r: 16, rot: 0.4 },
          { bx: -6, tx: -16 + sway * 1.1, ty: -56, r: 18, rot: 0.2 },
          { bx: 8, tx: 18 + sway * 1.1, ty: -52, r: 17.5, rot: -0.2 },
          { bx: 0, tx: sway * 1.25, ty: -70, r: 21, rot: 0.1 }
        ];

        ctx.lineCap = 'round';
        for (const st of stems) {
          // Mörk kontur på stjälken
          ctx.strokeStyle = outline;
          ctx.lineWidth = 6.5;
          ctx.beginPath();
          ctx.moveTo(st.bx, 8);
          ctx.quadraticCurveTo(st.bx + (st.tx - st.bx) * 0.4, st.ty * 0.45, st.tx, st.ty);
          ctx.stroke();

          // Grön stjälk
          ctx.strokeStyle = '#16a34a';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(st.bx, 8);
          ctx.quadraticCurveTo(st.bx + (st.tx - st.bx) * 0.4, st.ty * 0.45, st.tx, st.ty);
          ctx.stroke();
        }

        // Smala gröna blad vid basen
        ctx.fillStyle = '#15803d';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.8;
        [
          { x: -18, y: 2, rx: 14, ry: 5, a: -0.45 },
          { x: 18, y: 2, rx: 14, ry: 5, a: 0.45 },
          { x: 0, y: 6, rx: 16, ry: 6, a: 0 }
        ].forEach(leaf => {
          ctx.beginPath();
          ctx.ellipse(leaf.x, leaf.y, leaf.rx, leaf.ry, leaf.a, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        // 4. Rita de 5 stora, klarblå blåklintshuvudena!
        for (const st of stems) {
          this.drawBlaklintHead(ctx, st.tx, st.ty, st.r, st.rot + sway * 0.02);
        }

        // 5. Glittrande ljusprickar & studsande blå/gul pil ovanför knippet så man direkt ser alla 4 plättar!
        const bobY = -104 + Math.sin(time * 2.8 + patch.id) * 7;
        ctx.fillStyle = isInRange ? '#facc15' : '#60a5fa';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, bobY + 14);
        ctx.lineTo(-13, bobY - 4);
        ctx.lineTo(13, bobY - 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Liten vit stjärnglans som blinkar på blommorna
        const sparkleA = 0.4 + Math.abs(Math.sin(time * 3 + patch.id * 2)) * 0.6;
        ctx.fillStyle = `rgba(255, 255, 255, ${sparkleA.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(-18 + sway, -64, 4, 0, Math.PI * 2);
        ctx.arc(24 + sway, -44, 3.2, 0, Math.PI * 2);
        ctx.fill();

        // 6. Högkontrast-etikett i mörk piller-bakgrund under blommorna (snabb utan shadowBlur)
        ctx.font = 'bold 19px Outfit, sans-serif';
        const labelText = isInRange ? `[E] Plocka: ${patch.name}` : patch.name;
        const textW = ctx.measureText(labelText).width;
        const pillW = textW + 24;
        const pillH = 30;
        const pillY = 48;

        ctx.fillStyle = 'rgba(10, 16, 30, 0.88)';
        ctx.strokeStyle = isInRange ? '#facc15' : '#60a5fa';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-pillW / 2, pillY - pillH / 2, pillW, pillH, 15);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isInRange ? '#fef08a' : '#dbeafe';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelText, 0, pillY + 1);
      } else {
        // Redan plockad: liten avklippt grästuva + diskret gnista
        ctx.fillStyle = 'rgba(21, 128, 61, 0.55)';
        ctx.beginPath();
        ctx.ellipse(0, 4, 18, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✨', 0, -4);

        ctx.font = '600 14px Outfit, sans-serif';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText('(Plockad)', 0, 22);
      }

      ctx.restore();
    }

    // Sällsynt Guldblomma (+1 ❤️) högt uppe på ängen när kvinnan tappat liv!
    if (this.heartFlower && !this.heartFlower.picked && this.woman && this.woman.lives < 3) {
      const hf = this.heartFlower;
      const distToWoman = Math.hypot(this.woman.x - hf.x, this.woman.y - hf.y);
      const isInRange = distToWoman <= 185;
      const pulse = Math.sin(time * 3.0) * 6;
      const sway = Math.sin(time * 1.8) * 5;

      ctx.save();
      ctx.translate(hf.x, hf.y);

      // Gyllene aura på marken
      ctx.fillStyle = isInRange ? 'rgba(253, 224, 71, 0.36)' : 'rgba(250, 204, 21, 0.24)';
      ctx.beginPath();
      ctx.ellipse(0, 8, 54 + pulse, (54 + pulse) * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = isInRange ? 4.5 : 3.2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.ellipse(0, 8, 54 + pulse, (54 + pulse) * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Stjälk
      ctx.lineCap = 'round';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.quadraticCurveTo(sway * 0.5, -24, sway, -58);
      ctx.stroke();
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.quadraticCurveTo(sway * 0.5, -24, sway, -58);
      ctx.stroke();

      // Gyllene blomma (8 kronblad)
      ctx.save();
      ctx.translate(sway, -60);
      ctx.rotate(time * 0.4);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 14, Math.sin(a) * 14, 9, 5.5, a, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Svävande ❤️-ikon ovanför guldblomman
      const bobY = -102 + Math.sin(time * 3.4) * 7;
      ctx.font = '26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('❤️', sway, bobY);

      // Etikett under
      ctx.font = 'bold 18px Outfit, sans-serif';
      const labelText = isInRange ? '[E] Guldblomma (+1 ❤️)' : 'Guldblomma (+1 ❤️)';
      const pillW = ctx.measureText(labelText).width + 24;
      ctx.fillStyle = 'rgba(20, 15, 5, 0.9)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-pillW / 2, 34, pillW, 30, 15);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.fillText(labelText, 0, 50);

      ctx.restore();
    }
  }

  getNearbyHeartFlower(x, y, maxDist = 185) {
    if (!this.heartFlower || this.heartFlower.picked) return null;
    const dist = Math.hypot(this.heartFlower.x - x, this.heartFlower.y - y);
    return dist <= maxDist ? this.heartFlower : null;
  }

  onHeartFlowerPicked(hf) {
    this.updateLivesUI();
    this.updateWomanStatus(`Kvinna: +1 ❤️ från Guldblomman! (${'❤️'.repeat(this.woman.lives)})`);
    this.showToast(`💛❤️ Snyggt vågat! Guldblomman gav dig +1 LIV! (${'❤️'.repeat(this.woman.lives)})`);
    const px = hf ? hf.x : this.woman.x;
    const py = hf ? hf.y : this.woman.y;
    for (let i = 0; i < 36; i++) {
      const colors = ['#facc15', '#fef08a', '#f43f5e', '#fb7185', '#ffffff'];
      this.addParticle({
        x: px + (Math.random() - 0.5) * 40,
        y: py - 30 + (Math.random() - 0.5) * 40,
        vx: (Math.random() - 0.5) * 120,
        vy: -Math.random() * 120 - 30,
        radius: Math.random() * 4.5 + 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0,
        maxLife: 1.3
      });
    }
  }

  getNearbyFlowerPatch(x, y, maxDist = 185) {
    for (const patch of this.flowerPatches) {
      if (!patch.picked) {
        const dist = Math.hypot(patch.x - x, patch.y - y);
        if (dist <= maxDist) return patch;
      }
    }
    return null;
  }

  onFlowerPicked(patch, totalCount) {
    this.updateFlowerUI();
    this.updateWomanStatus(`Kvinna: I famnen ${totalCount}/${this.woman.maxCarry} 🌸 (Stång: ${this.midsommarFlowers}/${this.midsommarGoal})`);
    // Bonden blir rasande när hon stjäl hans blåklint!
    this.sound?.playFarmerAngry(0.65);

    if (totalCount >= this.woman.maxCarry) {
      this.showToast(`💐 Full famn (4/4)! Utgången nere vid vägen är UPPLÅST — spring hem till midsommarstången!`);
    } else {
      const left = this.woman.maxCarry - totalCount;
      this.showToast(`🌸 Plockade blåklint vid ${patch ? patch.name : 'ängen'}! (${totalCount}/4 — plocka ${left} till för att låsa upp utgången!)`);
    }

    // Konfetti och blomblad vid framgång
    const px = patch ? patch.x : this.woman.x;
    const py = patch ? patch.y : this.woman.y;
    for (let i = 0; i < 28; i++) {
      const colors = ['#60a5fa', '#93c5fd', '#3b82f6', '#fde047', '#34d399'];
      this.addParticle({
        x: px + (Math.random() - 0.5) * 45,
        y: py - 20 + (Math.random() - 0.5) * 45,
        vx: (Math.random() - 0.5) * 90,
        vy: -Math.random() * 100 - 30,
        radius: Math.random() * 4 + 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0,
        maxLife: 1.2
      });
    }
  }

  getDifficultyLevel() {
    // Svårigheten ökar tydligt för VARJE vända (0, 1, 2, 3, 4, 5, 6)
    return Math.min(6, this.tripsCompleted);
  }

  updateFlowerUI() {
    if (this.flowerCount) {
      this.flowerCount.textContent = `🌸 ${this.woman.flowersPicked}/${this.woman.maxCarry}`;
    }
  }

  updatePoleUI() {
    if (this.poleCount) {
      this.poleCount.textContent = `🌿 ${this.midsommarFlowers}/${this.midsommarGoal}`;
    }
  }

  returnFromMeadow() {
    if (this.transition.state !== 'IDLE') return;
    this.pendingCrossingEntry = 'MEADOW';
    this.showToast(`🏃‍♀️ Springer ut mot landsvägen med ${this.woman.flowersPicked} blåklint! Se upp för bilarna!`);
    this.switchScene('KORSNING');
  }

  deliverFlowersToPole() {
    const added = this.woman.flowersPicked;
    if (added <= 0 || this.midsommarComplete) return;

    const prevStage = this.midsommarStage;
    this.midsommarFlowers = Math.min(this.midsommarGoal, this.midsommarFlowers + added);
    this.midsommarStage = this.midsommarMilestones.filter(m => this.midsommarFlowers >= m).length;
    this.woman.flowersPicked = 0;
    this.woman.hasFlower = false;
    this.woman.velX = 0;
    this.woman.velY = 0;
    this.woman.crossingSide = 'WEST';
    this.tripsCompleted++;

    // Uppdatera röda bilens hastighet efter svårighetsgrad (skruvas upp mjukt per steg och vända)
    const diff = Math.min(3, this.getDifficultyLevel());
    this.redCar.speed = 195 + diff * 20 + Math.min(2, Math.max(0, this.midsommarStage - 1)) * 28;

    this.updateFlowerUI();
    this.updatePoleUI();

    // Festliga löv- och blåklintspartiklar runt midsommarstången
    const burstCount = this.midsommarStage > prevStage ? 65 : 24;
    const colors = ['#3b82f6', '#60a5fa', '#facc15', '#22c55e', '#fef08a', '#93c5fd'];
    for (let i = 0; i < burstCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 140;
      this.addParticle({
        x: this.poleZone.x + (Math.random() - 0.5) * 40,
        y: this.poleZone.y - 45 - Math.random() * 60,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 65,
        radius: Math.random() * 4.5 + 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0,
        maxLife: 1.5
      });
    }

    if (this.midsommarFlowers >= this.midsommarGoal) {
      // VINST! Midsommarstången är klar (16/16)!
      this.midsommarComplete = true;
      this.woman.state = 'SAFE';
      this.woman.celebrateTimer = 0;
      this.woman.isMoving = false;
      this.woman.facing = 'DOWN';
      this.camera.setOverview();
      this.updateWomanStatus(`Kvinna: GLAD MIDSOMMAR! Stången är klar! (${this.midsommarGoal}/${this.midsommarGoal}) 🌼🇸🇪`);
      this.showToast(`🌼🇸🇪 GLAD MIDSOMMAR! Alla ${this.midsommarGoal} blåklintar är samlade och midsommarstången står färdig!`);
      setTimeout(() => {
        this.showEndModal('VICTORY', `Midsommarstången står färdig, prunkande av ${this.midsommarGoal} blåklintar och vajar i sommarvinden på gräsplätten!`);
      }, 1700);
    } else if (this.midsommarStage > prevStage) {
      const stageNotices = [
        '',
        '🌿 STEG 1 KLART (4/20): Huvudstången reser sig med gröna björklöv! Hämta fler blåklintar!',
        '🌿 STEG 2 KLART (8/20): Tvärslån är på plats! Nu skjuter bonden DUBBELSKOTT och trafiken blir tätare!',
        '🌿 STEG 3 KLART (12/20): Första ringen (vänster lövkrans) hänger uppe! En ring till!',
        '🌿 STEG 4 KLART (16/20): Båda ringarna hänger uppe! Sista vändan (4 blommor kvar) — se upp för sportbilar!'
      ];
      this.updateWomanStatus(`Kvinna: Steg ${this.midsommarStage}/5 klart! (${this.midsommarFlowers}/${this.midsommarGoal})`);
      this.showToast(stageNotices[this.midsommarStage]);
    } else {
      const nextMilestone = this.midsommarMilestones[this.midsommarStage] || this.midsommarGoal;
      const needed = nextMilestone - this.midsommarFlowers;
      this.updateWomanStatus(`Kvinna: Lämnade ${added} 🌸 (${this.midsommarFlowers}/${this.midsommarGoal} — ${needed} kvar till Steg ${this.midsommarStage + 1})`);
      this.showToast(`🌸 ${added} blåklintar lagda vid stången (${this.midsommarFlowers}/${this.midsommarGoal}) — ${needed} till så växer stången till Steg ${this.midsommarStage + 1}!`);
    }
  }

  showEndModal(type, description) {
    if (!this.gameModal) return;
    const elapsedSec = Math.max(1, Math.round((performance.now() - this.gameStartTime) / 1000));
    const mins = Math.floor(elapsedSec / 60);
    const secs = elapsedSec % 60;
    const timeStr = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
    const livesLeft = Math.max(0, this.woman.lives);

    let starPillHtml = '';
    let victoryIcon = '🌼🇸🇪';
    if (type === 'VICTORY') {
      let stars = 1;
      let rankTitle = 'Midsommarhjälte!';
      if ((livesLeft >= 3 && elapsedSec <= 210) || (livesLeft >= 2 && elapsedSec <= 160)) {
        stars = 3;
        rankTitle = 'Midsommarlegendar!';
      } else if (livesLeft >= 2 || elapsedSec <= 270) {
        stars = 2;
        rankTitle = 'Skicklig blåklintsplockare!';
      }
      const starStr = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
      victoryIcon = `${starStr} 🇸🇪`;
      starPillHtml = `<span class="modal-stat-pill">🏆 Betyg: ${starStr} ${rankTitle}</span>`;
    }

    this.gameModalCard?.classList.toggle('gameover', type === 'GAMEOVER');
    if (this.gameModalIcon) this.gameModalIcon.textContent = type === 'VICTORY' ? victoryIcon : '💥';
    if (this.gameModalTitle) this.gameModalTitle.textContent = type === 'VICTORY' ? 'GLAD MIDSOMMAR!' : 'GAME OVER';
    if (this.gameModalDesc) this.gameModalDesc.textContent = description;

    if (this.gameModalStats) {
      this.gameModalStats.innerHTML = `
        ${starPillHtml}
        <span class="modal-stat-pill">🌿 Stång: ${this.midsommarFlowers}/${this.midsommarGoal} (Steg ${this.midsommarStage}/${this.midsommarMilestones.length})</span>
        <span class="modal-stat-pill">🏃‍♀️ Vändor: ${this.tripsCompleted}</span>
        <span class="modal-stat-pill">❤️ Liv kvar: ${livesLeft}/3</span>
        <span class="modal-stat-pill">⏱️ Tid: ${timeStr}</span>
      `;
    }

    this.gameModal.classList.remove('hidden');
  }

  hideEndModal() {
    this.gameModal?.classList.add('hidden');
  }

  pickFlowerButtonAction() {
    if (this.currentScene !== 'ANG') {
      this.switchScene('ANG', {
        onComplete: () => {
          this.pickFlowerButtonAction();
        }
      });
      return;
    }

    const nearPatch = this.getNearbyFlowerPatch(this.woman.x, this.woman.y, 220);
    if (nearPatch) {
      this.woman.startPickingFlower(nearPatch);
    } else {
      let closest = null;
      let closestDist = Infinity;
      for (const p of this.flowerPatches) {
        if (!p.picked) {
          const d = Math.hypot(p.x - this.woman.x, p.y - this.woman.y);
          if (d < closestDist) {
            closestDist = d;
            closest = p;
          }
        }
      }
      if (closest) {
        this.showToast(`🌸 Gå närmare ${closest.name} för att plocka!`);
      } else {
        this.showToast('💐 Alla blåklintar på ängen är redan plockade!');
      }
    }
  }

  // --- Scenhantering & Mjuk övergång ---
  switchScene(sceneName, options = {}) {
    if (!this.gameStarted) {
      this.gameStarted = true;
      this.startOverlay?.classList.add('hidden');
      this.sound?.unlock();
    }
    if (this.transition.state !== 'IDLE') return;
    if (this.currentScene === sceneName && !options.force) return;

    if (this.currentScene === 'ANG' && sceneName !== 'ANG') {
      this.sound?.stopMeadowAmbience(400);
    }

    this.transition.state = 'FADE_OUT';
    this.transition.alpha = 0;
    this.transition.pendingScene = sceneName;
    this.transition.onComplete = options.onComplete || null;
  }

  applySceneSwitch(sceneName) {
    this.currentScene = sceneName;

    if (sceneName === 'ANG') {
      // Stoppa ev. pågående trafik-, broms-, steg- och bildörrsljud när vi kliver ut på den lugna ängen
      this.sound?.stopTireScreech();
      this.sound?.stopBlueCarApproach();
      this.sound?.stopCarDoorOpen();
      this.sound?.stopPassingCars();
      this.sound?.stopGrassRunning();
      this.sound?.startMeadowAmbience(650);
      if (this.blueCar && this.blueCar.state === 'PARKED') {
        this.blueCar.doorState = 'SHUT';
        this.blueCar.doorProgress = 0;
        this.blueCar.doorAngle = 0;
      }

      // Byt till Ängen (BakMap_Ang.jpg) — fräscha blåklintsplättar växer upp för varje ny vända!
      this.assets.background = this.assets.backgroundMeadow;
      this.resetFlowerPatches();

      // Placera kvinnan på grusvägen till vänster om den blåa skylten (strax ovanför utgångszonen)
      this.woman.x = 860;
      this.woman.y = 1510;
      this.woman.spawnX = 860;
      this.woman.spawnY = 1510;
      this.woman.facing = 'UP';
      this.woman.angle = -Math.PI / 2;
      this.woman.state = 'CONTROLLABLE';
      this.woman.visible = true;
      this.woman.isPicking = false;
      this.woman.zoneCooldown = 1.6;

      // Scen 2: Proportionerlig helskärm centrerad mellan bonden och vägskylten!
      this.camera.setOverview();
      this.camera.snapTo(this.mapWidth / 2, 990, 1.0);

      // Uppdatera gränssnitt
      if (this.sceneTag) {
        this.sceneTag.textContent = 'Scen 2: Ängen (Blåklint)';
      }
      if (this.btnToggleScene) {
        this.btnToggleScene.innerHTML = '<span>🛣️</span> Scen: Korsningen';
      }
      if (this.btnToggleCamera) {
        this.btnToggleCamera.innerHTML = '<span>🔍</span> Zoom: Helkarta';
      }
      this.farmer.reset();
      this.updateLivesUI();
      this.updateFlowerUI();
      this.updatePoleUI();
      const diff = this.getDifficultyLevel();
      const farmerNote = diff === 0
        ? 'se upp för bonden!'
        : (diff === 1 ? 'vända 2 — bonden är snabbare nu!' : `vända ${diff + 1} — bonden är rasande, använd skydd!`);
      this.updateWomanStatus(`Kvinna: Plocka blåklint! [E] (${this.woman.flowersPicked}/${this.woman.maxCarry})`);
      this.showToast(`🌾 Plocka blåklint [E] och spring tillbaka ner till vägen — ${farmerNote}`);
    } else {
      // Byt tillbaka till Korsningen (BakMap_Korsning.jpg) och tona ut fågelsången från ängen
      this.sound?.stopMeadowAmbience(350);
      this.sound?.stopGunShots();
      this.sound?.stopFarmerAngry();
      this.sound?.stopGrassRunning();
      this.assets.background = this.assets.backgroundCrossing;

      if (this.pendingCrossingEntry === 'MEADOW') {
        // Kvinnan kommer ut från ängen (östra sidan av vägen) för att springa hem med blommorna!
        this.pendingCrossingEntry = 'CAR';
        this.woman.crossingSide = 'EAST';
        this.woman.x = 1585;
        this.woman.y = 890;
        this.woman.facing = 'LEFT';
        this.woman.angle = Math.PI;
        this.woman.state = 'CONTROLLABLE';
        this.woman.visible = true;
        this.woman.isMoving = false;
        this.woman.zoneCooldown = 1.8;
        this.camera.setOverview();
        this.camera.snapTo(this.mapWidth / 2, 850, 1.0);
        this.showControlsHint(true);
        this.updateWomanStatus(`Kvinna: Spring hem till gräsplätten! (${this.woman.flowersPicked} 🌸)`);
        this.showToast(`🏃‍♀️ Korsa vägen tillbaka till gräsplätten och bygg midsommarstången! (${this.woman.flowersPicked} 🌸 i famnen)`);
      } else {
        // Normal återkomst till bilsidan
        this.woman.crossingSide = 'WEST';
        this.woman.respawnAtCar();
        this.camera.setOverview();
        this.camera.snapTo(this.mapWidth / 2, 850, 1.0);
        this.updateWomanStatus('Kvinna: Redo att korsa vägen');
        this.showToast('🛣️ Tillbaka vid korsningen! Korsa vägen till ängen eller bygg på midsommarstången.');
      }

      // Uppdatera gränssnitt
      if (this.sceneTag) {
        this.sceneTag.textContent = 'Scen 1: Korsningen';
      }
      if (this.btnToggleScene) {
        this.btnToggleScene.innerHTML = '<span>🌾</span> Scen: Ängen';
      }
      this.updateLivesUI();
      this.updateFlowerUI();
      this.updatePoleUI();
    }
  }

  toggleCamera() {
    if (this.currentScene === 'ANG') {
      // Scen 2 ska inte zoomas, behåll helkarta
      this.camera.setOverview();
      if (this.btnToggleCamera) this.btnToggleCamera.innerHTML = '<span>🔍</span> Zoom: Helkarta';
      return;
    }

    if (this.camera.mode === 'OVERVIEW') {
      const focusX = 1320;
      const focusY = 860;
      const zoom = 2.0;
      this.camera.focusOn(focusX, focusY, zoom);
      this.camera.startFollowing(zoom);
      if (this.btnToggleCamera) this.btnToggleCamera.innerHTML = '<span>🔍</span> Zoom: Inzoomad';
    } else {
      this.camera.setOverview();
      if (this.btnToggleCamera) this.btnToggleCamera.innerHTML = '<span>🔍</span> Zoom: Helkarta';
    }
  }

  startWomanCrossing() {
    if (this.currentScene !== 'KORSNING') {
      this.switchScene('KORSNING', {
        onComplete: () => {
          this.woman.respawnAtCar();
          this.camera.setOverview();
          this.showControlsHint(true);
        }
      });
      return;
    }

    if (this.blueCar.state === 'PARKED' && this.blueCar.womanExited) {
      this.woman.respawnAtCar();
      this.camera.setOverview();
      this.showControlsHint(true);
    } else {
      this.blueCar.spawn();
    }
  }

  spawnTrafficCar() {
    if (this.currentScene !== 'KORSNING') return;
    const isNorthbound = Math.random() < 0.5;
    const path = isNorthbound ? this.northboundPath : this.redRoadPath;

    // Säkerställ att inte två bilar i samma fil spawnar ovanpå varandra
    const laneBusy = this.trafficCars.some(c => c.active && c.isSouthbound === !isNorthbound && c.distance < 300) ||
      (!isNorthbound && this.redCar.visible && !this.redCar.isFinished && this.redCar.distance < 300);
    if (laneBusy) return;

    const diff = Math.min(3, this.getDifficultyLevel());
    const stage = this.midsommarStage || 0;
    const scaledStage = Math.min(2, Math.max(0, stage - 1));

    // På sista spurten (Steg 4, 16+ blommor): ~22% chans att en blixtsnabb rally-/sportbil susar förbi!
    if (stage >= 4 && Math.random() < 0.22) {
      const rallyPresets = [
        { color: '#ea580c', dark: '#9a3412', light: '#fb923c', roof: '#f97316' }, // Rally-orange
        { color: '#eab308', dark: '#854d0e', light: '#fef08a', roof: '#facc15' }  // Sportgul
      ];
      const rp = rallyPresets[Math.floor(Math.random() * rallyPresets.length)];
      const rallyCar = new TrafficCar(path, {
        game: this,
        speed: 385 + Math.random() * 55,
        variant: 'sport',
        isRally: true,
        color: rp.color,
        darkColor: rp.dark,
        lightColor: rp.light,
        roofColor: rp.roof,
        isSouthbound: !isNorthbound
      });
      this.trafficCars.push(rallyCar);
      return;
    }

    // Ca 25% chans att en klassisk svensk packmoppe (flakmoped) puttrar förbi!
    const spawnMoped = Math.random() < 0.25;
    if (spawnMoped) {
      const mopedColors = [
        { color: '#0f766e', dark: '#115e59' }, // Klassisk Crescent-turkos
        { color: '#1d4ed8', dark: '#1e3a8a' }, // Mopedblå
        { color: '#b91c1c', dark: '#7f1d1d' }  // Röd flakmoppe
      ];
      const cargoOptions = ['milk', 'crate', 'hay'];
      const mc = mopedColors[Math.floor(Math.random() * mopedColors.length)];
      const cargo = cargoOptions[Math.floor(Math.random() * cargoOptions.length)];
      const moped = new TrafficCar(path, {
        game: this,
        speed: (155 + diff * 18 + scaledStage * 18) + Math.random() * (40 + diff * 6),
        variant: 'packmoppe',
        color: mc.color,
        darkColor: mc.dark,
        cargoType: cargo,
        isSouthbound: !isNorthbound
      });
      this.trafficCars.push(moped);
      return;
    }

    const carPresets = [
      { variant: 'kombi', color: '#2d6a4f', dark: '#1b4332', light: '#40916c', roof: '#347a5b' }, // Skogsgrön kombi
      { variant: 'sedan', color: '#e6e0d2', dark: '#a89f8d', light: '#f8f5ed', roof: '#ede8dc' }, // Gräddvit sedan
      { variant: 'hatch', color: '#d99b26', dark: '#946411', light: '#f2bc4e', roof: '#e0a531' }, // Senapsgul halvkombibil
      { variant: 'sedan', color: '#8492a6', dark: '#4f5b6e', light: '#b3c0d4', roof: '#93a1b5' }, // Silvergrå sedan
      { variant: 'kombi', color: '#8c2d42', dark: '#541826', light: '#b5455d', roof: '#99344b' }, // Vinröd kombi
      { variant: 'hatch', color: '#2a7f8a', dark: '#184e57', light: '#4aa5b0', roof: '#338c96' }  // Petrolblå halvkombibil
    ];
    const preset = carPresets[Math.floor(Math.random() * carPresets.length)];
    const baseSpeed = (195 + diff * 22 + scaledStage * 26) + Math.random() * (55 + diff * 10);

    // Från Steg 2 (8+ blommor): ~32% chans att två bilar kör i tät karavan (samma fart, 225 px isär)!
    const spawnConvoy = stage >= 2 && Math.random() < 0.32 && this.trafficCars.length < 10;
    const car = new TrafficCar(path, {
      game: this,
      speed: baseSpeed,
      initialDistance: spawnConvoy ? 225 : 0,
      variant: preset.variant,
      color: preset.color,
      darkColor: preset.dark,
      lightColor: preset.light,
      roofColor: preset.roof,
      isSouthbound: !isNorthbound
    });
    this.trafficCars.push(car);

    if (spawnConvoy) {
      const preset2 = carPresets[Math.floor(Math.random() * carPresets.length)];
      const trailerCar = new TrafficCar(path, {
        game: this,
        speed: baseSpeed,
        initialDistance: 0,
        variant: preset2.variant,
        color: preset2.color,
        darkColor: preset2.dark,
        lightColor: preset2.light,
        roofColor: preset2.roof,
        isSouthbound: !isNorthbound
      });
      this.trafficCars.push(trailerCar);
    }
  }

  checkCollisions() {
    if (this.currentScene !== 'KORSNING' || this.woman.state !== 'CONTROLLABLE') return;

    const testCarCollision = (car) => {
      if (!car || car.visible === false) return false;
      const dx = this.woman.x - car.x;
      const dy = this.woman.y - car.y;
      const cos = Math.cos(-car.angle);
      const sin = Math.sin(-car.angle);
      const localX = cos * dx - sin * dy;
      const localY = sin * dx + cos * dy;

      const halfLen = (car.length || 102) / 2 - 4;
      const halfWid = (car.width || 48) / 2 - 4;
      const closestX = Math.max(-halfLen, Math.min(halfLen, localX));
      const closestY = Math.max(-halfWid, Math.min(halfWid, localY));
      const distSq = (localX - closestX) ** 2 + (localY - closestY) ** 2;

      return distSq < (this.woman.radius + 2) ** 2;
    };

    // 1. Testa röd bil
    if (this.redCar.visible && !this.redCar.isFinished && testCarCollision(this.redCar)) {
      this.woman.hitByCar(this.redCar);
      return;
    }

    // 2. Testa trafikbilar
    for (const car of this.trafficCars) {
      if (car.active && testCarCollision(car)) {
        this.woman.hitByCar(car);
        return;
      }
    }

    // 3. Testa blå bil om den inte är parkerad
    if (this.blueCar.visible && this.blueCar.state !== 'PARKED' && testCarCollision(this.blueCar)) {
      this.woman.hitByCar(this.blueCar);
      return;
    }
  }

  isObstacle(x, y, radius = 20) {
    if (this.currentScene === 'KORSNING') {
      // 1. Trädstammar, träddunge och vägkantsbuskage i Korsningen
      for (const obs of this.crossingObstacles) {
        const dist = Math.hypot(x - obs.x, y - obs.y);
        if (dist < obs.r + radius) {
          return true;
        }
      }

      // 2. Bäcken och den täta vassen i sydväst (kvinnan kan inte gå på vatten eller genom tät skog)
      if (x - radius < 1235 && y + radius > 955) {
        return true;
      }

      // 3. Den parkerade blå bilen (kvinnan går runt bilen i stället för rakt över taket)
      if (this.blueCar && this.blueCar.visible && this.blueCar.state === 'PARKED' && this.woman.state !== 'EXITING') {
        const dx = x - this.blueCar.x;
        const dy = y - this.blueCar.y;
        const cos = Math.cos(-this.blueCar.angle);
        const sin = Math.sin(-this.blueCar.angle);
        const localX = cos * dx - sin * dy;
        const localY = sin * dx + cos * dy;
        const halfLen = (this.blueCar.length || 102) / 2 - 7;
        const halfWid = (this.blueCar.width || 48) / 2 - 5;
        const closestX = Math.max(-halfLen, Math.min(halfLen, localX));
        const closestY = Math.max(-halfWid, Math.min(halfWid, localY));
        const distSq = (localX - closestX) ** 2 + (localY - closestY) ** 2;
        if (distSq < radius * radius) {
          return true;
        }
      }

      return false;
    }

    if (this.currentScene === 'ANG') {
      // 1. Vägskylten (Töreboda / Skövde) och dess två metallstolpar vid vägkanten
      if (x + radius >= 1045 && x - radius <= 1315 &&
          y + radius >= 1530 && y - radius <= 1615) {
        return true;
      }

      // 2. Höbal - Center / Kullen (x: 904..1045, bas y: 520..575)
      if (x + radius >= 910 && x - radius <= 1040 &&
          y + radius >= 520 && y - radius <= 575) {
        return true;
      }

      // 3. Höbal - Nedre vänstra (x: 84..281, bas y: 840..905)
      if (x + radius >= 90 && x - radius <= 275 &&
          y + radius >= 840 && y - radius <= 905) {
        return true;
      }

      // 4. Höbal - Nedre högra (x: 2071..2287, bas y: 1095..1160)
      if (x + radius >= 2080 && x - radius <= 2275 &&
          y + radius >= 1095 && y - radius <= 1160) {
        return true;
      }

      // 5. Det bruna staketet (Solida sektioner med öppna hål)
      // Staketets baslinje vid marken är y: 770..810. Hålen är helt öppna!
      if (y + radius >= 770 && y - radius <= 810) {
        // Sektion 1 (Vänster helt staket): x: 470..835
        if (x + radius >= 470 && x - radius <= 835) return true;

        // Sektion 2 (Mittenbrutet staket): x: 945..1285
        // [Mellan x 835 och 945 är HÅL 1 / passage - kvinnan kan gå igenom!]
        if (x + radius >= 945 && x - radius <= 1285) return true;

        // Sektion 3 (Vänster om traktorväg): x: 1350..1545
        // [Mellan x 1285 och 1350 är HÅL 2 / passage - kvinnan kan gå igenom!]
        if (x + radius >= 1350 && x - radius <= 1545) return true;

        // Sektion 4 (Höger om traktorväg mot buskage): x: 1880..2050
        // [Mellan x 1545 och 1880 är HÅL 3 / TRAKTORVÄGEN - kvinnan kan gå igenom!]
        if (x + radius >= 1880 && x - radius <= 2050) return true;
      }
    }
    return false;
  }

  // Beräkna kortaste avståndet från punkt (px, py) till en polylinje (vägens mittlinje)
  distanceToPolyline(px, py, points) {
    let minDistSq = Infinity;
    for (let i = 0; i < points.length - 1; i++) {
      const ax = points[i].x;
      const ay = points[i].y;
      const bx = points[i + 1].x;
      const by = points[i + 1].y;
      const abx = bx - ax;
      const aby = by - ay;
      const abLenSq = abx * abx + aby * aby;
      const t = abLenSq > 0 ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / abLenSq)) : 0;
      const cx = ax + t * abx;
      const cy = ay + t * aby;
      const dx = px - cx;
      const dy = py - cy;
      const dSq = dx * dx + dy * dy;
      if (dSq < minDistSq) minDistSq = dSq;
    }
    return Math.sqrt(minDistSq);
  }

  // Avgör underlag under kvinnans fötter: 'ASPHALT' på asfaltsvägar, 'GRASS' på gräs & äng
  getGroundSurface(x, y) {
    if (this.currentScene === 'KORSNING') {
      const distMain = this.distanceToPolyline(x, y, this.asphaltMainRoad);
      if (distMain <= 84) return 'ASPHALT';
      const distVillage = this.distanceToPolyline(x, y, this.asphaltVillageRoad);
      if (distVillage <= 72) return 'ASPHALT';
      // Breddad asfaltskurva mitt i själva T-/Y-korsningen
      if (Math.hypot(x - 1360, y - 865) <= 122) return 'ASPHALT';
      return 'GRASS';
    }
    if (this.currentScene === 'ANG') {
      // Asfaltsvägen som löper diagonalt längst ned i bild på ängen
      const roadTopY = 1515 + (x / this.mapWidth) * 180;
      return y >= roadTopY ? 'ASPHALT' : 'GRASS';
    }
    return 'GRASS';
  }

  // Tuta om kvinnan står/springer på asfaltsvägen och bilen närmar sig framför henne!
  checkCarHorn(car, deltaTime) {
    if (!car) return;
    if (car.hornVisualTimer > 0) {
      car.hornVisualTimer = Math.max(0, car.hornVisualTimer - deltaTime);
    }
    if (car.hornPlayed || this.currentScene !== 'KORSNING') return;
    const w = this.woman;
    if (!w || !w.visible || w.state !== 'CONTROLLABLE') return;
    if (this.getGroundSurface(w.x, w.y) !== 'ASPHALT') return;

    const dx = w.x - car.x;
    const dy = w.y - car.y;
    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    const forwardDist = dx * fx + dy * fy;
    const lateralDist = Math.abs(-dx * fy + dy * fx);

    const maxHornDist = car.isRally ? 490 : 360;
    if (forwardDist > 60 && forwardDist < maxHornDist && lateralDist < 95) {
      car.hornPlayed = true;
      car.hornVisualTimer = 0.55;
      this.sound?.playCarHorn();
    }
  }

  isCoverObstacle(x, y) {
    if (this.currentScene !== 'ANG') return false;

    // 1. Höbal - Center / Kullen (solitt skydd)
    if (x >= 904 && x <= 1045 && y >= 472 && y <= 585) return true;

    // 2. Höbal - Nedre vänstra (solitt skydd)
    if (x >= 84 && x <= 281 && y >= 737 && y <= 915) return true;

    // 3. Höbal - Nedre högra (solitt skydd)
    if (x >= 2071 && x <= 2287 && y >= 978 && y <= 1165) return true;

    // 4. Vägskylten (Töreboda / Skövde, plåtskylt som stoppar hagel)
    if (x >= 1041 && x <= 1318 && y >= 1302 && y <= 1615) return true;

    // Obs: Det låga, trasiga gärdsgårdsstaketet har öppna glipor så hagelskotten
    // från bonden uppe på kullen flyger rakt över/igenom ner på den nedre ängen!
    return false;
  }

  isMeadowSpotBlocked(x, y, radius = 32) {
    // Säkerställ att slumpade blommor aldrig hamnar inuti vägskylten, höbalar eller staketet
    if (x + radius >= 1045 && x - radius <= 1315 && y + radius >= 1530 && y - radius <= 1615) return true;
    if (x + radius >= 910 && x - radius <= 1040 && y + radius >= 520 && y - radius <= 575) return true;
    if (x + radius >= 90 && x - radius <= 275 && y + radius >= 840 && y - radius <= 905) return true;
    if (x + radius >= 2080 && x - radius <= 2275 && y + radius >= 1095 && y - radius <= 1160) return true;
    if (y + radius >= 770 && y - radius <= 810) {
      if ((x + radius >= 470 && x - radius <= 835) ||
          (x + radius >= 945 && x - radius <= 1285) ||
          (x + radius >= 1350 && x - radius <= 1545) ||
          (x + radius >= 1880 && x - radius <= 2050)) {
        return true;
      }
    }
    return false;
  }

  resetFlowerPatches() {
    // Slumpa 4 nya blåklintsplatser utspridda över både nedre och övre ängen vid varje vända!
    const shuffle = (arr) => {
      const copy = arr.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    const stage = this.midsommarStage || 0;
    const diff = this.getDifficultyLevel ? this.getDifficultyLevel() : 0;
    // På sista vändan (Steg 4, 16+ blommor) hamnar 3 av 4 blåklintar uppe nära bonden!
    const desiredUpper = stage >= 4 ? 3 : 2;
    const desiredLower = 4 - desiredUpper;

    const prevNames = this.lastPatchNames || new Set();
    const sortFreshFirst = (list) => {
      const fresh = shuffle(list.filter(c => !prevNames.has(c.name)));
      const repeated = shuffle(list.filter(c => prevNames.has(c.name)));
      return [...fresh, ...repeated];
    };

    const lowerPool = sortFreshFirst(this.flowerPatchCandidates.filter(c => c.zone === 'LOWER'));
    const upperPool = sortFreshFirst(this.flowerPatchCandidates.filter(c => c.zone === 'UPPER'));
    const chosen = [];

    const tryPickFrom = (pool, count) => {
      for (const cand of pool) {
        if (chosen.length >= 4 || count <= 0) break;
        const tooClose = chosen.some(p => Math.hypot(p.x - cand.x, p.y - cand.y) < 300);
        if (tooClose) continue;

        // Liten naturlig positionsförskjutning så det känns levande varje gång
        let fx = cand.x;
        let fy = cand.y;
        for (let attempt = 0; attempt < 6; attempt++) {
          const tx = Math.round(cand.x + (Math.random() - 0.5) * 70);
          const ty = Math.round(cand.y + (Math.random() - 0.5) * 44);
          if (tx >= 140 && tx <= 2280 && ty >= 615 && ty <= 1490 && !this.isMeadowSpotBlocked(tx, ty, 34)) {
            fx = tx;
            fy = ty;
            break;
          }
        }

        chosen.push({
          id: chosen.length + 1,
          x: fx,
          y: fy,
          name: cand.name,
          picked: false
        });
        count--;
      }
    };

    tryPickFrom(lowerPool, desiredLower);
    tryPickFrom(upperPool, desiredUpper);
    // Fyll upp om avståndsregeln hoppade över någon
    if (chosen.length < 4) {
      tryPickFrom(shuffle(this.flowerPatchCandidates), 4 - chosen.length);
    }

    this.flowerPatches = chosen;
    this.lastPatchNames = new Set(chosen.map(p => p.name));

    // Spawna en sällsynt Guldblomma (+1 ❤️) högt uppe nära bonden om kvinnan har färre än 3 liv!
    if (this.woman && this.woman.lives < 3) {
      const upperSpare = upperPool.filter(c => chosen.every(p => Math.hypot(p.x - c.x, p.y - c.y) > 220));
      const spot = upperSpare[0] || { x: 1480, y: 650 };
      this.heartFlower = {
        x: spot.x,
        y: spot.y,
        name: 'Guldblomma (+1 ❤️)',
        picked: false,
        isHeartBonus: true
      };
    } else {
      this.heartFlower = null;
    }
  }

  updateLivesUI() {
    if (this.livesDisplay) {
      const l = this.woman ? this.woman.lives : 3;
      if (l === 3) this.livesDisplay.textContent = '❤️❤️❤️';
      else if (l === 2) this.livesDisplay.textContent = '❤️❤️🤍';
      else if (l === 1) this.livesDisplay.textContent = '❤️🤍🤍';
      else this.livesDisplay.textContent = '💀';
    }
  }

  restartFullGame() {
    this.hideEndModal();
    this.woman.lives = 3;
    this.woman.flowersPicked = 0;
    this.woman.hasFlower = false;
    this.woman.velX = 0;
    this.woman.velY = 0;
    this.woman.crossingSide = 'WEST';
    this.woman.zoneCooldown = 0;
    this.woman.crashPhase = 'NONE';
    this.woman.crashZ = 0;
    this.woman.crashSpinAngle = 0;
    this.woman.crashModalShown = false;
    this.woman.state = 'IN_CAR';
    this.woman.visible = false;
    this.bloodPools = [];
    this.skidmarks = [];
    this.midsommarFlowers = 0;
    this.poleGrowthVisual = 0;
    this.midsommarStage = 0;
    this.midsommarComplete = false;
    this.tripsCompleted = 0;
    this.gameStartTime = performance.now();
    this.pendingCrossingEntry = 'CAR';
    this.redCar.speed = 195;
    if (this.redCar.isEmergencyBraking) {
      this.redCar.spawn();
    }
    this.trafficCars = [];
    this.sound?.stopPassingCars();
    this.sound?.stopCarCrash();
    this.sound?.stopGunShots();
    this.sound?.stopFarmerAngry();
    this.sound?.stopGrassRunning();
    this.sound?.stopMeadowAmbience(300);
    this.resetFlowerPatches();
    this.updateLivesUI();
    this.updateFlowerUI();
    this.updatePoleUI();

    // Mjuk övergång till Scen 1 (Korsningen)
    this.switchScene('KORSNING', {
      force: true,
      onComplete: () => {
        this.blueCar.spawn();
        this.showToast('🚗 Ny omgång! Blå bil rusar in mot korsningen — dags att bygga midsommarstång!');
      }
    });
  }

  renderMeadowOverlays(ctx) {
    if (this.currentScene !== 'ANG') return;
    const wy = this.woman.y;
    const fy = this.farmer ? this.farmer.y : 9999;

    // Y-sortering: Rita förgrundsobjekt ovanpå kvinna och bonde om de befinner sig bakom objektets bas
    // 1. Center höbal (bas y: 565)
    if ((wy < 565 || fy < 565) && this.assets.baleCenter) {
      ctx.drawImage(this.assets.baleCenter, 904, 472);
    }

    // 2. Det bruna staketet (bas y: 805)
    if ((wy < 805 || fy < 805) && this.assets.fenceMeadow) {
      ctx.drawImage(this.assets.fenceMeadow, 450, 680);
    }

    // 3. Nedre vänstra höbalen (bas y: 900)
    if ((wy < 900 || fy < 900) && this.assets.baleLeft) {
      ctx.drawImage(this.assets.baleLeft, 84, 737);
    }

    // 4. Nedre högra höbalen (bas y: 1150)
    if ((wy < 1150 || fy < 1150) && this.assets.baleRight) {
      ctx.drawImage(this.assets.baleRight, 2071, 978);
    }

    // 5. Vägskylten (bas y: 1605)
    if ((wy < 1605 || fy < 1605) && this.assets.signRoad) {
      ctx.drawImage(this.assets.signRoad, 1041, 1302);
    }
  }

  addSkidmark(segment) {
    this.skidmarks.push(segment);
    if (this.skidmarks.length > 400) {
      this.skidmarks.shift();
    }
  }

  addBloodPool(x, y, targetRadius = 34, isSmallSplatter = false) {
    const droplets = [];
    const dropCount = isSmallSplatter ? 5 : 10;
    for (let i = 0; i < dropCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = targetRadius * (0.65 + Math.random() * 0.75);
      droplets.push({
        dx: Math.cos(a) * dist,
        dy: Math.sin(a) * dist * 0.65,
        r: Math.random() * (isSmallSplatter ? 2.8 : 4.2) + 1.5
      });
    }
    this.bloodPools.push({
      x,
      y,
      radius: isSmallSplatter ? targetRadius * 0.6 : 6,
      targetRadius,
      growSpeed: isSmallSplatter ? 45 : 32,
      droplets
    });
    if (this.bloodPools.length > 30) {
      this.bloodPools.shift();
    }
  }

  renderBloodPools() {
    if (this.bloodPools.length === 0) return;

    this.ctx.save();
    for (const pool of this.bloodPools) {
      this.ctx.save();
      this.ctx.translate(pool.x, pool.y);

      // Mörkare ytterkant (djup pixel-art blodpöl)
      this.ctx.fillStyle = 'rgba(127, 29, 29, 0.88)';
      this.ctx.beginPath();
      this.ctx.ellipse(0, 2, pool.radius, pool.radius * 0.62, 0.12, 0, Math.PI * 2);
      this.ctx.fill();

      // Organisk sidolob för mer levande pölform
      this.ctx.beginPath();
      this.ctx.ellipse(pool.radius * 0.35, -pool.radius * 0.1, pool.radius * 0.58, pool.radius * 0.38, -0.25, 0, Math.PI * 2);
      this.ctx.ellipse(-pool.radius * 0.32, pool.radius * 0.16, pool.radius * 0.52, pool.radius * 0.34, 0.3, 0, Math.PI * 2);
      this.ctx.fill();

      // Inre klarröd kärna + våt glans
      this.ctx.fillStyle = 'rgba(185, 28, 28, 0.9)';
      this.ctx.beginPath();
      this.ctx.ellipse(-pool.radius * 0.08, 1, pool.radius * 0.68, pool.radius * 0.42, 0.1, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.fillStyle = 'rgba(248, 113, 113, 0.35)';
      this.ctx.beginPath();
      this.ctx.ellipse(-pool.radius * 0.22, -pool.radius * 0.1, pool.radius * 0.22, pool.radius * 0.1, -0.2, 0, Math.PI * 2);
      this.ctx.fill();

      // Små stänkdroppar runt pölen
      this.ctx.fillStyle = 'rgba(153, 27, 27, 0.88)';
      const spreadRatio = pool.radius / pool.targetRadius;
      for (const d of pool.droplets) {
        this.ctx.beginPath();
        this.ctx.ellipse(d.dx * spreadRatio, d.dy * spreadRatio, d.r, d.r * 0.72, 0, 0, Math.PI * 2);
        this.ctx.fill();
      }

      this.ctx.restore();
    }
    this.ctx.restore();
  }

  addParticle(p) {
    this.particles.push(p);
  }

  getMapCoordinates(event) {
    const rect = this.canvas.getBoundingClientRect();
    const screenX = (event.clientX - rect.left) * (this.canvas.width / rect.width);
    const screenY = (event.clientY - rect.top) * (this.canvas.height / rect.height);

    const world = this.camera.screenToWorld(screenX, screenY, this.canvas);
    return {
      x: Math.round(Math.max(0, Math.min(this.mapWidth, world.x))),
      y: Math.round(Math.max(0, Math.min(this.mapHeight, world.y)))
    };
  }

  handleMouseMove(event) {
    this.mouseMapPos = this.getMapCoordinates(event);
    if (this.coordXElem) this.coordXElem.textContent = `X: ${this.mouseMapPos.x}`;
    if (this.coordYElem) this.coordYElem.textContent = `Y: ${this.mouseMapPos.y}`;
  }

  handleCanvasClick(event) {
    const pos = this.getMapCoordinates(event);

    // Klicka på vägskylten, höbalar, staketet eller en blåklintsplätt på ängen!
    if (this.currentScene === 'ANG') {
      // Klicka på vägskylten för att läsa skylten
      if (pos.x >= 1041 && pos.x <= 1318 && pos.y >= 1302 && pos.y <= 1611) {
        this.showToast('🪧 Vägskylt: Töreboda ➡️ (övre) | Skövde ➡️ (nedre)');
        return;
      }

      // Klicka på höbalar
      if ((pos.x >= 904 && pos.x <= 1045 && pos.y >= 472 && pos.y <= 571) ||
          (pos.x >= 2071 && pos.x <= 2287 && pos.y >= 978 && pos.y <= 1159) ||
          (pos.x >= 84 && pos.x <= 281 && pos.y >= 737 && pos.y <= 908)) {
        this.showToast('🌾 En stor rund höbal som doftar ljuvligt av nyslaget sommarhö!');
        return;
      }

      // Klicka på staketet
      if (pos.x >= 450 && pos.x <= 2050 && pos.y >= 680 && pos.y <= 820) {
        this.showToast('🪵 Ett gammalt trästaket. Gå genom hålen och öppningarna för att passera!');
        return;
      }

      // Klicka på Guldblomman (+1 ❤️) om den finns och kvinnan har färre än 3 liv
      if (this.heartFlower && !this.heartFlower.picked && this.woman.lives < 3 &&
          Math.hypot(this.heartFlower.x - pos.x, this.heartFlower.y - pos.y) <= 100) {
        const distToHeart = Math.hypot(this.woman.x - this.heartFlower.x, this.woman.y - this.heartFlower.y);
        if (distToHeart <= 220) {
          this.woman.startPickingFlower(this.heartFlower);
          return;
        } else {
          this.showToast('💛 Gå närmare Guldblomman uppe nära bonden för att plocka den!');
          return;
        }
      }

      const clickedPatch = this.flowerPatches.find(p => !p.picked && Math.hypot(p.x - pos.x, p.y - pos.y) <= 100);
      if (clickedPatch) {
        const distToWoman = Math.hypot(this.woman.x - clickedPatch.x, this.woman.y - clickedPatch.y);
        if (distToWoman <= 220) {
          this.woman.startPickingFlower(clickedPatch);
          return;
        } else {
          this.showToast(`🌸 Gå lite närmare ${clickedPatch.name} för att plocka blomman!`);
        }
      }
    }

    this.waypoints.push({
      x: pos.x,
      y: pos.y,
      timestamp: Date.now()
    });

    if (this.waypoints.length > 20) {
      this.waypoints.shift();
    }
  }

  resizeCanvas() {
    if (!this.canvas) return;
    const container = this.stageContainer || this.canvas.parentElement;
    const cssW = Math.max(1, container ? container.clientWidth : window.innerWidth);
    const cssH = Math.max(1, container ? container.clientHeight : window.innerHeight);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const maxDim = 2560;
    const scale = Math.min(dpr, maxDim / Math.max(cssW, cssH));
    const targetW = Math.max(1, Math.round(cssW * scale));
    const targetH = Math.max(1, Math.round(cssH * scale));

    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.uiScale = targetW / cssW;
  }

  isFullscreen() {
    return !!(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
    );
  }

  enterFullscreen(options = {}) {
    const el = document.documentElement;
    const req = el.requestFullscreen ||
      el.webkitRequestFullscreen ||
      el.mozRequestFullScreen ||
      el.msRequestFullscreen;

    if (!req) {
      if (!options.silent) {
        this.showToast('📱 Tips: Vrid mobilen liggande eller välj "Lägg till på hemskärmen" för helskärm!');
      }
      return;
    }

    try {
      const result = req.call(el, { navigationUI: 'hide' });
      if (result && typeof result.catch === 'function') {
        result.catch(() => {
          if (!options.silent) {
            this.showToast('📱 Kunde inte aktivera helskärm i denna webbläsare — vrid mobilen liggande för bred skärm!');
          }
        });
      }
    } catch {
      if (!options.silent) {
        this.showToast('📱 Vrid mobilen liggande för full bredd!');
      }
    }
  }

  exitFullscreen() {
    const exit = document.exitFullscreen ||
      document.webkitExitFullscreen ||
      document.mozCancelFullScreen ||
      document.msExitFullscreen;
    if (exit) {
      try {
        const res = exit.call(document);
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {}
    }
  }

  toggleFullscreen() {
    if (!this.isFullscreen()) {
      this.enterFullscreen();
    } else {
      this.exitFullscreen();
    }
  }

  handleFullscreenChange() {
    const active = this.isFullscreen();
    document.body.classList.toggle('is-fullscreen', active);
    this.updateFullscreenButton();
    this.resizeCanvas();
    setTimeout(() => this.resizeCanvas(), 120);
  }

  updateFullscreenButton() {
    if (!this.btnFullscreen) return;
    const active = this.isFullscreen();
    this.btnFullscreen.classList.toggle('active', active);
    this.btnFullscreen.title = active ? 'Avsluta helskärm [Esc]' : 'Helskärm [F]';
    this.btnFullscreen.setAttribute('aria-label', active ? 'Avsluta helskärm' : 'Helskärm');
    this.btnFullscreen.innerHTML = active
      ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"></path></svg>`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path></svg>`;
  }

  startLoop() {
    const loop = (timestamp) => {
      const deltaTime = Math.min((timestamp - this.lastTime) / 1000, 0.1);
      this.lastTime = timestamp;

      this.update(timestamp, deltaTime);
      this.render();

      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  update(timestamp, deltaTime) {
    // 1. Hantera scenövergångstoning
    if (this.transition.state === 'FADE_OUT') {
      this.transition.alpha = Math.min(1.0, this.transition.alpha + deltaTime * this.transition.speed);
      if (this.transition.alpha >= 1.0) {
        this.transition.alpha = 1.0;
        this.applySceneSwitch(this.transition.pendingScene);
        this.transition.state = 'FADE_IN';
      }
    } else if (this.transition.state === 'FADE_IN') {
      this.transition.alpha = Math.max(0.0, this.transition.alpha - deltaTime * this.transition.speed);
      if (this.transition.alpha <= 0.0) {
        this.transition.alpha = 0.0;
        this.transition.state = 'IDLE';
        if (this.transition.onComplete) {
          this.transition.onComplete();
          this.transition.onComplete = null;
        }
      }
    }

    if (this.currentScene === 'KORSNING') {
      // Uppdatera bilar i korsningen
      this.redCar.update(deltaTime);
      this.blueCar.update(deltaTime);

      // Generera bara trafik efter att spelaren klickat "Starta spelet"
      if (this.gameStarted) {
        const diff = Math.min(3, this.getDifficultyLevel());
        const stage = Math.min(2, Math.max(0, (this.midsommarStage || 0) - 1));
        const spawnInterval = Math.max(1.35, 3.6 - diff * 0.34 - stage * 0.45);
        const maxCars = Math.min(10, 4 + diff + stage);
        this.trafficSpawnTimer += deltaTime;
        if (this.trafficSpawnTimer >= spawnInterval) {
          this.trafficSpawnTimer = 0;
          if (this.trafficCars.length < maxCars) {
            this.spawnTrafficCar();
          }
        }
      }

      // Mjuk tillväxtanimation på midsommarstången — växer VARJE vända i 5 steg: 4 (stång), 8 (tvärslå), 12 (vänster ring), 16 (höger ring), 20 (klar!)
      const poleVisualStages = [0, 3.1, 5.6, 7.2, 9.2, 12];
      const targetPoleVisual = poleVisualStages[Math.min(poleVisualStages.length - 1, this.midsommarStage)] || 0;
      if (this.poleGrowthVisual < targetPoleVisual) {
        this.poleGrowthVisual = Math.min(targetPoleVisual, this.poleGrowthVisual + deltaTime * 3.2);
      } else if (this.poleGrowthVisual > targetPoleVisual) {
        this.poleGrowthVisual = targetPoleVisual;
      }

      // Festliga blomblad runt den färdiga midsommarstången
      if (this.midsommarComplete && Math.random() < 0.25) {
        const colors = ['#60a5fa', '#facc15', '#34d399', '#93c5fd', '#fef08a'];
        this.addParticle({
          x: this.poleZone.x + (Math.random() - 0.5) * 90,
          y: this.poleZone.y - 130 + (Math.random() - 0.5) * 60,
          vx: 15 + (Math.random() - 0.5) * 30,
          vy: 12 + Math.random() * 20,
          radius: Math.random() * 3.2 + 1.5,
          color: colors[Math.floor(Math.random() * colors.length)],
          life: 0,
          maxLife: 1.8
        });
      }

      for (let i = this.trafficCars.length - 1; i >= 0; i--) {
        const car = this.trafficCars[i];
        car.update(deltaTime);
        if (!car.active) {
          this.trafficCars.splice(i, 1);
        }
      }

      // Uppdatera växande blodpölar
      for (const pool of this.bloodPools) {
        if (pool.radius < pool.targetRadius) {
          pool.radius = Math.min(pool.targetRadius, pool.radius + deltaTime * pool.growSpeed);
        }
      }

      // Kontrollera kollisioner endast i korsningen
      this.checkCollisions();
    } else if (this.currentScene === 'ANG') {
      // Uppdatera ängens svävande sommarpartiklar
      this.updateMeadowParticles(deltaTime);
      // Uppdatera bonden med gevär
      if (this.farmer) {
        this.farmer.update(deltaTime, this.woman);
      }
    }

    // Uppdatera kvinna
    this.woman.update(deltaTime);

    // Dölj styrningspåminnelsen så snart spelaren börjat gå
    if (this.woman.isMoving && this.woman.state === 'CONTROLLABLE' && this.controlsHint && !this.controlsHint.classList.contains('hidden')) {
      this.showControlsHint(false);
    }

    // Uppdatera mobilens virtuella joystick & plocka-knapp
    this.updateTouchControlsUI();

    // Stegljud efter underlag: asfalt (running-on-concrete.mp3) på vägar, gräs (running-in-grass.mp3) på gräs & äng
    const womanIsRunning = (
      this.transition.state === 'IDLE' &&
      this.woman.visible &&
      this.woman.state === 'CONTROLLABLE' &&
      this.woman.isMoving &&
      !this.woman.isPicking
    );
    const footstepSurface = womanIsRunning
      ? this.getGroundSurface(this.woman.x, this.woman.y)
      : 'NONE';
    this.sound?.setFootstepSurface(footstepSurface, deltaTime);

    // Uppdatera kameraföljning
    const targetFollow = this.woman.visible ? this.woman : (this.blueCar.visible ? this.blueCar : null);
    this.camera.update(deltaTime, targetFollow);

    // Uppdatera partiklar (rök, damm, grässtänk, konfetti)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += deltaTime;
      p.x += p.vx * deltaTime;
      p.y += p.vy * deltaTime;
      p.radius *= 0.98;

      if (p.life >= p.maxLife || p.radius < 0.5) {
        this.particles.splice(i, 1);
      }
    }

    // FPS-kalkyl
    this.frameCount++;
    if (timestamp - this.lastFpsUpdate >= 500) {
      this.currentFps = Math.round((this.frameCount * 1000) / (timestamp - this.lastFpsUpdate));
      if (this.fpsCounter) this.fpsCounter.textContent = `${this.currentFps} FPS`;
      this.frameCount = 0;
      this.lastFpsUpdate = timestamp;
    }
  }

  // Ritar en pixel-exakt trädkrona ur BakMap_Korsning.jpg ovanpå karaktären när hon går bakom trädet
  drawCrossingTreeCrown(ctx, tree) {
    if (!this.assets.backgroundCrossing) return;

    ctx.save();
    ctx.beginPath();

    if (tree.type === 'pine') {
      // Gran-silhuett i 3 avsmalnande etager (håller sig innanför trädets mörka kontur)
      const h = tree.baseY - tree.topY;
      const w = tree.halfW;
      ctx.moveTo(tree.cx, tree.topY);
      ctx.lineTo(tree.cx + w * 0.44, tree.topY + h * 0.34);
      ctx.lineTo(tree.cx + w * 0.28, tree.topY + h * 0.36);
      ctx.lineTo(tree.cx + w * 0.74, tree.topY + h * 0.65);
      ctx.lineTo(tree.cx + w * 0.52, tree.topY + h * 0.67);
      ctx.lineTo(tree.cx + w, tree.baseY - 10);
      ctx.quadraticCurveTo(tree.cx, tree.baseY + 2, tree.cx - w, tree.baseY - 10);
      ctx.lineTo(tree.cx - w * 0.52, tree.topY + h * 0.67);
      ctx.lineTo(tree.cx - w * 0.74, tree.topY + h * 0.65);
      ctx.lineTo(tree.cx - w * 0.28, tree.topY + h * 0.36);
      ctx.lineTo(tree.cx - w * 0.44, tree.topY + h * 0.34);
      ctx.closePath();
    } else {
      // Lövträd med mjuk rundad krona
      const crownCenterY = (tree.topY + tree.baseY - 18) * 0.5;
      const rx = tree.halfW;
      const ry = Math.max(24, (tree.baseY - 18 - tree.topY) * 0.54);
      ctx.ellipse(tree.cx, crownCenterY, rx, ry, 0, 0, Math.PI * 2);
    }

    ctx.clip();
    ctx.drawImage(this.assets.backgroundCrossing, 0, 0, this.mapWidth, this.mapHeight);
    ctx.restore();
  }

  render() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // 1. Applicera Virtuell Kamera
    this.ctx.save();
    this.camera.applyTransform(this.ctx, this.canvas);

    // Klipp spelvärlden exakt till kartans gränser så fordon och partiklar aldrig ritas utanför kartan
    this.ctx.beginPath();
    this.ctx.rect(0, 0, this.mapWidth, this.mapHeight);
    this.ctx.clip();

    // Bakgrundskarta (Aktiv scen)
    if (this.assets.background) {
      this.ctx.drawImage(this.assets.background, 0, 0, this.mapWidth, this.mapHeight);
    }

    if (this.currentScene === 'KORSNING') {
      // Sladdspår (Däckgummi på asfalten) & blodpölar vid krasch
      this.renderSkidmarks();
      this.renderBloodPools();

      // Byggplats på gräsplätten för midsommarstången
      this.renderPoleBuildZone();

      // Ingång till Ängen på andra sidan vägen
      this.renderGoalZone();

      // Partiklar under bilar och fötter (damm/gräs)
      this.renderParticles();

      // Körvägar (om aktivt)
      if (this.showPath) {
        this.renderPaths();
      }
    } else if (this.currentScene === 'ANG') {
      // Ängens levande sommaratmosfär (svävande blåklintkronblad och pollen)
      this.renderMeadowAtmosphere();

      // Utgångszon längst ner på vägen tillbaka till Korsningen
      this.renderMeadowExitZone();

      // Blåklintsplättar på ängen
      this.renderFlowerPatches();

      // Allmänna partiklar
      this.renderParticles();
    }

    if (this.currentScene === 'ANG') {
      // 2.5D Y-sortering: Rita bara förgrunds-PNG:er när kvinnan eller bonden faktiskt befinner sig bakom objektet (sparar massor av prestanda!)
      const wy = this.woman.y;
      const wx = this.woman.x;
      const fy = this.farmer ? this.farmer.y : 9999;
      const fx = this.farmer ? this.farmer.x : 9999;

      const drawList = [
        { y: wy, draw: () => this.woman.draw(this.ctx) }
      ];

      if (this.farmer) {
        drawList.push({ y: fy, draw: () => this.farmer.draw(this.ctx) });
      }

      // Höbal Center (bas y: 565, x: 904..1045)
      if (this.assets.baleCenter && ((wy < 565 && wx > 760 && wx < 1190) || (fy < 565 && fx > 760 && fx < 1190))) {
        drawList.push({ y: 565, draw: () => this.ctx.drawImage(this.assets.baleCenter, 904, 472) });
      }
      // Trästaket (bas y: 805, x: 450..2050)
      if (this.assets.fenceMeadow && ((wy < 805 && wy > 460 && wx > 350 && wx < 2150) || (fy < 805 && fy > 460))) {
        drawList.push({ y: 805, draw: () => this.ctx.drawImage(this.assets.fenceMeadow, 450, 680) });
      }
      // Höbal Vänster (bas y: 900, x: 84..281)
      if (this.assets.baleLeft && wy < 900 && wy > 520 && wx < 420) {
        drawList.push({ y: 900, draw: () => this.ctx.drawImage(this.assets.baleLeft, 84, 737) });
      }
      // Höbal Höger (bas y: 1150, x: 2071..2287)
      if (this.assets.baleRight && wy < 1150 && wy > 740 && wx > 1920) {
        drawList.push({ y: 1150, draw: () => this.ctx.drawImage(this.assets.baleRight, 2071, 978) });
      }
      // Vägskylt (bas y: 1605, x: 1041..1318)
      if (this.assets.signRoad && wy < 1605 && wy > 1100 && wx > 900 && wx < 1460) {
        drawList.push({ y: 1605, draw: () => this.ctx.drawImage(this.assets.signRoad, 1041, 1302) });
      }

      // Sortera efter marklinje (Y) och rita i tur och ordning
      drawList.sort((a, b) => a.y - b.y);
      drawList.forEach(item => item.draw());

      // Rita hagelkorn ovanpå
      if (this.farmer) {
        this.farmer.drawPellets(this.ctx);
      }
    } else {
      // Korsningen: 2.5D Y-sortering mellan bilar, kvinna och trädkronor för naturligt djup i bilden
      const crossingDrawList = [];
      this.trafficCars.forEach(car => {
        if (car.active) {
          crossingDrawList.push({ y: car.y, draw: () => car.draw(this.ctx) });
        }
      });
      if (this.redCar.visible) {
        crossingDrawList.push({ y: this.redCar.y, draw: () => this.redCar.draw(this.ctx) });
      }
      if (this.blueCar.visible) {
        crossingDrawList.push({ y: this.blueCar.y, draw: () => this.blueCar.draw(this.ctx) });
      }
      // Midsommarstången på gräsplätten (Y-sorteras så kvinnan kan gå både bakom och framför den!)
      crossingDrawList.push({
        y: this.poleZone.y,
        draw: () => this.renderMidsommarPole(this.ctx)
      });
      if (this.woman.visible) {
        const womanSortY = this.woman.y + (this.woman.state === 'DEAD' && this.woman.crashZ > 12 ? 900 : 0);
        crossingDrawList.push({ y: womanSortY, draw: () => this.woman.draw(this.ctx) });

        // Lägg till förgrunds-trädkronor för träd som kvinnan befinner sig bakom (woman.y < tree.baseY)
        for (const tree of this.crossingTreeOverlays) {
          if (this.woman.y < tree.baseY &&
              this.woman.y > tree.topY - 40 &&
              Math.abs(this.woman.x - tree.cx) < tree.halfW + 65) {
            crossingDrawList.push({
              y: tree.baseY,
              draw: () => this.drawCrossingTreeCrown(this.ctx, tree)
            });
          }
        }
      }
      crossingDrawList.sort((a, b) => a.y - b.y);
      crossingDrawList.forEach(item => item.draw());

      // Visa även trädhinder diskret när "Visa körvägar" är påslaget
      if (this.showPath) {
        this.ctx.save();
        this.ctx.strokeStyle = 'rgba(34, 197, 94, 0.55)';
        this.ctx.fillStyle = 'rgba(34, 197, 94, 0.12)';
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([5, 5]);
        for (const obs of this.crossingObstacles) {
          this.ctx.beginPath();
          this.ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
          this.ctx.fill();
          this.ctx.stroke();
        }
        this.ctx.restore();
      }
    }

    // Hjälpraster
    if (this.showGrid) {
      this.renderGrid();
    }

    // Klickade punkter
    this.renderWaypoints();

    // Återställ kameran
    this.ctx.restore();

    // 2. Mjuk scenövergångstona (Fade effect över hela skärmen)
    if (this.transition.alpha > 0) {
      this.ctx.save();
      this.ctx.fillStyle = `rgba(6, 8, 13, ${this.transition.alpha})`;
      this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

      if (this.transition.alpha > 0.3) {
        const textAlpha = Math.min(1.0, (this.transition.alpha - 0.3) * 2.5);
        const fontPx = Math.round(26 * (this.uiScale || 1));
        this.ctx.font = `600 ${fontPx}px Outfit, sans-serif`;
        this.ctx.fillStyle = `rgba(248, 250, 252, ${textAlpha})`;
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        const msg = this.transition.pendingScene === 'ANG' ? '🌾 Reser vidare till Ängen...' : '🛣️ Återvänder till Korsningen...';
        this.ctx.fillText(msg, this.canvas.width / 2, this.canvas.height / 2);
      }
      this.ctx.restore();
    }
  }

  // --- Byggplats på gräsplätten (markring) ---
  renderPoleBuildZone() {
    const p = this.poleZone;
    const carrying = this.woman.flowersPicked > 0;
    const time = performance.now() * 0.004;
    const pulse = Math.sin(time) * (carrying ? 6 : 2.5);

    this.ctx.save();
    this.ctx.translate(p.x, p.y);

    // Mjuk cirkel på gräset
    this.ctx.fillStyle = carrying
      ? 'rgba(250, 204, 21, 0.24)'
      : (this.midsommarComplete ? 'rgba(59, 130, 246, 0.16)' : 'rgba(250, 204, 21, 0.10)');
    this.ctx.beginPath();
    this.ctx.ellipse(0, 4, p.radius + pulse, (p.radius + pulse) * 0.62, 0, 0, Math.PI * 2);
    this.ctx.fill();

    // Streckad ring
    this.ctx.strokeStyle = carrying ? '#facc15' : (this.midsommarComplete ? '#60a5fa' : 'rgba(250, 204, 21, 0.55)');
    this.ctx.lineWidth = carrying ? 3.5 : 2.2;
    this.ctx.setLineDash([8, 6]);
    this.ctx.beginPath();
    this.ctx.ellipse(0, 4, p.radius + pulse, (p.radius + pulse) * 0.62, 0, 0, Math.PI * 2);
    this.ctx.stroke();

    this.ctx.restore();
  }

  // --- 2.5D Midsommarstång som växer fram mjukt blomma för blomma (0..12 blåklintar) ---
  renderMidsommarPole(ctx) {
    const x = this.poleZone.x;
    const y = this.poleZone.y;
    const g = this.poleGrowthVisual; // Mjukt animerat 0..12
    const flowers = this.midsommarFlowers;
    const time = performance.now() * 0.004;
    const sway = Math.sin(time) * 3;
    const outline = '#1d1a22';

    ctx.save();
    ctx.translate(x, y);

    // 1. Markskugga (växer med stången) & grästuva/sockel
    const shadowRx = 20 + Math.min(1, g / 12) * 20;
    ctx.fillStyle = 'rgba(15, 20, 30, 0.36)';
    ctx.beginPath();
    ctx.ellipse(6, 5, shadowRx, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4d7c0f';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 0 blommor (eller 4 inlämnade inför 8): förberedd träsockel + ev. sparad blåklintsbukett bredvid!
    if (g <= 0.05) {
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.roundRect(-8, -6, 16, 10, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.ellipse(-12, 4, 8, 4, -0.3, 0, Math.PI * 2);
      ctx.ellipse(12, 4, 8, 4, 0.3, 0, Math.PI * 2);
      ctx.fill();

      // Visa de 4 inlämnade blåklintarna liggande som en bukett vid foten tills 8/24 nås!
      if (flowers > 0) {
        const pileSpots = [
          { x: -16, y: 1 }, { x: -10, y: -3 }, { x: 11, y: -2 }, { x: 17, y: 2 }
        ];
        for (let i = 0; i < Math.min(4, flowers); i++) {
          ctx.fillStyle = '#2563eb';
          ctx.strokeStyle = outline;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(pileSpots[i].x, pileSpots[i].y, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#93c5fd';
          ctx.beginPath();
          ctx.arc(pileSpots[i].x - 1, pileSpots[i].y - 1, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      return;
    }

    const drawCornflower = (fx, fy, r = 4.2, isYellow = false, scale = 1) => {
      if (scale <= 0.05) return;
      const rad = r * scale;
      ctx.fillStyle = isYellow ? '#facc15' : '#2563eb';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(fx, fy, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isYellow ? '#fef9c3' : '#93c5fd';
      ctx.beginPath();
      ctx.arc(fx - rad * 0.25, fy - rad * 0.25, rad * 0.4, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawLeafCluster = (lx, ly, rx, ry, scale = 1) => {
      if (scale <= 0.05) return;
      ctx.fillStyle = '#166534';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(lx, ly, rx * scale, ry * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(lx - rx * 0.2 * scale, ly - ry * 0.2 * scale, rx * 0.55 * scale, ry * 0.55 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    // 2. Huvudstången reser sig till full höjd (162 px) redan på Steg 1 (g = 3.1)
    const poleHeight = Math.min(162, 42 + g * 40);
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-6, -poleHeight, 12, poleHeight + 2, 4);
    ctx.fill();
    ctx.stroke();

    // Ljus träkant
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-3, -poleHeight + 3, 3, Math.max(0, poleHeight - 4));

    // 3. Björklöv klättrar upp längs hela pålen redan på Steg 1 (g = 3.1)
    const leafLevels = Math.min(8, Math.floor(g * 2.6));
    for (let i = 0; i < leafLevels; i++) {
      const ly = -16 - i * 19;
      if (ly > -poleHeight + 4) {
        const s = Math.min(1, g - i * 0.32);
        drawLeafCluster(i % 2 === 0 ? -1 : 1, ly, 10.5, 7, Math.max(0.3, s));
      }
    }

    // 4. Tvärslån växer ut åt båda håll mellan blomma 3.5 -> 5.5
    const armY = -112;
    if (g > 3.2 && poleHeight >= 116) {
      const armProgress = Math.min(1, (g - 3.2) / 1.6);
      const armHalfLen = 54 * armProgress;
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-armHalfLen, armY - 5, armHalfLen * 2, 10, 4);
      ctx.fill();
      ctx.stroke();

      // Björkris växer ut längs tvärslån (blomma 4..6)
      if (g > 4.0) {
        const leafArmProgress = Math.min(1, (g - 4.0) / 1.5);
        const maxArmX = 44 * leafArmProgress;
        for (let lx = -42; lx <= 42; lx += 16) {
          if (Math.abs(lx) <= maxArmX + 4) {
            drawLeafCluster(lx, armY, 9.5, 7, Math.min(1, (maxArmX + 8 - Math.abs(lx)) / 12));
          }
        }
      }
    }

    // 5. Vänster lövkrans växer fram vid blomma 6.5 -> 7.5, höger lövkrans vid blomma 7.5 -> 8.5!
    const drawWreath = (wx, idx, appearAt) => {
      if (g <= appearAt) return;
      const wScale = Math.min(1, (g - appearAt) / 0.85);
      const wreathSwing = Math.sin(time + idx * 1.4) * 2.2;
      const cx = wx + wreathSwing;
      const cy = armY + 27;
      const rad = 17.5 * wScale;

      // Snöre
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx, armY + 4);
      ctx.lineTo(cx, cy - rad + 1);
      ctx.stroke();

      // Lövkrans
      ctx.strokeStyle = outline;
      ctx.lineWidth = 10 * wScale;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 6.5 * wScale;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2.2 * wScale;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, -Math.PI * 0.85, Math.PI * 0.1);
      ctx.stroke();

      // Blåklint runt kransen växer fram blomma 8 -> 10
      const wreathFlowers = Math.min(6, Math.max(0, Math.floor((g - appearAt) * 3)));
      for (let k = 0; k < wreathFlowers; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.3;
        drawCornflower(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, 3.8, k % 3 === 0, wScale);
      }

      // Fladdrande blågula band (dyker upp på slutsteget 20/20 tillsammans med toppkransen & flaggan)
      const ribbonThreshold = idx === 0 ? 10.0 : 10.6;
      if (g > ribbonThreshold) {
        const ribScale = Math.min(1, (g - ribbonThreshold) / 0.8);
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = '#2563eb';
        ctx.beginPath();
        ctx.moveTo(cx - 4, cy + rad - 1);
        ctx.quadraticCurveTo(cx - 8 + sway, cy + rad + 12 * ribScale, cx - 3 + sway * 1.4, cy + rad + 23 * ribScale);
        ctx.stroke();

        ctx.strokeStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(cx + 4, cy + rad - 1);
        ctx.quadraticCurveTo(cx + 8 + sway, cy + rad + 13 * ribScale, cx + 5 + sway * 1.4, cy + rad + 24 * ribScale);
        ctx.stroke();
      }
    };

    // En ring i taget! Vänster ring vid Steg 2 (12/20, g=7.2), höger ring vid Steg 3 (16/20, g=9.2)
    drawWreath(-42, 0, 6.2);
    drawWreath(42, 1, 7.8);

    // 6. Blåklint & prästkragar som slår ut en efter en för varje levererad blomma (1..12)
    const flowerSpots = [
      { x: -7, y: -14, yellow: false, at: 0.7 },
      { x: 8, y: -26, yellow: false, at: 1.5 },
      { x: -5, y: -44, yellow: true, at: 2.3 },
      { x: 6, y: -64, yellow: false, at: 3.1 },
      { x: -6, y: -86, yellow: false, at: 3.9 },
      { x: -24, y: -112, yellow: false, at: 4.8 },
      { x: 24, y: -112, yellow: false, at: 5.5 },
      { x: 0, y: -112, yellow: true, at: 6.2 },
      { x: -6, y: -130, yellow: false, at: 7.8 },
      { x: 6, y: -144, yellow: true, at: 9.2 },
      { x: -44, y: -112, yellow: false, at: 10.2 },
      { x: 44, y: -112, yellow: false, at: 10.8 }
    ];
    for (const sp of flowerSpots) {
      if (g > sp.at && Math.abs(sp.y) <= poleHeight + 6) {
        const s = Math.min(1, (g - sp.at) / 0.5);
        drawCornflower(sp.x, sp.y, 4.5, sp.yellow, s);
      }
    }

    // 7. Toppkrans (blomma 11+)
    if (g > 10.5) {
      const topScale = Math.min(1, (g - 10.5) / 0.7);
      drawLeafCluster(0, -162, 14, 9.5, topScale);
      drawCornflower(-7, -163, 4.3, false, topScale);
      drawCornflower(7, -163, 4.3, false, topScale);
      drawCornflower(0, -169, 4.6, true, topScale);
    }

    // 8. Blomma 12 (FÄRDIG!): Svensk flagga hissas i toppen och vajar i sommarbrisen!
    if (g >= 11.4 || flowers >= this.midsommarGoal) {
      const flagScale = Math.min(1, (g - 11.3) / 0.7);
      const flagBaseY = -172;
      const mastH = 26 * flagScale;
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, flagBaseY);
      ctx.lineTo(0, flagBaseY - mastH);
      ctx.stroke();

      if (flagScale > 0.35) {
        const fw = 30 * flagScale;
        ctx.fillStyle = '#005b99';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(1, flagBaseY - mastH + 1);
        ctx.quadraticCurveTo(1 + fw * 0.5, flagBaseY - mastH - 1 + sway * 0.7, 1 + fw, flagBaseY - mastH + 2 + sway);
        ctx.lineTo(1 + fw, flagBaseY - mastH + 17 * flagScale + sway);
        ctx.quadraticCurveTo(1 + fw * 0.5, flagBaseY - mastH + 14 * flagScale + sway * 0.7, 1, flagBaseY - mastH + 16 * flagScale);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Gult kors i flaggan
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3 * flagScale;
        ctx.beginPath();
        ctx.moveTo(1, flagBaseY - mastH + 8.5 * flagScale);
        ctx.quadraticCurveTo(1 + fw * 0.5, flagBaseY - mastH + 6.5 * flagScale + sway * 0.7, fw, flagBaseY - mastH + 9.5 * flagScale + sway);
        ctx.moveTo(1 + fw * 0.33, flagBaseY - mastH + 1 + sway * 0.35);
        ctx.lineTo(1 + fw * 0.33, flagBaseY - mastH + 16 * flagScale + sway * 0.35);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  // --- Utgångszon längst ner på Ängen (låses upp först när kvinnan har 4/4 blåklint!) ---
  renderMeadowExitZone() {
    const ex = this.meadowExitZone;
    const isUnlocked = this.woman.flowersPicked >= this.woman.maxCarry;
    const time = performance.now() * 0.004;
    const pulse = Math.sin(time) * (isUnlocked ? 9 : 3);

    this.ctx.save();
    this.ctx.translate(ex.x, ex.y);

    this.ctx.fillStyle = isUnlocked ? 'rgba(16, 185, 129, 0.36)' : 'rgba(220, 38, 38, 0.20)';
    this.ctx.beginPath();
    this.ctx.ellipse(0, 0, ex.radius + pulse, (ex.radius + pulse) * 0.45, 0, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.strokeStyle = isUnlocked ? '#34d399' : 'rgba(248, 113, 113, 0.78)';
    this.ctx.lineWidth = isUnlocked ? 4.8 : 3;
    this.ctx.setLineDash([12, 8]);
    this.ctx.beginPath();
    this.ctx.ellipse(0, 0, ex.radius + pulse, (ex.radius + pulse) * 0.45, 0, 0, Math.PI * 2);
    this.ctx.stroke();

    this.ctx.setLineDash([]);
    this.ctx.font = 'bold 24px Outfit, sans-serif';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.lineWidth = 5;
    this.ctx.strokeStyle = 'rgba(10, 15, 28, 0.94)';

    const exitText = isUnlocked
      ? `⬅️ TILLBAKA ÖVER VÄGEN (4/4 🌸 UPPLÅST!)`
      : `🔒 LÅST: Plocka 4/4 blåklint först (${this.woman.flowersPicked}/4 🌸)`;
    this.ctx.strokeText(exitText, 0, -4);
    this.ctx.fillStyle = isUnlocked ? '#fef08a' : '#fca5a5';
    this.ctx.fillText(exitText, 0, -4);

    this.ctx.restore();
  }

  renderGoalZone() {
    const g = this.goal;
    const carryingFull = this.woman.flowersPicked >= this.woman.maxCarry;
    const time = performance.now() * 0.003;
    const pulse = Math.sin(time) * 4;

    this.ctx.save();
    this.ctx.translate(g.x, g.y);

    // Mjuk glödande cirkel
    this.ctx.fillStyle = carryingFull ? 'rgba(148, 163, 184, 0.16)' : 'rgba(16, 185, 129, 0.24)';
    this.ctx.beginPath();
    this.ctx.arc(0, 0, g.radius + pulse, 0, Math.PI * 2);
    this.ctx.fill();

    // Pulserande yttre streckad ring
    this.ctx.strokeStyle = carryingFull ? 'rgba(148, 163, 184, 0.6)' : 'rgba(52, 211, 153, 0.9)';
    this.ctx.lineWidth = 3.5;
    this.ctx.setLineDash([8, 6]);
    this.ctx.beginPath();
    this.ctx.arc(0, 0, g.radius + pulse, 0, Math.PI * 2);
    this.ctx.stroke();

    // Inre cirkel
    this.ctx.fillStyle = carryingFull ? 'rgba(148, 163, 184, 0.3)' : 'rgba(16, 185, 129, 0.42)';
    this.ctx.beginPath();
    this.ctx.arc(0, 0, 18, 0, Math.PI * 2);
    this.ctx.fill();

    // Ikon
    this.ctx.font = '22px sans-serif';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(carryingFull ? '💐' : '🌾', 0, -2);

    this.ctx.restore();
  }

  renderSkidmarks() {
    if (this.skidmarks.length === 0) return;

    this.ctx.save();
    this.ctx.lineCap = 'round';
    this.skidmarks.forEach(sm => {
      this.ctx.beginPath();
      this.ctx.moveTo(sm.x1, sm.y1);
      this.ctx.lineTo(sm.x2, sm.y2);
      this.ctx.strokeStyle = `rgba(18, 22, 28, ${sm.opacity})`;
      this.ctx.lineWidth = sm.width;
      this.ctx.stroke();
    });
    this.ctx.restore();
  }

  renderParticles() {
    if (this.particles.length === 0) return;

    this.ctx.save();
    this.particles.forEach(p => {
      const alpha = Math.max(0, 1 - (p.life / p.maxLife));
      this.ctx.save();
      this.ctx.globalAlpha = alpha;
      this.ctx.fillStyle = p.color;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.restore();
    });
    this.ctx.restore();
  }

  renderPaths() {
    this.ctx.save();

    // Röd rutt
    const redSamples = this.redRoadPath.samples;
    if (redSamples.length > 0) {
      this.ctx.beginPath();
      this.ctx.moveTo(redSamples[0].x, redSamples[0].y);
      for (let i = 1; i < redSamples.length; i++) {
        this.ctx.lineTo(redSamples[i].x, redSamples[i].y);
      }
      this.ctx.strokeStyle = 'rgba(239, 68, 68, 0.6)';
      this.ctx.lineWidth = 3;
      this.ctx.setLineDash([8, 8]);
      this.ctx.stroke();
    }

    // Blå aktiv rutt
    const blueSamples = this.blueRoadPaths[this.activeBlueRouteIndex].samples;
    if (blueSamples.length > 0) {
      this.ctx.beginPath();
      this.ctx.moveTo(blueSamples[0].x, blueSamples[0].y);
      for (let i = 1; i < blueSamples.length; i++) {
        this.ctx.lineTo(blueSamples[i].x, blueSamples[i].y);
      }
      this.ctx.strokeStyle = 'rgba(59, 130, 246, 0.75)';
      this.ctx.lineWidth = 4;
      this.ctx.setLineDash([6, 6]);
      this.ctx.stroke();

      // Slutposition i gräset
      const endPt = blueSamples[blueSamples.length - 1];
      this.ctx.fillStyle = '#3b82f6';
      this.ctx.beginPath();
      this.ctx.arc(endPt.x, endPt.y, 9, 0, Math.PI * 2);
      this.ctx.fill();
    }

    this.ctx.restore();
  }

  renderGrid() {
    const gridSize = 100;
    this.ctx.save();
    this.ctx.strokeStyle = 'rgba(56, 189, 248, 0.15)';
    this.ctx.lineWidth = 1;
    this.ctx.font = '14px JetBrains Mono, monospace';
    this.ctx.fillStyle = 'rgba(56, 189, 248, 0.4)';

    for (let x = 0; x < this.mapWidth; x += gridSize) {
      this.ctx.beginPath();
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, this.mapHeight);
      this.ctx.stroke();
      this.ctx.fillText(`${x}`, x + 4, 18);
    }

    for (let y = 0; y < this.mapHeight; y += gridSize) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(this.mapWidth, y);
      this.ctx.stroke();
      this.ctx.fillText(`${y}`, 4, y + 16);
    }

    this.ctx.restore();
  }

  renderWaypoints() {
    if (this.waypoints.length === 0) return;

    this.ctx.save();
    this.waypoints.forEach((pt, index) => {
      this.ctx.beginPath();
      this.ctx.arc(pt.x, pt.y, 8, 0, Math.PI * 2);
      this.ctx.fillStyle = 'rgba(56, 189, 248, 0.7)';
      this.ctx.fill();
      this.ctx.strokeStyle = '#ffffff';
      this.ctx.lineWidth = 2;
      this.ctx.stroke();

      this.ctx.font = 'bold 12px Outfit, sans-serif';
      this.ctx.fillStyle = '#0f172a';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(`${index + 1}`, pt.x, pt.y);

      if (index > 0) {
        const prev = this.waypoints[index - 1];
        this.ctx.beginPath();
        this.ctx.setLineDash([4, 4]);
        this.ctx.moveTo(prev.x, prev.y);
        this.ctx.lineTo(pt.x, pt.y);
        this.ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
        this.ctx.lineWidth = 2;
        this.ctx.stroke();
      }
    });
    this.ctx.restore();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.blueClintGame = new BlueClintGame();
});
