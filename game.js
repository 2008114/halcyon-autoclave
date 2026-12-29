(() => {
  "use strict";

  // ============================================================================
  // 1. CANVAS & DIMENSIONS
  // ============================================================================
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 600;
  const CHAMBER = {
    x: 36,
    y: 78,
    width: LOGICAL_WIDTH - 72,
    height: LOGICAL_HEIGHT - 114,
  };

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_WIDTH * dpr;
    canvas.height = LOGICAL_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ============================================================================
  // 2. GAME STATES & CONSTANTS
  // ============================================================================
  const GAME_STATES = {
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    LEVEL_CLEAR: "LEVEL_CLEAR",
    GAME_OVER: "GAME_OVER",
  };

  const MODES = [
    { id: "STEAM", key: "1", label: "STEAM JET", color: "#38bdf8", glow: "rgba(56, 189, 248, 0.45)" },
    { id: "UV", key: "2", label: "UV PULSE", color: "#c084fc", glow: "rgba(192, 132, 252, 0.45)" },
    { id: "CRYO", key: "3", label: "CRYO VENT", color: "#fbbf24", glow: "rgba(251, 191, 36, 0.45)" },
  ];

  const VALVE_STATES = [
    { id: "CLOSED", label: "CLOSED", color: "#ef4444", pressureRate: 2.2 },
    { id: "PARTIAL", label: "PARTIAL", color: "#f59e0b", pressureRate: -0.8 },
    { id: "OPEN", label: "OPEN", color: "#34d399", pressureRate: -3.2 },
  ];

  // ============================================================================
  // 3. CUSTOM STATE VARIABLES
  // ============================================================================
  const state = {
    currentState: GAME_STATES.MENU,
    showInstructions: false,
    score: 0,
    highScore: Number(localStorage.getItem("halcyon_autoclave_high_score") || 0),
    level: 1,
    combo: 1,
    comboTimer: 0,
    pressure: 45,
    targetPressure: 55,
    minSafePressure: 25,
    maxSafePressure: 85,
    maxPressure: 100,
    temperature: 36,
    activeModeIndex: 0,
    levelTimer: 0,
    time: 0,
    screenShake: 0,
    lastTime: 0,

    player: {
      x: LOGICAL_WIDTH / 2,
      y: LOGICAL_HEIGHT / 2 + 40,
      vx: 0,
      vy: 0,
      radius: 16,
      speed: 290,
      cooldown: 0,
      isMoving: false,
      walkPhase: 0,
      interactTimer: 0,
      facing: 1,
    },

    mouse: {
      x: LOGICAL_WIDTH / 2,
      y: LOGICAL_HEIGHT / 2,
      down: false,
      inside: false,
    },

    keys: Object.create(null),
    valves: {
      VALVE_L: 0,
      VALVE_R: 0,
      VALVE_C: 0,
    },
    valveSpin: {
      VALVE_L: 0,
      VALVE_R: 0,
      VALVE_C: 0,
    },
    valveSequence: ["VALVE_L", "VALVE_R"],
    sequenceStep: 0,
    steamSurgeTimer: 0,
    steamTransfers: 0,
    requiredTransfers: 2,
    lastActiveValve: "VALVE_L",
    stableScoreTimer: 0,
    unsafeTimer: 0,
    maxUnsafeTime: 4.0,
    safetyInterruptTimer: 0,
    steamReleaseCooldown: 0,
    trays: [
      { id: 1, progress: 0, sterilized: false },
      { id: 2, progress: 0, sterilized: false },
    ],
    nodes: [
      { id: "A", name: "NODE A", x: AUTOCLAVE_CX - 190, y: AUTOCLAVE_CY + 8, valveId: "VALVE_L", pressure: 45, progress: 0, sterilized: false, color: "#38bdf8" },
      { id: "B", name: "NODE B", x: AUTOCLAVE_CX + 190, y: AUTOCLAVE_CY + 8, valveId: "VALVE_R", pressure: 45, progress: 0, sterilized: false, color: "#34d399" },
    ],
    eddiesEnabled: false,
    eddies: [],
    frictionMode: "HIGH", // "HIGH" | "ZERO"
    frictionTimer: 0,
    frictionCycleDuration: 8.0,
    tutorial: {
      visible: true,
      step: 0, // 0: Move, 1: Valve, 2: Sequence, 3: Sterilize, 4: Done
      moved: false,
      valved: false,
      sequenced: false,
    },
    specimens: [],
    pulses: [],
    particles: [],
  };

  // ============================================================================
  // 3B. COASTAL TIDEPOOL ENVIRONMENT DATA
  // ============================================================================
  const WATERFALLS = [
    { x: CHAMBER.x + 115, y: CHAMBER.y - 6, width: 24, height: 48 },
    { x: CHAMBER.x + CHAMBER.width - 145, y: CHAMBER.y - 6, width: 18, height: 42 },
  ];

  const COASTAL_ROCKS = [
    { x: CHAMBER.x + 28, y: CHAMBER.y + 34, rx: 38, ry: 22, rot: -0.2, color: "#1e2d38" },
    { x: CHAMBER.x + 70, y: CHAMBER.y + 18, rx: 24, ry: 15, rot: 0.15, color: "#263845" },
    { x: CHAMBER.x + CHAMBER.width - 34, y: CHAMBER.y + 42, rx: 42, ry: 24, rot: 0.25, color: "#1b2933" },
    { x: CHAMBER.x + 42, y: CHAMBER.y + CHAMBER.height - 26, rx: 46, ry: 22, rot: 0.1, color: "#1c2b36" },
    { x: CHAMBER.x + CHAMBER.width - 48, y: CHAMBER.y + CHAMBER.height - 28, rx: 52, ry: 24, rot: -0.18, color: "#21323f" },
    { x: CHAMBER.x + CHAMBER.width / 2 - 190, y: CHAMBER.y + CHAMBER.height - 14, rx: 30, ry: 14, rot: 0.05, color: "#253744" },
    { x: CHAMBER.x + CHAMBER.width / 2 + 165, y: CHAMBER.y + 14, rx: 32, ry: 15, rot: -0.1, color: "#233440" },
  ];

  const SEAWEED = [
    { x: CHAMBER.x + 24, y: CHAMBER.y + CHAMBER.height - 32, blades: 4, h: 48, color: "#15803d" },
    { x: CHAMBER.x + 56, y: CHAMBER.y + CHAMBER.height - 18, blades: 3, h: 36, color: "#16a34a" },
    { x: CHAMBER.x + CHAMBER.width - 28, y: CHAMBER.y + CHAMBER.height - 34, blades: 4, h: 52, color: "#15803d" },
    { x: CHAMBER.x + CHAMBER.width - 66, y: CHAMBER.y + CHAMBER.height - 18, blades: 3, h: 34, color: "#22c55e" },
    { x: CHAMBER.x + 22, y: CHAMBER.y + 140, blades: 3, h: 38, color: "#16a34a" },
    { x: CHAMBER.x + CHAMBER.width - 24, y: CHAMBER.y + 190, blades: 3, h: 40, color: "#15803d" },
  ];

  // Solid colliders: Autoclave Chamber, Processing Nodes, and Stone Platforms
  const AUTOCLAVE_CX = CHAMBER.x + CHAMBER.width / 2;
  const AUTOCLAVE_CY = CHAMBER.y + 68;
  const SOLID_RECTS = [
    { x: AUTOCLAVE_CX - 64, y: AUTOCLAVE_CY - 34, w: 128, h: 74 }, // Central Pressure Chamber
    { x: CHAMBER.x + 165, y: CHAMBER.y + 275, w: 96, h: 26 },     // Left Stone Platform
    { x: CHAMBER.x + CHAMBER.width - 261, y: CHAMBER.y + 275, w: 96, h: 26 }, // Right Stone Platform
  ];

  const SOLID_CIRCLES = [
    { x: AUTOCLAVE_CX - 190, y: AUTOCLAVE_CY + 8, r: 22 }, // Node A
    { x: AUTOCLAVE_CX + 190, y: AUTOCLAVE_CY + 8, r: 22 }, // Node B
    ...COASTAL_ROCKS.map((r) => ({ x: r.x, y: r.y, r: Math.min(r.rx, r.ry) * 0.85 })),
  ];

  const INTERACTABLES = [
    { id: "VALVE_L", label: "VENT LEFT VALVE", x: AUTOCLAVE_CX - 115, y: AUTOCLAVE_CY - 6, r: 38 },
    { id: "VALVE_R", label: "VENT RIGHT VALVE", x: AUTOCLAVE_CX + 115, y: AUTOCLAVE_CY - 6, r: 38 },
    { id: "TRAYS", label: "CYCLE SEALED TRAYS", x: AUTOCLAVE_CX, y: AUTOCLAVE_CY + 44, r: 46 },
  ];

  // Level 2+ Connected Rooms & Second Autoclave
  const LEVEL2_WALLS = [
    { x: CHAMBER.x + 110, y: CHAMBER.y + 210, w: 220, h: 20 },
    { x: CHAMBER.x + 430, y: CHAMBER.y + 210, w: 240, h: 20 },
  ];
  const AUX_VALVE = { id: "VALVE_C", label: "AUXILIARY VALVE", x: CHAMBER.x + CHAMBER.width - 150, y: CHAMBER.y + 340, r: 38 };

  // ============================================================================
  // 4. INPUT HANDLING (KEYBOARD & MOUSE)
  // ============================================================================
  function getCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = LOGICAL_WIDTH / rect.width;
    const scaleY = LOGICAL_HEIGHT / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener("mousemove", (e) => {
    const pos = getCanvasCoords(e.clientX, e.clientY);
    state.mouse.x = pos.x;
    state.mouse.y = pos.y;
    state.mouse.inside = true;
  });

  canvas.addEventListener("mouseleave", () => {
    state.mouse.inside = false;
    state.mouse.down = false;
  });

  canvas.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    const pos = getCanvasCoords(e.clientX, e.clientY);
    state.mouse.x = pos.x;
    state.mouse.y = pos.y;
    state.mouse.down = true;

    if (state.currentState === GAME_STATES.MENU) {
      if (state.showInstructions) {
        if (isInsideRect(pos.x, pos.y, LOGICAL_WIDTH / 2 - 110, LOGICAL_HEIGHT / 2 + 120, 220, 40)) {
          state.showInstructions = false;
        }
      } else {
        const cx = LOGICAL_WIDTH / 2;
        const cy = LOGICAL_HEIGHT / 2;
        if (isInsideRect(pos.x, pos.y, cx - 110, cy + 10, 220, 40)) {
          startNewGame();
        } else if (isInsideRect(pos.x, pos.y, cx - 110, cy + 60, 220, 40)) {
          state.showInstructions = true;
        } else if (isInsideRect(pos.x, pos.y, cx - 110, cy + 110, 220, 40)) {
          state.showInstructions = false;
          window.close();
        }
      }
    } else if (state.currentState === GAME_STATES.PLAYING) {
      if (!tryClickValve(pos.x, pos.y)) {
        fireSterilizerPulse();
      }
    } else if (state.currentState === GAME_STATES.PAUSED) {
      const cx = LOGICAL_WIDTH / 2;
      const cy = LOGICAL_HEIGHT / 2;
      if (isInsideRect(pos.x, pos.y, cx - 110, cy + 4, 220, 38)) {
        state.currentState = GAME_STATES.PLAYING;
      } else if (isInsideRect(pos.x, pos.y, cx - 110, cy + 50, 220, 38)) {
        restartCurrentLevel();
      } else if (isInsideRect(pos.x, pos.y, cx - 110, cy + 96, 220, 38)) {
        startNewGame();
      }
    } else if (state.currentState === GAME_STATES.LEVEL_CLEAR) {
      if (isInsideButton(pos.x, pos.y)) {
        advanceToNextLevel();
      }
    } else if (state.currentState === GAME_STATES.GAME_OVER) {
      if (isInsideButton(pos.x, pos.y)) {
        restartCurrentLevel();
      }
    }
  });

  window.addEventListener("mouseup", () => {
    state.mouse.down = false;
  });

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    state.keys[code] = true;

    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)) {
      e.preventDefault();
    }

    if (code === "Digit1") state.activeModeIndex = 0;
    if (code === "Digit2") state.activeModeIndex = 1;
    if (code === "Digit3") state.activeModeIndex = 2;

    if (code === "KeyQ") {
      state.activeModeIndex = (state.activeModeIndex + MODES.length - 1) % MODES.length;
    }
    if (code === "KeyE") {
      state.activeModeIndex = (state.activeModeIndex + 1) % MODES.length;
    }

    if (code === "KeyP" || code === "Escape") {
      if (state.currentState === GAME_STATES.PLAYING) {
        state.currentState = GAME_STATES.PAUSED;
      } else if (state.currentState === GAME_STATES.PAUSED) {
        state.currentState = GAME_STATES.PLAYING;
      }
    }

    if (code === "KeyR" && (state.currentState === GAME_STATES.PLAYING || state.currentState === GAME_STATES.GAME_OVER || state.currentState === GAME_STATES.PAUSED)) {
      startNewGame();
    }

    if (code === "KeyF" && state.currentState === GAME_STATES.PLAYING) {
      interactWithNearbyControl();
    }

    if (code === "KeyH" && state.currentState === GAME_STATES.PLAYING) {
      state.tutorial.visible = !state.tutorial.visible;
    }

    if (code === "Enter" || code === "Space") {
      if (state.currentState === GAME_STATES.MENU) {
        startNewGame();
      } else if (state.currentState === GAME_STATES.PLAYING && code === "Space") {
        fireSterilizerPulse();
      } else if (state.currentState === GAME_STATES.LEVEL_CLEAR) {
        advanceToNextLevel();
      } else if (state.currentState === GAME_STATES.GAME_OVER && code === "Enter") {
        startNewGame();
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    state.keys[e.code] = false;
  });

  // ============================================================================
  // 5. GAME FLOW & LEVEL GENERATION
  // ============================================================================
  function startNewGame() {
    state.score = 0;
    state.level = 1;
    state.combo = 1;
    state.comboTimer = 0;
    state.pressure = 45;
    state.targetPressure = 55;
    state.minSafePressure = 25;
    state.maxSafePressure = 85;
    state.temperature = 36;
    state.activeModeIndex = 0;
    state.valves.VALVE_L = 0;
    state.valves.VALVE_R = 0;
    state.valves.VALVE_C = 0;
    state.valveSpin.VALVE_L = 0;
    state.valveSpin.VALVE_R = 0;
    state.valveSpin.VALVE_C = 0;
    state.sequenceStep = 0;
    state.steamSurgeTimer = 0;
    state.steamTransfers = 0;
    state.requiredTransfers = 2;
    state.unsafeTimer = 0;
    state.safetyInterruptTimer = 0;
    state.steamReleaseCooldown = 0;
    state.pulses = [];
    state.particles = [];
    state.player.x = LOGICAL_WIDTH / 2;
    state.player.y = LOGICAL_HEIGHT / 2 + 40;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.cooldown = 0;
    state.frictionMode = "HIGH";
    state.frictionTimer = 0;
    spawnLevel(state.level);
    state.currentState = GAME_STATES.PLAYING;
  }

  function restartCurrentLevel() {
    state.pressure = 45;
    state.temperature = 36;
    state.unsafeTimer = 0;
    state.safetyInterruptTimer = 0;
    state.steamReleaseCooldown = 0;
    state.steamSurgeTimer = 0;
    state.valves.VALVE_L = 0;
    state.valves.VALVE_R = 0;
    state.valves.VALVE_C = 0;
    state.valveSpin.VALVE_L = 0;
    state.valveSpin.VALVE_R = 0;
    state.valveSpin.VALVE_C = 0;
    state.pulses = [];
    state.particles = [];
    state.player.x = LOGICAL_WIDTH / 2;
    state.player.y = LOGICAL_HEIGHT / 2 + 40;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.cooldown = 0;
    state.frictionMode = "HIGH";
    state.frictionTimer = 0;
    spawnLevel(state.level);
    state.currentState = GAME_STATES.PLAYING;
  }

  function advanceToNextLevel() {
    state.level += 1;
    state.pressure = Math.max(15, state.pressure - 22);
    state.pulses = [];
    spawnLevel(state.level);
    state.currentState = GAME_STATES.PLAYING;
  }

  function spawnLevel(level) {
    state.specimens = [];
    state.levelTimer = 0;
    state.steamTransfers = 0;
    state.requiredTransfers = Math.min(2 + Math.floor((level - 1) / 2), 4);
    state.eddiesEnabled = level > 1;
    state.eddies = level > 1
      ? [
          { x: CHAMBER.x + 220, y: CHAMBER.y + 320, vx: 26, vy: 16, r: 12, maxR: 36, phase: "WARNING", timer: 0 },
          { x: CHAMBER.x + 620, y: CHAMBER.y + 150, vx: -24, vy: 18, r: 12, maxR: 36, phase: "BLOCKING", timer: 1.5 },
        ]
      : [];
    state.nodes = level === 1
      ? [
          { id: "A", name: "NODE A", x: AUTOCLAVE_CX - 190, y: AUTOCLAVE_CY + 8, valveId: "VALVE_L", pressure: 45, progress: 0, sterilized: false, color: "#38bdf8" },
          { id: "B", name: "NODE B", x: AUTOCLAVE_CX + 190, y: AUTOCLAVE_CY + 8, valveId: "VALVE_R", pressure: 45, progress: 0, sterilized: false, color: "#34d399" },
        ]
      : [
          { id: "A", name: "NODE A", x: AUTOCLAVE_CX - 190, y: AUTOCLAVE_CY + 8, valveId: "VALVE_L", pressure: 45, progress: 0, sterilized: false, color: "#38bdf8" },
          { id: "B", name: "NODE B", x: AUTOCLAVE_CX + 190, y: AUTOCLAVE_CY + 8, valveId: "VALVE_R", pressure: 45, progress: 0, sterilized: false, color: "#34d399" },
          { id: "C", name: "NODE C", x: AUX_VALVE.x + 80, y: AUX_VALVE.y + 14, valveId: "VALVE_C", pressure: 45, progress: 0, sterilized: false, color: "#c084fc" },
        ];
    state.valveSequence = level === 1 ? ["VALVE_L", "VALVE_R"] : ["VALVE_L", "VALVE_R", "VALVE_C"];
    state.sequenceStep = 0;
    state.trays = level === 1
      ? [
          { id: 1, progress: 0, sterilized: false },
          { id: 2, progress: 0, sterilized: false },
        ]
      : [
          { id: 1, progress: 0, sterilized: false },
          { id: 2, progress: 0, sterilized: false },
          { id: 3, progress: 0, sterilized: false },
        ];
      ? [
          { id: 1, progress: 0, sterilized: false },
          { id: 2, progress: 0, sterilized: false },
        ]
      : [
          { id: 1, progress: 0, sterilized: false },
          { id: 2, progress: 0, sterilized: false },
          { id: 3, progress: 0, sterilized: false },
        ];
    const count = level === 1 ? 4 : Math.min(5 + level * 2, 22);

    for (let i = 0; i < count; i++) {
      const modeIndex = i % MODES.length;
      const radius = 15 + (i % 3) * 3;
      const angle = Math.random() * Math.PI * 2;
      const speed = 55 + level * 12 + Math.random() * 45;

      let sx = CHAMBER.x + radius + 24 + Math.random() * (CHAMBER.width - radius * 2 - 48);
      let sy = CHAMBER.y + radius + 24 + Math.random() * (CHAMBER.height - radius * 2 - 48);

      // Keep initial spawn away from player center
      const dx = sx - state.player.x;
      const dy = sy - state.player.y;
      if (Math.hypot(dx, dy) < 95) {
        sx = CHAMBER.x + 60 + ((i * 73) % (CHAMBER.width - 120));
        sy = CHAMBER.y + 60 + ((i * 47) % (CHAMBER.height - 120));
      }

      state.specimens.push({
        x: sx,
        y: sy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius,
        modeIndex,
        hp: 1 + Math.floor((level - 1) / 3),
        pulsePhase: Math.random() * Math.PI * 2,
      });
    }
  }

  function fireSterilizerPulse() {
    if (state.player.cooldown > 0) return;

    const dx = state.mouse.x - state.player.x;
    const dy = state.mouse.y - state.player.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = 520;

    state.pulses.push({
      x: state.player.x,
      y: state.player.y,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      radius: 7,
      modeIndex: state.activeModeIndex,
      life: 1.4,
    });

    state.player.cooldown = 0.18;
    state.player.interactTimer = 0.22;
    state.pressure = Math.min(state.maxPressure, state.pressure + 1.4);
  }

  function spawnParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * 170;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2 + Math.random() * 3,
        color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
      });
    }
  }

  // ============================================================================
  // 6. UPDATE LOGIC
  // ============================================================================
  function update(dt) {
    state.time += dt;
    if (state.currentState !== GAME_STATES.PLAYING) return;

    state.levelTimer += dt;
    state.player.cooldown = Math.max(0, state.player.cooldown - dt);
    state.player.interactTimer = Math.max(0, state.player.interactTimer - dt);
    state.steamSurgeTimer = Math.max(0, state.steamSurgeTimer - dt);
    state.safetyInterruptTimer = Math.max(0, state.safetyInterruptTimer - dt);
    state.steamReleaseCooldown = Math.max(0, state.steamReleaseCooldown - dt);
    state.valveSpin.VALVE_L = Math.max(0, state.valveSpin.VALVE_L - dt * 10);
    state.valveSpin.VALVE_R = Math.max(0, state.valveSpin.VALVE_R - dt * 10);
    state.valveSpin.VALVE_C = Math.max(0, state.valveSpin.VALVE_C - dt * 10);
    state.screenShake = Math.max(0, state.screenShake - dt * 18);

    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 1;
      }
    }

    // Player movement (WASD / Arrow Keys)
    let moveX = 0;
    let moveY = 0;
    if (state.keys["KeyW"] || state.keys["ArrowUp"]) moveY -= 1;
    if (state.keys["KeyS"] || state.keys["ArrowDown"]) moveY += 1;
    if (state.keys["KeyA"] || state.keys["ArrowLeft"]) moveX -= 1;
    if (state.keys["KeyD"] || state.keys["ArrowRight"]) moveX += 1;

    // Alternating room friction cycle
    state.frictionTimer += dt;
    if (state.frictionTimer >= state.frictionCycleDuration) {
      state.frictionTimer = 0;
      state.frictionMode = state.frictionMode === "HIGH" ? "ZERO" : "HIGH";
    }

    if (moveX !== 0 || moveY !== 0) {
      const len = Math.hypot(moveX, moveY);
      const targetVx = (moveX / len) * state.player.speed;
      const targetVy = (moveY / len) * state.player.speed;

      if (state.frictionMode === "HIGH") {
        state.player.vx = targetVx;
        state.player.vy = targetVy;
      } else {
        // Zero-friction: responsive counter-steering & momentum
        state.player.vx += (targetVx - state.player.vx) * Math.min(1, dt * 5.0);
        state.player.vy += (targetVy - state.player.vy) * Math.min(1, dt * 5.0);
      }
      state.player.isMoving = true;
      state.player.walkPhase += dt * 12;
      if (moveX !== 0) state.player.facing = moveX > 0 ? 1 : -1;
      state.tutorial.moved = true;
      if (state.tutorial.step === 0) state.tutorial.step = 1;
    } else {
      if (state.frictionMode === "HIGH") {
        state.player.vx = 0;
        state.player.vy = 0;
      } else {
        // Zero-friction: glide with low damping
        const damping = Math.pow(0.985, dt * 60);
        state.player.vx *= damping;
        state.player.vy *= damping;
      }
      state.player.isMoving = Math.hypot(state.player.vx, state.player.vy) > 15;
    }

    state.player.x += state.player.vx * dt;
    state.player.y += state.player.vy * dt;

    // Clamp player inside chamber
    const pPad = state.player.radius + 6;
    state.player.x = Math.max(CHAMBER.x + pPad, Math.min(CHAMBER.x + CHAMBER.width - pPad, state.player.x));
    state.player.y = Math.max(CHAMBER.y + pPad, Math.min(CHAMBER.y + CHAMBER.height - pPad, state.player.y));

    // Resolve solid collisions with autoclave, nodes, platforms, and rocks
    resolvePlayerCollisions();

    // Dynamic pressure drift based on valve configuration + specimen load
    const valveDelta =
      VALVE_STATES[state.valves.VALVE_L].pressureRate +
      VALVE_STATES[state.valves.VALVE_R].pressureRate +
      (state.level >= 2 ? VALVE_STATES[state.valves.VALVE_C].pressureRate * 0.6 : 0);
    state.pressure = Math.max(0, state.pressure + (valveDelta + state.specimens.length * 0.14) * dt);
    state.temperature = 34 + state.pressure * 0.85;

    // Update independent node pressures & sterilization progress
    for (const node of state.nodes) {
      const vRate = VALVE_STATES[state.valves[node.valveId]].pressureRate;
      node.pressure = Math.max(0, Math.min(state.maxPressure, node.pressure + (vRate + state.specimens.length * 0.06) * dt));
      if (node.pressure >= state.minSafePressure && node.pressure <= state.maxSafePressure && !node.sterilized) {
        node.progress = Math.min(100, node.progress + 10 * dt);
        if (node.progress >= 100) {
          node.sterilized = true;
          state.score += 100;
        }
      }
    }

    // Update moving receding moon-tide eddies in Level 2+
    if (state.eddiesEnabled) {
      for (const e of state.eddies) {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.x - e.maxR < CHAMBER.x || e.x + e.maxR > CHAMBER.x + CHAMBER.width) e.vx *= -1;
        if (e.y - e.maxR < CHAMBER.y || e.y + e.maxR > CHAMBER.y + CHAMBER.height) e.vy *= -1;

        e.timer += dt;
        if (e.phase === "WARNING") {
          e.r = 14 + Math.sin(state.time * 10) * 3;
          if (e.timer >= 2.5) {
            e.phase = "BLOCKING";
            e.timer = 0;
          }
        } else if (e.phase === "BLOCKING") {
          e.r = Math.min(e.maxR, e.r + 48 * dt);
          if (e.timer >= 4.5) {
            e.phase = "RECEDING";
            e.timer = 0;
          }
        } else if (e.phase === "RECEDING") {
          e.r = Math.max(8, e.r - 32 * dt);
          if (e.timer >= 2.0) {
            e.phase = "WARNING";
            e.timer = 0;
          }
        }
      }
    }

    // Sealed tray sterilization progress (only advances within safe pressure band)
    const inSafeBand = state.pressure >= state.minSafePressure && state.pressure <= state.maxSafePressure;
    if (inSafeBand) {
      state.unsafeTimer = Math.max(0, state.unsafeTimer - dt * 1.5);
      state.stableScoreTimer += dt;
      if (state.stableScoreTimer >= 1.0) {
        state.stableScoreTimer -= 1.0;
        state.score += 15;
        if (state.score > state.highScore) {
          state.highScore = state.score;
          localStorage.setItem("halcyon_autoclave_high_score", String(state.highScore));
        }
      }
      const rate = state.steamSurgeTimer > 0 ? 20 : 12;
      for (const tray of state.trays) {
        if (!tray.sterilized) {
          tray.progress = Math.min(100, tray.progress + rate * dt);
          if (tray.progress >= 100) {
            tray.sterilized = true;
            state.score += 150;
            spawnParticles(AUTOCLAVE_CX, AUTOCLAVE_CY + 20, "#34d399", 14);
          }
        }
      }
    } else {
      state.unsafeTimer += dt;

      // Steam release animation when overpressurized
      if (state.pressure > state.maxSafePressure && state.steamReleaseCooldown <= 0) {
        state.steamReleaseCooldown = 0.14;
        spawnParticles(AUTOCLAVE_CX - 35, AUTOCLAVE_CY - 34, "#e2e8f0", 5);
        spawnParticles(AUTOCLAVE_CX + 35, AUTOCLAVE_CY - 34, "#e2e8f0", 5);
      }

      // Interrupt sterilization if unsafe for too long
      if (state.unsafeTimer >= state.maxUnsafeTime) {
        state.unsafeTimer = 0;
        state.safetyInterruptTimer = 2.2;
        state.screenShake = 6;
        for (const tray of state.trays) {
          if (!tray.sterilized) tray.progress = 0;
        }
        // Automatic safety feedback: nudge pressure toward targetPressure
        state.pressure += (state.targetPressure - state.pressure) * 0.45;
        for (const node of state.nodes) {
          node.pressure += (state.targetPressure - node.pressure) * 0.45;
        }
        spawnParticles(AUTOCLAVE_CX, AUTOCLAVE_CY, "#ef4444", 18);
      }
    }

    // Update pulses
    for (let i = state.pulses.length - 1; i >= 0; i--) {
      const p = state.pulses[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      const outOfBounds =
        p.x < CHAMBER.x ||
        p.x > CHAMBER.x + CHAMBER.width ||
        p.y < CHAMBER.y ||
        p.y > CHAMBER.y + CHAMBER.height;

      if (p.life <= 0 || outOfBounds) {
        state.pulses.splice(i, 1);
      }
    }

    // Update specimens & collisions
    for (let i = state.specimens.length - 1; i >= 0; i--) {
      const s = state.specimens[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.pulsePhase += dt * 4;

      if (s.x - s.radius < CHAMBER.x) {
        s.x = CHAMBER.x + s.radius;
        s.vx *= -1;
      } else if (s.x + s.radius > CHAMBER.x + CHAMBER.width) {
        s.x = CHAMBER.x + CHAMBER.width - s.radius;
        s.vx *= -1;
      }

      if (s.y - s.radius < CHAMBER.y) {
        s.y = CHAMBER.y + s.radius;
        s.vy *= -1;
      } else if (s.y + s.radius > CHAMBER.y + CHAMBER.height) {
        s.y = CHAMBER.y + CHAMBER.height - s.radius;
        s.vy *= -1;
      }

      // Specimen vs Player
      const distPlayer = Math.hypot(s.x - state.player.x, s.y - state.player.y);
      if (distPlayer < s.radius + state.player.radius) {
        state.pressure = Math.min(state.maxPressure, state.pressure + 12 * dt * 5);
        state.screenShake = 5;
      }

      // Specimen vs Pulses
      for (let j = state.pulses.length - 1; j >= 0; j--) {
        const p = state.pulses[j];
        const dist = Math.hypot(s.x - p.x, s.y - p.y);
        if (dist < s.radius + p.radius) {
          state.pulses.splice(j, 1);

          if (p.modeIndex === s.modeIndex) {
            s.hp -= 1;
            spawnParticles(s.x, s.y, MODES[s.modeIndex].color, 10);
            if (s.hp <= 0) {
              state.specimens.splice(i, 1);
              state.score += 100 * state.combo;
              state.combo = Math.min(8, state.combo + 1);
              state.comboTimer = 2.6;
              state.pressure = Math.max(10, state.pressure - 3.5);
              if (state.score > state.highScore) {
                state.highScore = state.score;
                localStorage.setItem("halcyon_autoclave_high_score", String(state.highScore));
              }
            }
          } else {
            // Wrong sterilization mode increases pressure
            state.pressure = Math.min(state.maxPressure, state.pressure + 5);
            state.combo = 1;
            state.screenShake = 4;
            spawnParticles(s.x, s.y, "#ef4444", 6);
          }
          break;
        }
      }
    }

    // Update particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
      }
    }

    // Check win/loss conditions
    const allTraysSterilized = state.trays.every((t) => t.sterilized);
    const allNodesSterilized = state.nodes.every((n) => n.sterilized);
    const transfersComplete = state.steamTransfers >= state.requiredTransfers;
    if (state.pressure >= state.maxPressure) {
      state.pressure = state.maxPressure;
      state.currentState = GAME_STATES.GAME_OVER;
    } else if (
      allTraysSterilized &&
      (state.level === 1 || (state.specimens.length === 0 && transfersComplete && allNodesSterilized))
    ) {
      state.currentState = GAME_STATES.LEVEL_CLEAR;
    }
  }

  function resolvePlayerCollisions() {
    const p = state.player;

    // Circle vs Solid Rectangles (Autoclave Chamber, Stone Platforms, & Level 2+ Room Walls)
    const activeRects = state.level >= 2 ? [...SOLID_RECTS, ...LEVEL2_WALLS] : SOLID_RECTS;
    for (const rect of activeRects) {
      const closestX = Math.max(rect.x, Math.min(p.x, rect.x + rect.w));
      const closestY = Math.max(rect.y, Math.min(p.y, rect.y + rect.h));
      const dx = p.x - closestX;
      const dy = p.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < p.radius * p.radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = p.radius - dist;
        p.x += (dx / dist) * overlap;
        p.y += (dy / dist) * overlap;
      }
    }

    // Circle vs Solid Circles (Processing Nodes, Coastal Rocks, & Blocking Moon-Tide Eddies)
    const activeEddies = state.eddiesEnabled ? state.eddies.filter((e) => e.phase === "BLOCKING") : [];
    for (const c of [...SOLID_CIRCLES, ...activeEddies]) {
      const dx = p.x - c.x;
      const dy = p.y - c.y;
      const minDist = p.radius + c.r;
      const dist = Math.hypot(dx, dy) || 0.001;

      if (dist < minDist) {
        const overlap = minDist - dist;
        p.x += (dx / dist) * overlap;
        p.y += (dy / dist) * overlap;
      }
    }
  }

  function getNearbyControl() {
    const list = state.level >= 2 ? [...INTERACTABLES, AUX_VALVE] : INTERACTABLES;
    for (const ctrl of list) {
      if (Math.hypot(state.player.x - ctrl.x, state.player.y - ctrl.y) <= ctrl.r) {
        return ctrl;
      }
    }
    return null;
  }

  function cycleValveState(valveId) {
    state.valves[valveId] = (state.valves[valveId] + 1) % VALVE_STATES.length;
    state.valveSpin[valveId] = 8;
    state.lastActiveValve = valveId;
    state.tutorial.valved = true;
    if (state.tutorial.step === 1) state.tutorial.step = 2;

    const list = state.level >= 2 ? [...INTERACTABLES, AUX_VALVE] : INTERACTABLES;
    const ctrl = list.find((c) => c.id === valveId);
    const vState = VALVE_STATES[state.valves[valveId]];
    if (ctrl) {
      spawnParticles(ctrl.x, ctrl.y, vState.color, 10);
    }

    // Check valve sequence progression
    if (valveId === state.valveSequence[state.sequenceStep]) {
      state.sequenceStep += 1;
      if (state.sequenceStep >= state.valveSequence.length) {
        state.sequenceStep = 0;
        state.steamSurgeTimer = 1.6;
        state.steamTransfers += 1;
        state.tutorial.sequenced = true;
        if (state.tutorial.step === 2) state.tutorial.step = 3;
        state.pressure = Math.max(10, state.pressure - 18);
        state.score += 250;
        if (state.level === 1) {
          state.valveSequence = Math.random() < 0.5 ? ["VALVE_L", "VALVE_R"] : ["VALVE_R", "VALVE_L"];
        } else {
          state.valveSequence = Math.random() < 0.5
            ? ["VALVE_L", "VALVE_R", "VALVE_C"]
            : ["VALVE_C", "VALVE_R", "VALVE_L"];
        }
        spawnParticles(AUTOCLAVE_CX, AUTOCLAVE_CY, "#bae6fd", 20);
      }
    } else {
      state.sequenceStep = 0;
      if (ctrl) spawnParticles(ctrl.x, ctrl.y, "#ef4444", 6);
    }

    state.player.interactTimer = 0.25;
  }

  function tryClickValve(mx, my) {
    const list = state.level >= 2 ? [...INTERACTABLES, AUX_VALVE] : INTERACTABLES;
    for (const ctrl of list) {
      const hitR = ctrl.id === "TRAYS" ? 36 : 28;
      if (Math.hypot(mx - ctrl.x, my - ctrl.y) <= hitR) {
        if (ctrl.id === "TRAYS") {
          state.pressure = Math.max(10, state.pressure - 8);
          state.score += 50;
          state.player.interactTimer = 0.25;
          spawnParticles(ctrl.x, ctrl.y, "#34d399", 14);
        } else {
          cycleValveState(ctrl.id);
        }
        return true;
      }
    }
    return false;
  }

  function interactWithNearbyControl() {
    const ctrl = getNearbyControl();
    if (!ctrl || state.player.cooldown > 0) return;

    state.player.cooldown = 0.35;
    state.player.interactTimer = 0.25;

    if (ctrl.id === "VALVE_L" || ctrl.id === "VALVE_R") {
      cycleValveState(ctrl.id);
    } else if (ctrl.id === "TRAYS") {
      state.pressure = Math.max(10, state.pressure - 8);
      state.score += 50;
      spawnParticles(ctrl.x, ctrl.y, "#34d399", 14);
    }
  }

  // ============================================================================
  // 7. RENDERING SYSTEM
  // ============================================================================
  function render() {
    ctx.save();
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    if (state.screenShake > 0) {
      const sx = (Math.random() - 0.5) * state.screenShake;
      const sy = (Math.random() - 0.5) * state.screenShake;
      ctx.translate(sx, sy);
    }

    drawBackground();
    drawChamber();
    drawEntities();
    drawHUD();
    drawReticle();

    if (state.currentState !== GAME_STATES.PLAYING) {
      drawStateOverlay();
    }

    ctx.restore();
  }

  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    grad.addColorStop(0, "#0b1824");
    grad.addColorStop(0.55, "#0d1f2d");
    grad.addColorStop(1, "#071018");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Distant cove cliff silhouette
    ctx.fillStyle = "#10202e";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(LOGICAL_WIDTH, 0);
    ctx.lineTo(LOGICAL_WIDTH, 92);
    ctx.lineTo(0, 92);
    ctx.closePath();
    ctx.fill();
  }

  function drawChamber() {
    // Shallow tidepool water base
    const waterGrad = ctx.createRadialGradient(
      LOGICAL_WIDTH / 2,
      CHAMBER.y + CHAMBER.height * 0.48,
      40,
      LOGICAL_WIDTH / 2,
      CHAMBER.y + CHAMBER.height * 0.5,
      CHAMBER.width * 0.65
    );
    waterGrad.addColorStop(0, "#124254");
    waterGrad.addColorStop(0.65, "#0c2d3d");
    waterGrad.addColorStop(1, "#081e2b");
    ctx.fillStyle = waterGrad;
    ctx.fillRect(CHAMBER.x, CHAMBER.y, CHAMBER.width, CHAMBER.height);

    // Animated shallow water caustics
    ctx.save();
    ctx.beginPath();
    ctx.rect(CHAMBER.x, CHAMBER.y, CHAMBER.width, CHAMBER.height);
    ctx.clip();

    ctx.strokeStyle = "rgba(103, 232, 249, 0.065)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const cx = CHAMBER.x + ((i * 170 + state.time * 12) % (CHAMBER.width + 120)) - 60;
      const cy = CHAMBER.y + 90 + Math.sin(state.time * 0.7 + i) * 35 + (i % 2) * 180;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 75 + (i % 3) * 20, 28 + (i % 2) * 12, 0.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Swaying seaweed
    for (const sw of SEAWEED) {
      for (let b = 0; b < sw.blades; b++) {
        const offsetX = (b - (sw.blades - 1) / 2) * 7;
        const sway = Math.sin(state.time * 1.9 + sw.x * 0.05 + b) * 9;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 3.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(sw.x + offsetX, sw.y);
        ctx.quadraticCurveTo(
          sw.x + offsetX + sway * 0.6,
          sw.y - sw.h * 0.5,
          sw.x + offsetX + sway,
          sw.y - sw.h
        );
        ctx.stroke();
      }
    }

    // Coastal rocks & shoreline outcrops
    for (const r of COASTAL_ROCKS) {
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.rot);
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, r.rx, r.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // Small waterfalls pouring into the tidepool
    for (const wf of WATERFALLS) {
      const wfGrad = ctx.createLinearGradient(wf.x, wf.y, wf.x, wf.y + wf.height);
      wfGrad.addColorStop(0, "rgba(186, 230, 253, 0.65)");
      wfGrad.addColorStop(1, "rgba(56, 189, 248, 0.12)");
      ctx.fillStyle = wfGrad;
      ctx.fillRect(wf.x, wf.y, wf.width, wf.height);

      // Animated foam streaks
      ctx.strokeStyle = "rgba(224, 242, 254, 0.55)";
      ctx.lineWidth = 1.5;
      for (let s = 0; s < 3; s++) {
        const sx = wf.x + 4 + s * (wf.width / 3);
        const sy = wf.y + ((state.time * 55 + s * 14) % (wf.height - 10));
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy + 10);
        ctx.stroke();
      }

      // Splash ripple at base
      const rippleR = 10 + ((state.time * 18) % 14);
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.45 - ((rippleR - 10) / 14) * 0.4})`;
      ctx.beginPath();
      ctx.ellipse(wf.x + wf.width / 2, wf.y + wf.height, rippleR, rippleR * 0.35, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Industrial Autoclave Equipment (manifold pipes & submerged vents)
    drawAutoclaveEquipment();

    // Submerged Stone Platforms & Level 2+ Connected Room Walls
    const activeRects = state.level >= 2 ? [...SOLID_RECTS, ...LEVEL2_WALLS] : SOLID_RECTS;
    for (let i = 1; i < activeRects.length; i++) {
      const plat = activeRects[i];
      ctx.fillStyle = "#1e2e3b";
      ctx.strokeStyle = "#334d5e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(plat.x, plat.y, plat.w, plat.h, 6);
      ctx.fill();
      ctx.stroke();
    }

    // Level 2+ Auxiliary Autoclave Unit & 3rd Steam Valve
    if (state.level >= 2) {
      drawValveControl(AUX_VALVE.x, AUX_VALVE.y, state.valves.VALVE_C, state.valveSpin.VALVE_C);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "700 9px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("AUX VALVE C", AUX_VALVE.x, AUX_VALVE.y + 22);
    }

    // Moving Receding Moon-Tide Eddies (Level 2+)
    if (state.eddiesEnabled) {
      for (const e of state.eddies) {
        ctx.save();
        ctx.translate(e.x, e.y);

        if (e.phase === "WARNING") {
          // Visual warning indicator before route becomes blocked
          ctx.setLineDash([5, 5]);
          ctx.strokeStyle = Math.sin(state.time * 14) > 0 ? "#f59e0b" : "rgba(245, 158, 11, 0.35)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, e.maxR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = "#f59e0b";
          ctx.font = "800 9px Segoe UI, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("SURGE!", 0, -e.maxR - 6);
        } else {
          ctx.rotate(state.time * (e.phase === "BLOCKING" ? 4.0 : 1.5));
          ctx.fillStyle = e.phase === "BLOCKING" ? "rgba(14, 116, 144, 0.45)" : "rgba(14, 116, 144, 0.18)";
          ctx.beginPath();
          ctx.arc(0, 0, e.r, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = e.phase === "BLOCKING" ? "#38bdf8" : "rgba(103, 232, 249, 0.4)";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, e.r, 0, Math.PI * 1.4);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, e.r * 0.6, Math.PI, Math.PI * 2.3);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Rising bioluminescent tidepool bubbles
    ctx.fillStyle = "rgba(186, 230, 253, 0.25)";
    for (let b = 0; b < 8; b++) {
      const bx = CHAMBER.x + 80 + ((b * 107) % (CHAMBER.width - 160));
      const by = CHAMBER.y + CHAMBER.height - ((state.time * (18 + b * 3) + b * 60) % (CHAMBER.height - 20));
      ctx.beginPath();
      ctx.arc(bx, by, 2 + (b % 3), 0, Math.PI * 2);
      ctx.fill();
    }

    // Atmospheric volumetric light shafts
    const shaftGrad = ctx.createLinearGradient(CHAMBER.x + 120, CHAMBER.y, CHAMBER.x + 340, CHAMBER.y + CHAMBER.height);
    shaftGrad.addColorStop(0, "rgba(186, 230, 253, 0.11)");
    shaftGrad.addColorStop(1, "rgba(186, 230, 253, 0)");
    ctx.fillStyle = shaftGrad;
    ctx.beginPath();
    ctx.moveTo(CHAMBER.x + 90, CHAMBER.y);
    ctx.lineTo(CHAMBER.x + 210, CHAMBER.y);
    ctx.lineTo(CHAMBER.x + 420, CHAMBER.y + CHAMBER.height);
    ctx.lineTo(CHAMBER.x + 230, CHAMBER.y + CHAMBER.height);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // Chamber border (glows red as pressure rises)
    const danger = Math.max(0, (state.pressure - 65) / 35);
    ctx.strokeStyle = danger > 0.2 ? `rgba(239, 68, 68, ${0.45 + danger * 0.55})` : "#2e4b5e";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(CHAMBER.x, CHAMBER.y, CHAMBER.width, CHAMBER.height);
  }

  function drawAutoclaveEquipment() {
    const cx = CHAMBER.x + CHAMBER.width / 2;
    const cy = CHAMBER.y + 68;
    const nodeAX = cx - 190;
    const nodeBX = cx + 190;
    const nodeY = cy + 8;

    ctx.save();

    // 1. Steam Pipes connecting Node A -> Central Chamber -> Node B
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 12;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(nodeAX, nodeY);
    ctx.lineTo(nodeBX, nodeY);
    ctx.stroke();

    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(nodeAX, nodeY - 2);
    ctx.lineTo(nodeBX, nodeY - 2);
    ctx.stroke();

    // Animated steam flow pulses along pipes (intensifies during steam surge)
    const surgeActive = state.steamSurgeTimer > 0;
    const flowSpeed = surgeActive ? 140 : 48;
    const flowOffset = (state.time * flowSpeed) % 36;
    ctx.fillStyle = surgeActive ? "rgba(224, 242, 254, 0.9)" : "rgba(186, 230, 253, 0.55)";
    for (let x = nodeAX + flowOffset; x < nodeBX; x += 36) {
      ctx.beginPath();
      ctx.arc(x, nodeY, surgeActive ? 4 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Valve Controls (left & right pipe junctions)
    drawValveControl(cx - 115, nodeY - 14, state.valves.VALVE_L, state.valveSpin.VALVE_L);
    drawValveControl(cx + 115, nodeY - 14, state.valves.VALVE_R, state.valveSpin.VALVE_R);

    // 3. Central Pressure Chamber
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(cx - 64, cy - 34, 128, 74, 12);
    ctx.fill();
    ctx.stroke();

    // Chamber viewport window
    const chamberGlow = state.pressure > 75 ? "rgba(239, 68, 68, 0.35)" : "rgba(56, 189, 248, 0.28)";
    ctx.fillStyle = chamberGlow;
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cx - 42, cy - 22, 84, 30, 6);
    ctx.fill();
    ctx.stroke();

    // Sealed Trays inside/below chamber with live sterilization progress
    for (let t = 0; t < state.trays.length; t++) {
      const tray = state.trays[t];
      const ty = cy + 14 + t * 11;
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(cx - 44, ty, 88, 7);

      const fillW = (tray.progress / 100) * 88;
      ctx.fillStyle = tray.sterilized ? "#34d399" : "#38bdf8";
      ctx.fillRect(cx - 44, ty, fillW, 7);

      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(cx - 46, ty + 1, 4, 5);
      ctx.fillRect(cx + 42, ty + 1, 4, 5);
    }

    // 4. Pressure Gauge (mounted on top of Central Chamber)
    drawPressureGauge(cx, cy - 38, state.pressure / state.maxPressure);

    // Warning Lights on Central Chamber corners
    const nearUnsafe = state.pressure > state.maxSafePressure - 10 || state.pressure < state.minSafePressure + 5;
    const isUnsafe = state.pressure > state.maxSafePressure || state.pressure < state.minSafePressure;
    if (nearUnsafe) {
      const blink = Math.sin(state.time * (isUnsafe ? 16 : 7)) > 0;
      if (blink) {
        ctx.fillStyle = isUnsafe ? "#ef4444" : "#f59e0b";
        ctx.beginPath();
        ctx.arc(cx - 54, cy - 26, 4.5, 0, Math.PI * 2);
        ctx.arc(cx + 54, cy - 26, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Interconnected Processing Nodes (independent pressure & sterilization progress)
    for (const node of state.nodes) {
      drawProcessingNode(node.x, node.y, node.name, `${Math.round(node.pressure)}%`, node.color, node.progress / 100);
    }

    // 6. Component Labels
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "700 10px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PRESSURE CHAMBER", cx, cy + 50);
    ctx.fillText("SEALED TRAYS", cx, cy + 31);
    ctx.fillText("STEAM PIPES", cx - 115, nodeY + 22);
    ctx.fillText("VALVES", cx + 115, nodeY + 22);

    const seqText = state.valveSequence.map((v) => (v === "VALVE_L" ? "L" : "R")).join(" → ");
    ctx.fillStyle = state.steamSurgeTimer > 0 ? "#34d399" : "#38bdf8";
    ctx.fillText(
      `SEQ: ${seqText} (${state.sequenceStep}/${state.valveSequence.length})  |  TRANSFERS: ${state.steamTransfers}/${state.requiredTransfers}`,
      cx,
      cy - 58
    );

    ctx.restore();
  }

  function drawValveControl(x, y, valveStateIndex, spinBoost = 0) {
    const vState = VALVE_STATES[valveStateIndex];
    const spinSpeed = (valveStateIndex === 0 ? 0 : valveStateIndex === 1 ? 1.5 : 3.5) + spinBoost;
    const angle = state.time * spinSpeed + valveStateIndex * 0.8;

    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#475569";
    ctx.fillRect(-2, 0, 4, 14);

    // Handwheel
    ctx.save();
    ctx.rotate(angle);
    ctx.strokeStyle = vState.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.moveTo(-9, 0);
    ctx.lineTo(9, 0);
    ctx.moveTo(0, -9);
    ctx.lineTo(0, 9);
    ctx.stroke();
    ctx.restore();

    // Clear state badge above valve
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(-24, -24, 48, 12);
    ctx.strokeStyle = vState.color;
    ctx.lineWidth = 1;
    ctx.strokeRect(-24, -24, 48, 12);

    ctx.fillStyle = vState.color;
    ctx.font = "700 8px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(vState.label, 0, -18);

    ctx.restore();
  }

  function drawPressureGauge(x, y, ratio) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const needleAngle = -Math.PI * 0.8 + ratio * Math.PI * 1.6;
    ctx.strokeStyle = ratio > 0.75 ? "#ef4444" : "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(needleAngle) * 10, Math.sin(needleAngle) * 10);
    ctx.stroke();
    ctx.restore();
  }

  function drawProcessingNode(x, y, name, ioLabel, color, progressRatio = 0) {
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = "#162230";
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sterilization progress arc around node
    if (progressRatio > 0) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 22, -Math.PI / 2, -Math.PI / 2 + progressRatio * Math.PI * 2);
      ctx.stroke();
    }

    // Input/Output Indicator LED
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, -8, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 9px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(ioLabel, 0, 6);
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(name, 0, 34);
    ctx.restore();
  }

  function drawEntities() {
    // Specimens
    for (const s of state.specimens) {
      const mode = MODES[s.modeIndex];
      const pulse = Math.sin(s.pulsePhase) * 2;

      ctx.save();
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius + pulse, 0, Math.PI * 2);
      ctx.fillStyle = mode.glow;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius - 2, 0, Math.PI * 2);
      ctx.fillStyle = "#0b121a";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = mode.color;
      ctx.stroke();

      ctx.fillStyle = mode.color;
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(mode.key, s.x, s.y + 0.5);
      ctx.restore();
    }

    // Pulses
    for (const p of state.pulses) {
      const mode = MODES[p.modeIndex];
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = mode.color;
      ctx.fill();
    }

    // Particles
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Playable Autoclave Operator Character
    drawPlayerCharacter();

    // Nearby Machine Control Interaction Prompt
    if (state.currentState === GAME_STATES.PLAYING) {
      const nearby = getNearbyControl();
      if (nearby) {
        ctx.save();
        ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(nearby.x - 78, nearby.y - 42, 156, 22, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#e2e8f0";
        ctx.font = "700 10px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`[F] ${nearby.label}`, nearby.x, nearby.y - 31);
        ctx.restore();
      }
    }
  }

  function drawPlayerCharacter() {
    const p = state.player;
    const activeMode = MODES[state.activeModeIndex];
    const aimAngle = Math.atan2(state.mouse.y - p.y, state.mouse.x - p.x);

    // Idle breathing vs walking bob
    const idleBob = Math.sin(state.time * 3.2) * 1.5;
    const walkBob = p.isMoving ? Math.abs(Math.sin(p.walkPhase)) * -3.5 : 0;
    const stride = p.isMoving ? Math.sin(p.walkPhase) * 6 : 0;
    const interactRecoil = p.interactTimer > 0 ? Math.sin((p.interactTimer / 0.22) * Math.PI) * 4 : 0;

    ctx.save();
    ctx.translate(p.x, p.y + idleBob + walkBob);

    // Shallow water ripple at feet when walking
    if (p.isMoving) {
      const ripple = 12 + ((state.time * 24) % 10);
      ctx.strokeStyle = "rgba(186, 230, 253, 0.32)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 14, ripple, ripple * 0.35, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Boots / Legs (walking stride)
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-7 + stride * 0.6, 8, 5, 8);
    ctx.fillRect(2 - stride * 0.6, 8, 5, 8);

    // Backpack autoclave pressure tank
    ctx.fillStyle = "#475569";
    ctx.fillRect(-13 * p.facing - (p.facing === 1 ? 0 : 6), -8, 6, 16);
    ctx.fillStyle = activeMode.color;
    ctx.fillRect(-12 * p.facing - (p.facing === 1 ? 0 : 4), -4, 4, 8);

    // Torso / Wetsuit
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-9, -8, 18, 18, 5);
    ctx.fill();
    ctx.stroke();

    // Helmet & Visor
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(0, -13, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = activeMode.color;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Visor glow
    ctx.fillStyle = activeMode.color;
    ctx.beginPath();
    ctx.ellipse(p.facing * 3, -13, 4.5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Aimed Autoclave Nozzle Arm (with interaction recoil & flash)
    ctx.save();
    ctx.rotate(aimAngle);
    ctx.translate(-interactRecoil, 0);

    ctx.fillStyle = "#64748b";
    ctx.fillRect(4, -3, 14, 6);
    ctx.fillStyle = activeMode.color;
    ctx.fillRect(16, -2.5, 5, 5);

    if (p.interactTimer > 0.1) {
      ctx.fillStyle = activeMode.glow;
      ctx.beginPath();
      ctx.arc(23, 0, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
  }

  function drawHUD() {
    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 13px Segoe UI, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    ctx.fillText(`CYCLE ${state.level}`, 36, 28);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 18px Segoe UI, sans-serif";
    ctx.fillText(`SCORE ${state.score}`, 36, 52);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 13px Segoe UI, sans-serif";
    ctx.fillText(`COMBO x${state.combo}`, 190, 52);

    // Pressure Bar with Safe Zone & Target Marker
    const barX = 330;
    const barY = 26;
    const barW = 280;
    const barH = 14;
    const ratio = Math.max(0, Math.min(1, state.pressure / state.maxPressure));
    const minSafeX = barX + (state.minSafePressure / state.maxPressure) * barW;
    const maxSafeX = barX + (state.maxSafePressure / state.maxPressure) * barW;
    const targetX = barX + (state.targetPressure / state.maxPressure) * barW;

    ctx.fillStyle = "#162230";
    ctx.fillRect(barX, barY, barW, barH);

    // Safe operating zone highlight
    ctx.fillStyle = "rgba(52, 211, 153, 0.14)";
    ctx.fillRect(minSafeX, barY, maxSafeX - minSafeX, barH);

    const inSafeZone = state.pressure >= state.minSafePressure && state.pressure <= state.maxSafePressure;
    ctx.fillStyle = state.pressure > state.maxSafePressure ? "#ef4444" : !inSafeZone ? "#f59e0b" : "#38bdf8";
    ctx.fillRect(barX, barY, barW * ratio, barH);

    // Target pressure marker
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(targetX - 1, barY - 2, 2, barH + 4);

    ctx.strokeStyle = "#2d4359";
    ctx.strokeRect(barX, barY, barW, barH);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "600 11px Segoe UI, sans-serif";
    ctx.fillText(
      `PRESSURE ${Math.round(state.pressure)}%  |  SAFE ${state.minSafePressure}%–${state.maxSafePressure}%  |  TARGET ${state.targetPressure}%`,
      barX,
      54
    );

    // Secondary Autoclave Telemetry Strip (Valve, Sequence, Trays, Nodes, Friction, Eddies, Objectives, Safety)
    const activeVLabel = state.lastActiveValve === "VALVE_L" ? "L" : state.lastActiveValve === "VALVE_R" ? "R" : "C";
    const activeVState = VALVE_STATES[state.valves[state.lastActiveValve]].label;
    const seqStr = state.valveSequence.map((v) => (v === "VALVE_L" ? "L" : v === "VALVE_R" ? "R" : "C")).join("→");
    const trayStr = state.trays.map((t) => `${Math.round(t.progress)}%`).join("/");
    const nodeStr = state.nodes.map((n) => `${n.id}:${Math.round(n.progress)}%`).join(" ");

    const traysDone = state.trays.filter((t) => t.sterilized).length;
    const nodesDone = state.nodes.filter((n) => n.sterilized).length;
    const objDone = traysDone + (state.level === 1 ? 0 : nodesDone + (state.steamTransfers >= state.requiredTransfers ? 1 : 0));
    const objTotal = state.trays.length + (state.level === 1 ? 0 : state.nodes.length + 1);

    const eddyWarning = state.eddiesEnabled && state.eddies.some((e) => e.phase === "WARNING");
    const eddyStatus = !state.eddiesEnabled ? "OFF" : eddyWarning ? "SURGE!" : "ACTIVE";

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 10.5px Segoe UI, sans-serif";
    ctx.fillText(
      `VALVE ${activeVLabel}:${activeVState} | SEQ:${seqStr}(${state.sequenceStep}/${state.valveSequence.length}) | TRAYS:${trayStr} | NODES:[${nodeStr}] | OBJ:${objDone}/${objTotal}`,
      36,
      70
    );

    ctx.textAlign = "right";
    const eddyColor = eddyWarning ? "#f59e0b" : "#64748b";
    ctx.fillStyle = eddyColor;
    ctx.font = "700 10.5px Segoe UI, sans-serif";
    ctx.fillText(`EDDY:${eddyStatus} | `, LOGICAL_WIDTH - 245, 70);

    const frictionColor = state.frictionMode === "HIGH" ? "#34d399" : "#38bdf8";
    const frictionText = state.frictionMode === "HIGH" ? "HIGH" : "ZERO";
    ctx.fillStyle = frictionColor;
    ctx.fillText(`FRIC:${frictionText} | `, LOGICAL_WIDTH - 115, 70);

    const safetyStatus =
      state.safetyInterruptTimer > 0 || state.pressure > state.maxSafePressure
        ? { text: "CRITICAL", color: "#ef4444" }
        : state.pressure < state.minSafePressure
        ? { text: "WARNING", color: "#f59e0b" }
        : { text: "NOMINAL", color: "#34d399" };
    ctx.fillStyle = safetyStatus.color;
    ctx.fillText(`SAFETY:${safetyStatus.text}`, LOGICAL_WIDTH - 36, 70);
    ctx.textAlign = "left";

    // Mode Selector
    let modeX = 646;
    for (let i = 0; i < MODES.length; i++) {
      const m = MODES[i];
      const selected = i === state.activeModeIndex;
      ctx.fillStyle = selected ? m.glow : "#111b26";
      ctx.fillRect(modeX, 22, 90, 34);
      ctx.strokeStyle = selected ? m.color : "#263849";
      ctx.lineWidth = selected ? 2 : 1;
      ctx.strokeRect(modeX, 22, 90, 34);

      ctx.fillStyle = selected ? "#ffffff" : "#94a3b8";
      ctx.font = "700 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`[${m.key}] ${m.id}`, modeX + 45, 39);
      modeX += 96;
    }

    // Bottom status bar
    ctx.textAlign = "left";
    ctx.fillStyle = "#64748b";
    ctx.font = "500 12px Segoe UI, sans-serif";
    ctx.fillText("WASD / Arrows: Move   |   Mouse: Aim & Fire   |   1/2/3 or Q/E: Switch Mode   |   P: Pause", 36, LOGICAL_HEIGHT - 16);
    ctx.textAlign = "right";
    ctx.fillText(`HIGH SCORE ${state.highScore}`, LOGICAL_WIDTH - 36, LOGICAL_HEIGHT - 16);

    // Pressure Warning / Safety Interrupt Banner
    if (state.currentState === GAME_STATES.PLAYING) {
      let bannerText = "";
      let bannerColor = "#f59e0b";

      if (state.safetyInterruptTimer > 0) {
        bannerText = "AUTO-SAFETY: STERILIZATION INTERRUPTED — PRESSURE RESET";
        bannerColor = "#ef4444";
      } else if (state.pressure > state.maxSafePressure) {
        const rem = Math.max(0, state.maxUnsafeTime - state.unsafeTimer).toFixed(1);
        bannerText = `OVERPRESSURE WARNING! VENT STEAM (${rem}s)`;
        bannerColor = "#ef4444";
      } else if (state.pressure < state.minSafePressure) {
        const rem = Math.max(0, state.maxUnsafeTime - state.unsafeTimer).toFixed(1);
        bannerText = `LOW PRESSURE WARNING! CLOSE VALVES (${rem}s)`;
        bannerColor = "#f59e0b";
      }

      if (bannerText) {
        ctx.save();
        ctx.textAlign = "center";
        ctx.fillStyle = bannerColor;
        ctx.font = "800 13px Segoe UI, sans-serif";
        ctx.fillText(bannerText, LOGICAL_WIDTH / 2, CHAMBER.y + CHAMBER.height - 14);
        ctx.restore();
      }

      if (state.level === 1 && state.tutorial.visible) {
        drawTutorialOverlay();
      }
    }
  }

  function drawTutorialOverlay() {
    const steps = [
      { title: "1. MOVEMENT", text: "Use WASD or Arrow Keys to move around the tidepool." },
      { title: "2. STEAM VALVES", text: "Press F near a valve or Click a valve to cycle CLOSED / PARTIAL / OPEN." },
      { title: "3. VALVE SEQUENCE", text: "Activate valves in the SEQ order above the chamber for a Steam Surge." },
      { title: "4. STERILIZATION", text: "Keep Pressure in 25%–85% (Target 55%) until Sealed Trays reach 100%." },
    ];
    const current = steps[Math.min(state.tutorial.step, steps.length - 1)];

    const boxX = CHAMBER.x + 14;
    const boxY = CHAMBER.y + CHAMBER.height - 86;
    const boxW = 410;
    const boxH = 56;

    ctx.save();
    ctx.fillStyle = "rgba(11, 18, 26, 0.88)";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#38bdf8";
    ctx.font = "800 11px Segoe UI, sans-serif";
    ctx.fillText(`TUTORIAL — ${current.title}   [H: Hide]`, boxX + 12, boxY + 18);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "500 11px Segoe UI, sans-serif";
    ctx.fillText(current.text, boxX + 12, boxY + 38);
    ctx.restore();
  }

  function drawReticle() {
    if (!state.mouse.inside || state.currentState !== GAME_STATES.PLAYING) return;
    const mode = MODES[state.activeModeIndex];
    const { x, y } = state.mouse;

    ctx.save();
    ctx.strokeStyle = mode.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.moveTo(x - 15, y);
    ctx.lineTo(x - 6, y);
    ctx.moveTo(x + 6, y);
    ctx.lineTo(x + 15, y);
    ctx.moveTo(x, y - 15);
    ctx.lineTo(x, y - 6);
    ctx.moveTo(x, y + 6);
    ctx.lineTo(x, y + 15);
    ctx.stroke();
    ctx.restore();
  }

  function drawStateOverlay() {
    ctx.fillStyle = "rgba(6, 10, 15, 0.78)";
    ctx.fillRect(CHAMBER.x, CHAMBER.y, CHAMBER.width, CHAMBER.height);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const cx = LOGICAL_WIDTH / 2;
    const cy = LOGICAL_HEIGHT / 2;

    if (state.currentState === GAME_STATES.MENU) {
      if (state.showInstructions) {
        ctx.fillStyle = "#38bdf8";
        ctx.font = "800 30px Segoe UI, sans-serif";
        ctx.fillText("TIDEPOOL AUTOCLAVE MANUAL", cx, cy - 115);

        ctx.fillStyle = "#cbd5e1";
        ctx.font = "500 14px Segoe UI, sans-serif";
        ctx.fillText("• Move: WASD or Arrow Keys (watch for ZERO-friction slippery cycles!)", cx, cy - 62);
        ctx.fillText("• Fire Sterilizer: Left Click or Spacebar  |  Switch Mode: 1, 2, 3 or Q / E", cx, cy - 32);
        ctx.fillText("• Steam Valves: Press F near a valve or Click it to cycle CLOSED / PARTIAL / OPEN", cx, cy - 2);
        ctx.fillText("• Sequence & Pressure: Match the SEQ order & keep Pressure in 25%–85%", cx, cy + 28);
        ctx.fillText("• Level 2+: Coordinate 3 Nodes & avoid blocking Moon-Tide Eddies (SURGE!)", cx, cy + 58);

        drawOverlayButton(cx, cy + 140, "BACK TO MENU", "#38bdf8", 220, 40);
      } else {
        ctx.fillStyle = "#38bdf8";
        ctx.font = "800 42px Segoe UI, sans-serif";
        ctx.fillText("HALCYON AUTOCLAVE", cx, cy - 82);

        ctx.fillStyle = "#94a3b8";
        ctx.font = "600 15px Segoe UI, sans-serif";
        ctx.fillText("A Sheltered Cove Tidepool Action-Puzzle Adventure", cx, cy - 42);

        drawOverlayButton(cx, cy + 30, "PLAY", "#34d399", 220, 40);
        drawOverlayButton(cx, cy + 80, "INSTRUCTIONS", "#38bdf8", 220, 40);
        drawOverlayButton(cx, cy + 130, "EXIT", "#64748b", 220, 40);
      }
    } else if (state.currentState === GAME_STATES.PAUSED) {
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "800 34px Segoe UI, sans-serif";
      ctx.fillText("CHAMBER PAUSED", cx, cy - 52);

      drawOverlayButton(cx, cy + 23, "RESUME", "#34d399", 220, 38);
      drawOverlayButton(cx, cy + 69, "RESTART LEVEL", "#38bdf8", 220, 38);
      drawOverlayButton(cx, cy + 115, "RESTART GAME", "#f59e0b", 220, 38);
    } else if (state.currentState === GAME_STATES.LEVEL_CLEAR) {
      ctx.fillStyle = "#34d399";
      ctx.font = "800 34px Segoe UI, sans-serif";
      ctx.fillText(`LEVEL ${state.level} VICTORY!`, cx, cy - 42);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "500 16px Segoe UI, sans-serif";
      ctx.fillText(`All Sealed Trays Sterilized  |  Score: ${state.score}`, cx, cy - 4);
      drawOverlayButton(cx, cy + 44, `PROCEED TO LEVEL ${state.level + 1}`, "#34d399");
    } else if (state.currentState === GAME_STATES.GAME_OVER) {
      ctx.fillStyle = "#ef4444";
      ctx.font = "800 34px Segoe UI, sans-serif";
      ctx.fillText("CONTAINMENT BREACH", cx, cy - 42);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 16px Segoe UI, sans-serif";
      ctx.fillText(`Machine Failed  |  Final Score: ${state.score}  |  High Score: ${state.highScore}`, cx, cy - 4);
      drawOverlayButton(cx, cy + 44, "RETRY LEVEL", "#ef4444");
    }
  }

  function isInsideRect(mx, my, x, y, w, h) {
    return mx >= x && mx <= x + w && my >= y && my <= y + h;
  }

  function isInsideButton(mx, my) {
    return isInsideRect(mx, my, LOGICAL_WIDTH / 2 - 120, LOGICAL_HEIGHT / 2 + 22, 240, 44);
  }

  function drawOverlayButton(cx, cy, label, color, w = 240, h = 44) {
    const bx = cx - w / 2;
    const by = cy - h / 2;

    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 14px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, cx, cy);
    ctx.restore();
  }

  // ============================================================================
  // 8. MAIN GAME LOOP
  // ============================================================================
  function gameLoop(timestamp) {
    if (!state.lastTime) state.lastTime = timestamp;
    const dt = Math.min((timestamp - state.lastTime) / 1000, 0.05);
    state.lastTime = timestamp;

    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  requestAnimationFrame(gameLoop);
})();
