import { generateProgramWithProgression, mround } from './engine.js';
import { RULES } from './data.js';
import { HYPERTROPHY_PROGRAMS } from './hypertrophy-data.js';

function showFatalError(message) {
  const toast = document.getElementById('toast');
  if (toast) {
    toast.textContent = `Error: ${message}`;
    toast.style.display = 'block';
  }
}

window.addEventListener('error', (e) => {
  console.error(e);
  showFatalError(e.message || 'Unknown error');
});

window.addEventListener('unhandledrejection', (e) => {
  console.error(e);
  showFatalError(e.reason?.message || 'Promise error');
});

document.addEventListener('dblclick', (e) => {
  e.preventDefault();
}, { passive: false });

const storageKey = 'strength-pwa-state-v1';

const defaultState = {
  programType: 'strength',
  variant: '3x',
  roundingKg: 2.5,
  oneRepMaxes: { squat: 100, bench: 100, deadlift: 140, ohp: 50 },
  blockPullMaxKg: null,
  auxiliaryMaxesKg: {},
  progressionHistory: {},
  currentWeek: 1,
  currentDay: '1',
  view: 'workout',
  theme: 'dark',
  auxiliaryExercises: {},
  unit: 'kg',
  barbellKg: 20,
  platesKg: [25, 20, 15, 10, 5, 2.5, 1.25],
};

const elements = {
  weekStrip: document.getElementById('weekStrip'),
  dayTabs: document.getElementById('dayTabs'),
  workoutList: document.getElementById('workoutList'),
  weekOverview: document.getElementById('weekOverview'),
  currentWeekLabel: document.getElementById('currentWeekLabel'),
  currentDayLabel: document.getElementById('currentDayLabel'),
  nextProgressionLabel: document.getElementById('nextProgressionLabel'),
  programLabel: document.getElementById('programLabel'),
  settingsBtn: document.getElementById('settingsBtn'),
  settingsPanel: document.getElementById('settingsPanel'),
  closeSettings: document.getElementById('closeSettings'),
  historyPanel: document.getElementById('historyPanel'),
  closeHistory: document.getElementById('closeHistory'),
  historyList: document.getElementById('historyList'),
  saveSettings: document.getElementById('saveSettings'),
  installGuide: document.getElementById('installGuide'),
  installPanel: document.getElementById('installPanel'),
  closeInstall: document.getElementById('closeInstall'),
  themeSelect: document.getElementById('themeSelect'),
  unitSelect: document.getElementById('unitSelect'),
  barbellInput: document.getElementById('barbellInput'),
  platesInput: document.getElementById('platesInput'),
  programTypeSelect: document.getElementById('programTypeSelect'),
  auxMaxWarning: document.getElementById('auxMaxWarning'),
  squatAux1Select: document.getElementById('squatAux1Select'),
  squatAux2Select: document.getElementById('squatAux2Select'),
  benchAux1Select: document.getElementById('benchAux1Select'),
  benchAux2Select: document.getElementById('benchAux2Select'),
  deadliftAuxSelect: document.getElementById('deadliftAuxSelect'),
  ohpAuxSelect: document.getElementById('ohpAuxSelect'),
  variantSelect: document.getElementById('variantSelect'),
  roundingInput: document.getElementById('roundingInput'),
  squatInput: document.getElementById('squatInput'),
  benchInput: document.getElementById('benchInput'),
  deadliftInput: document.getElementById('deadliftInput'),
  blockPullInput: document.getElementById('blockPullInput'),
  ohpInput: document.getElementById('ohpInput'),
  squatAux1MaxInput: document.getElementById('squatAux1MaxInput'),
  squatAux2MaxInput: document.getElementById('squatAux2MaxInput'),
  benchAux1MaxInput: document.getElementById('benchAux1MaxInput'),
  benchAux2MaxInput: document.getElementById('benchAux2MaxInput'),
  deadliftAuxMaxInput: document.getElementById('deadliftAuxMaxInput'),
  ohpAuxMaxInput: document.getElementById('ohpAuxMaxInput'),
  toast: document.getElementById('toast'),
};

let state = loadState();
let programData = null;

function loadState() {
  const saved = localStorage.getItem(storageKey);
  if (!saved) return { ...defaultState };
  try {
    return { ...defaultState, ...JSON.parse(saved) };
  } catch (err) {
    return { ...defaultState };
  }
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify(state));
}

function applyTheme() {
  if (state.theme === 'system') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
    document.body.classList.toggle('theme-light', !prefersDark);
    document.body.classList.toggle('theme-dark', prefersDark);
  } else {
    document.documentElement.setAttribute('data-theme', state.theme);
    document.body.classList.toggle('theme-light', state.theme === 'light');
    document.body.classList.toggle('theme-dark', state.theme !== 'light');
  }
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.setAttribute('content', state.theme === 'light' ? '#eef1f7' : '#0a0f16');
  }
}

function toKg(value, unit) {
  if (unit === 'lb') return value / 2.2046226218;
  return value;
}

function fromKg(value, unit) {
  if (unit === 'lb') return value * 2.2046226218;
  return value;
}

function formatNumber(value, decimals = 1) {
  const rounded = Math.round(value * 100) / 100;
  if (Math.abs(rounded - Math.round(rounded)) < 1e-6) {
    return String(Math.round(rounded));
  }
  return rounded.toFixed(decimals);
}

function estimate1RM(weightKg, reps) {
  return weightKg * (1 + reps / 30);
}

const AUX_OPTIONS = {
  'squat-aux-1': [
    'Front Squat',
    'Paused Squat',
    'High Bar Squat',
    'Beltless Squat',
    'Wider Stance Squat',
    'Narrower Stance Squat',
    'Box Squat',
    'Pin Squat',
    'Half Squat',
    'Good Morning',
    'Squat With Slow Eccentric',
    'Leg Press',
    'Bulgarian Split Squat',
    'Lunges',
  ],
  'squat-aux-2': [
    'Front Squat',
    'Paused Squat',
    'High Bar Squat',
    'Beltless Squat',
    'Wider Stance Squat',
    'Narrower Stance Squat',
    'Box Squat',
    'Pin Squat',
    'Half Squat',
    'Good Morning',
    'Squat With Slow Eccentric',
    'Leg Press',
    'Bulgarian Split Squat',
    'Lunges',
  ],
  'bench-aux-1': [
    'Incline Press',
    'DB Bench',
    'Close Grip Bench',
    'Long Pause Bench',
    'Spoto Press',
    'Wider Grip Bench',
    'Board Press',
    'Pin Press',
    'Slingshot Bench',
    'Bench With Feet Up',
    'Bench With Slow Eccentric',
  ],
  'bench-aux-2': [
    'Incline Press',
    'DB Bench',
    'Close Grip Bench',
    'Long Pause Bench',
    'Spoto Press',
    'Wider Grip Bench',
    'Board Press',
    'Pin Press',
    'Slingshot Bench',
    'Bench With Feet Up',
    'Bench With Slow Eccentric',
  ],
  'deadlift-aux': [
    'Romanian Deadlift',
    'Sumo Deadlift',
    'Conventional Deadlift',
    'Block Pull',
    'Rack Pull',
    'Deficit Deadlift',
    'Stiff Leg Deadlift',
    'Snatch Grip Deadlift',
    'Trap Bar Deadlift',
    'Paused Deadlift',
  ],
  'ohp-aux': [
    'DB OHP',
    'Push Press',
    'Behind The Neck OHP',
    'Seated OHP',
    'Incline Press',
  ],
};

const HYPERTROPHY_AUX_OPTIONS = {
  'squat-aux-1': [
    'Front Squat',
    'Paused Squat',
    'High Bar Squat',
    'Beltless Squat',
    'Wider Stance Squat',
    'Narrower Stance Squat',
    'Box Squat',
    'Pin Squat',
    'Half Squat',
    'Good Morning',
    'Squat With Slow Eccentric',
    'Leg Press',
    'Hack Squat',
    'Bulgarian Split Squat',
    'Lunges',
  ],
  'squat-aux-2': [
    'Front Squat',
    'Paused Squat',
    'High Bar Squat',
    'Beltless Squat',
    'Wider Stance Squat',
    'Narrower Stance Squat',
    'Box Squat',
    'Pin Squat',
    'Half Squat',
    'Good Morning',
    'Squat With Slow Eccentric',
    'Leg Press',
    'Hack Squat',
    'Bulgarian Split Squat',
    'Lunges',
  ],
  'bench-aux-1': [
    'Close Grip Bench',
    'Long Pause Bench',
    'Spoto Press',
    'Incline Press',
    'Wider Grip Bench',
    'Board Press',
    'Pin Press',
    'Slingshot Bench',
    'Bench With Feet Up',
    'Bench With Slow Eccentric',
    'DB Bench',
  ],
  'bench-aux-2': [
    'Close Grip Bench',
    'Long Pause Bench',
    'Spoto Press',
    'Incline Press',
    'Wider Grip Bench',
    'Board Press',
    'Pin Press',
    'Slingshot Bench',
    'Bench With Feet Up',
    'Bench With Slow Eccentric',
    'DB Bench',
  ],
  'deadlift-aux': [
    'Sumo Deadlift',
    'Conventional Deadlift',
    'Block Pull',
    'Rack Pull',
    'Deficit Deadlift',
    'Romanian Deadlift',
    'Stiff Leg Deadlift',
    'Snatch Grip Deadlift',
    'Trap Bar Deadlift',
  ],
  'ohp-aux': [
    'Push Press',
    'Behind The Neck OHP',
    'Seated OHP',
    'Incline Press',
    'DB OHP',
  ],
};

const HYPERTROPHY_DEFAULT_AUX = {
  'squat-aux-1': 'Leg Press',
  'squat-aux-2': 'Hack Squat',
  'bench-aux-1': 'Incline Press',
  'bench-aux-2': 'DB Bench',
  'deadlift-aux': 'Romanian Deadlift',
  'ohp-aux': 'DB OHP',
};

const HYPERTROPHY_DEFAULT_MAXES = {
  'Squat': 490.0,
  'Bench Press': 325.0,
  'Block Pulls': 525.0,
  'OHP': 200.0,
  'Leg Press': 420.0,
  'Hack Squat': 460.0,
  'Incline Press': 310.0,
  'DB Bench': 280.0,
  'Romanian Deadlift': 500.0,
  'DB OHP': 245.0,
};

const HYPERTROPHY_PLACEHOLDERS = {
  'Leg Press': 'squat-aux-1',
  'Hack Squat': 'squat-aux-2',
  'Incline Press': 'bench-aux-1',
  'DB Bench': 'bench-aux-2',
  'Romanian Deadlift': 'deadlift-aux',
  'DB OHP': 'ohp-aux',
};

const AUX_MULTIPLIERS = {
  squat: {
    'Front Squat': 0.85,
    'Paused Squat': 0.88,
    'High Bar Squat': 0.98,
    'Beltless Squat': 0.9,
    'Wider Stance Squat': 0.95,
    'Narrower Stance Squat': 0.95,
    'Box Squat': 0.9,
    'Pin Squat': 0.85,
    'Half Squat': 1.15,
    'Good Morning': 0.5,
    'Squat With Slow Eccentric': 0.85,
    'Bulgarian Split Squat': 0.55,
    'Lunges': 0.5,
  },
  bench: {
    'Incline Press': 0.9,
    'DB Bench': 0.85,
    'Close Grip Bench': 0.88,
    'Long Pause Bench': 0.88,
    'Spoto Press': 0.85,
    'Wider Grip Bench': 0.95,
    'Board Press': 1.05,
    'Pin Press': 0.85,
    'Slingshot Bench': 1.1,
    'Bench With Feet Up': 0.85,
    'Bench With Slow Eccentric': 0.85,
  },
  deadlift: {
    'Romanian Deadlift': 0.714,
    'Sumo Deadlift': 0.95,
    'Conventional Deadlift': 1.0,
    'Block Pull': 1.05,
    'Rack Pull': 1.1,
    'Deficit Deadlift': 0.85,
    'Stiff Leg Deadlift': 0.75,
    'Snatch Grip Deadlift': 0.8,
    'Trap Bar Deadlift': 1.05,
    'Paused Deadlift': 0.88,
  },
  ohp: {
    'DB OHP': 0.5,
    'Push Press': 1.15,
    'Behind The Neck OHP': 0.85,
    'Seated OHP': 0.95,
  },
};

const PROGRAM_VARIANTS = {
  strength: [
    { value: '3x', label: '3x' },
    { value: '4x', label: '4x' },
    { value: '5xa', label: '5x A' },
    { value: '5xb', label: '5x B' },
    { value: '6x', label: '6x' },
  ],
  hypertrophy: [
    { value: '2x', label: '2x' },
    { value: '3x', label: '3x' },
    { value: '4x', label: '4x' },
    { value: '5x', label: '5x' },
    { value: '6x', label: '6x' },
  ],
};

function formatVariantLabel(variant) {
  if (variant === '5xa') return '5x A';
  if (variant === '5xb') return '5x B';
  return variant;
}

function getProgramLabel(programType) {
  return programType === 'hypertrophy' ? 'Hypertrophy' : 'Reps‑to‑Failure';
}

function resolveVariant(programType, desiredVariant) {
  const options = PROGRAM_VARIANTS[programType] || PROGRAM_VARIANTS.strength;
  const match = options.find((opt) => opt.value === desiredVariant);
  return match ? match.value : options[0].value;
}

function setVariantOptions(programType, currentVariant) {
  if (!elements.variantSelect) return currentVariant;
  const options = PROGRAM_VARIANTS[programType] || PROGRAM_VARIANTS.strength;
  elements.variantSelect.innerHTML = '';
  options.forEach((opt) => {
    const option = document.createElement('option');
    option.value = opt.value;
    option.textContent = opt.label;
    elements.variantSelect.appendChild(option);
  });
  const resolved = resolveVariant(programType, currentVariant);
  elements.variantSelect.value = resolved;
  return resolved;
}

state.variant = resolveVariant(state.programType, state.variant);

function getAuxMaxForSlot(slot) {
  const auxMaxes = state.auxiliaryMaxesKg || {};
  const value = auxMaxes[slot];
  if (value == null || Number.isNaN(value)) return null;
  return value;
}

function getHypertrophyMainMax(exName) {
  if (exName === 'Squat') return state.oneRepMaxes.squat || null;
  if (exName === 'Bench Press') return state.oneRepMaxes.bench || null;
  if (exName === 'OHP') return state.oneRepMaxes.ohp || null;
  if (exName === 'Block Pulls') {
    if (state.blockPullMaxKg != null && !Number.isNaN(state.blockPullMaxKg)) {
      return state.blockPullMaxKg;
    }
    return state.oneRepMaxes.deadlift || null;
  }
  return null;
}

function buildHypertrophyProgram() {
  const variantData = HYPERTROPHY_PROGRAMS[state.variant];
  if (!variantData) {
    throw new Error(`Unknown hypertrophy variant: ${state.variant}`);
  }

  const auxSelections = state.auxiliaryExercises || {};
  const auxMaxes = state.auxiliaryMaxesKg || {};
  const roundInc = state.roundingKg;
  const output = {};

  Object.entries(variantData).forEach(([week, days]) => {
    const newDays = {};
    Object.entries(days).forEach(([day, exercises]) => {
      newDays[day] = exercises.map((ex) => {
        const baseName = ex.name;
        const baseDefaultMax = HYPERTROPHY_DEFAULT_MAXES[baseName];
        if (!baseDefaultMax || typeof ex.weight !== 'number') {
          return { ...ex };
        }

        let displayName = baseName;
        let targetMax = null;
        const slot = HYPERTROPHY_PLACEHOLDERS[baseName];

        if (slot) {
          displayName = auxSelections[slot] || baseName;
          targetMax = auxMaxes[slot] ?? null;
        } else {
          targetMax = getHypertrophyMainMax(baseName);
        }

        const intensity = baseDefaultMax ? ex.weight / baseDefaultMax : 0;
        const resolvedMax = targetMax || baseDefaultMax;
        const adjustedWeight = mround(resolvedMax * intensity, roundInc);

        return { ...ex, name: displayName, weight: adjustedWeight };
      });
    });
    output[week] = newDays;
  });

  return output;
}

function buildProgram() {
  if (state.programType === 'hypertrophy') {
    return buildHypertrophyProgram();
  }
  const base = generateProgramWithProgression({
    variant: state.variant,
    roundingIncrement: state.roundingKg,
    oneRepMaxes: state.oneRepMaxes,
    progressionHistory: state.progressionHistory,
  });
  return applyAuxiliarySelections(base);
}

function getAuxOptions(programType = state.programType) {
  if (programType === 'hypertrophy') return HYPERTROPHY_AUX_OPTIONS;
  return AUX_OPTIONS;
}

function ensureAuxDefaults() {
  if (state.programType === 'hypertrophy') {
    const defaults = { ...HYPERTROPHY_DEFAULT_AUX };
    const options = getAuxOptions('hypertrophy');
    Object.entries(options).forEach(([slot, list]) => {
      if (!defaults[slot]) defaults[slot] = list[0];
    });
    const merged = { ...defaults, ...state.auxiliaryExercises };
    Object.entries(options).forEach(([slot, list]) => {
      if (!list.includes(merged[slot])) merged[slot] = list[0];
    });
    state.auxiliaryExercises = merged;
    return;
  }

  const defaults = {};
  Object.values(RULES.exerciseMeta).forEach((ex) => {
    if (ex.auxSlot && !defaults[ex.auxSlot]) {
      defaults[ex.auxSlot] = ex.name;
    }
  });
  // fallback to first option if missing
  Object.entries(AUX_OPTIONS).forEach(([slot, list]) => {
    if (!defaults[slot]) defaults[slot] = list[0];
  });
  const merged = { ...defaults, ...state.auxiliaryExercises };
  Object.entries(AUX_OPTIONS).forEach(([slot, list]) => {
    if (!list.includes(merged[slot])) merged[slot] = list[0];
  });
  state.auxiliaryExercises = merged;
}

function applyAuxiliarySelections(program) {
  const auxMap = state.auxiliaryExercises || {};
  const auxMetaByName = RULES.exerciseMeta;
  const roundInc = state.roundingKg;

  const defaultMain = RULES.defaultMain1RMs || {};

  const computeDefault1RM = (name, mainKey) => {
    const mults = AUX_MULTIPLIERS[mainKey] || {};
    if (mults[name] != null && defaultMain[mainKey] != null) {
      return defaultMain[mainKey] * mults[name];
    }
    return null;
  };

  const updated = {};
  Object.entries(program).forEach(([week, days]) => {
    const newDays = {};
    Object.entries(days).forEach(([day, exercises]) => {
      newDays[day] = exercises.map((ex) => {
        const meta = auxMetaByName[ex.name];
        if (!meta || meta.category !== 'aux' || !meta.auxSlot) return ex;
        const selected = auxMap[meta.auxSlot] || ex.name;

        const original = auxMetaByName[ex.name];
        const replacement = auxMetaByName[selected] || {
          name: selected,
          default1RM: computeDefault1RM(selected, meta.mainLiftKey),
        };
        const original1RM = original?.default1RM ?? computeDefault1RM(ex.name, meta.mainLiftKey);
        const replacement1RM = replacement?.default1RM;
        const explicitMax = getAuxMaxForSlot(meta.auxSlot);

        if (!original1RM) {
          return { ...ex, name: selected };
        }

        const ratio = explicitMax ? explicitMax / original1RM : (replacement1RM ? replacement1RM / original1RM : null);
        if (!ratio) {
          return { ...ex, name: selected };
        }
        const adjustedWeight = mround(ex.weight * ratio, roundInc);
        return { ...ex, name: selected, weight: adjustedWeight };
      });
    });
    updated[week] = newDays;
  });
  return updated;
}

ensureAuxDefaults();
programData = buildProgram();
normalizeSelection();

function formatPlates(targetKg) {
  const loadKg = targetKg - state.barbellKg;
  if (loadKg <= 0) return 'Bar only';
  const perSide = loadKg / 2;
  const plates = [...state.platesKg].filter((p) => p > 0).sort((a, b) => b - a);
  let remaining = perSide;
  const parts = [];

  for (const plate of plates) {
    const count = Math.floor((remaining + 1e-6) / plate);
    if (count > 0) {
      const display = fromKg(plate, state.unit);
      parts.push(`${formatNumber(display, 1)}×${count}`);
      remaining -= plate * count;
    }
  }

  if (remaining > 0.01) {
    const rem = fromKg(remaining, state.unit);
    parts.push(`+${formatNumber(rem, 1)} remainder`);
  }

  return parts.length ? parts.join(' + ') : '—';
}

function setToast(text) {
  elements.toast.textContent = text;
  elements.toast.style.display = 'block';
  elements.toast.classList.remove('clickable');
  elements.toast.onclick = null;
  setTimeout(() => {
    elements.toast.style.display = 'none';
  }, 2200);
}

function showUpdateToast(reg) {
  elements.toast.textContent = 'Update available — tap to refresh';
  elements.toast.style.display = 'block';
  elements.toast.classList.add('clickable');
  elements.toast.onclick = () => {
    if (reg && reg.waiting) {
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
  };
}

function renderWeekStrip() {
  elements.weekStrip.innerHTML = '';
  const weeks = Object.keys(programData);
  weeks.forEach((wk) => {
    const pill = document.createElement('button');
    pill.className = 'week-pill' + (Number(wk) === state.currentWeek ? ' active' : '');
    pill.textContent = `Week ${wk}`;
    pill.addEventListener('click', () => {
      state.currentWeek = Number(wk);
      state.currentDay = '1';
      saveState();
      render();
    });
    elements.weekStrip.appendChild(pill);
  });
}

function renderDayTabs() {
  elements.dayTabs.innerHTML = '';
  const days = Object.keys(programData[state.currentWeek]);
  days.forEach((day) => {
    const tab = document.createElement('button');
    tab.className = 'day-tab' + (day === state.currentDay ? ' active' : '');
    tab.textContent = `Day ${day}`;
    tab.addEventListener('click', () => {
      state.currentDay = day;
      saveState();
      render();
    });
    elements.dayTabs.appendChild(tab);
  });
}

function renderWorkout() {
  elements.workoutList.innerHTML = '';
  const exercises = programData[state.currentWeek][state.currentDay];
  const weekKey = String(state.currentWeek);
  const historyForWeek = state.progressionHistory[weekKey] || {};

  exercises.forEach((ex) => {
    const card = document.createElement('div');
    card.className = 'exercise-card';

    const title = document.createElement('div');
    title.className = 'exercise-title';
    title.textContent = ex.name;

    const meta = document.createElement('div');
    meta.className = 'exercise-meta';
    const displayWeight = fromKg(ex.weight, state.unit);
    meta.innerHTML = `
      <div class="meta-chip">Weight · <strong>${formatNumber(displayWeight, 1)}</strong> ${state.unit}</div>
      <div class="meta-chip">Sets · <strong>${ex.sets ?? '—'}</strong></div>
      <div class="meta-chip">Reps · <strong>${ex.reps ?? '—'}</strong></div>
      <div class="meta-chip">AMRAP Target · <strong>${ex.target ?? '—'}</strong></div>
    `;

    const plates = document.createElement('div');
    plates.className = 'meta-chip';
    plates.textContent = `Plates/side · ${formatPlates(ex.weight)}`;

    const amrap = document.createElement('div');
    amrap.className = 'amrap-row';
    amrap.innerHTML = `
      <button class="stepper-btn" data-step="-1" data-exercise="${ex.name}">−</button>
      <input type="number" min="0" step="1" inputmode="numeric" placeholder="AMRAP reps" data-exercise="${ex.name}" value="${historyForWeek[ex.name] ?? ''}" />
      <button class="stepper-btn" data-step="1" data-exercise="${ex.name}">+</button>
      <button class="icon-btn" data-save="${ex.name}">Save</button>
    `;

    card.appendChild(title);
    card.appendChild(meta);
    meta.appendChild(plates);
    card.appendChild(amrap);

    const metaInfo = RULES.exerciseMeta[ex.name];
    if (metaInfo && metaInfo.category === 'main') {
      const current1RM = state.oneRepMaxes[metaInfo.mainLiftKey];
      if (current1RM && ex.weight > 0) {
        const repsNeeded = Math.max(1, Math.ceil(30 * (current1RM / ex.weight - 1)));
        const est1rm = estimate1RM(ex.weight, repsNeeded);
        const note = document.createElement('div');
        note.className = 'amrap-note';
        note.textContent = `New 1RM estimate at ≥${repsNeeded} reps (≈${formatNumber(fromKg(est1rm, state.unit), 1)} ${state.unit})`;
        card.appendChild(note);
      }
    }

    elements.workoutList.appendChild(card);
  });

  elements.workoutList.querySelectorAll('[data-save]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const exName = btn.getAttribute('data-save');
      const input = elements.workoutList.querySelector(`input[data-exercise="${exName}"]`);
      const reps = Number(input.value);
      if (Number.isNaN(reps)) {
        setToast('Enter reps first');
        return;
      }
      const weekKey = String(state.currentWeek);
      if (!state.progressionHistory[weekKey]) state.progressionHistory[weekKey] = {};
      state.progressionHistory[weekKey][exName] = reps;
      saveState();
      programData = buildProgram();
      render();
      const metaInfo = RULES.exerciseMeta[exName];
      if (metaInfo && metaInfo.category === 'main') {
        const current1RM = state.oneRepMaxes[metaInfo.mainLiftKey];
        const est1rm = estimate1RM(exercises.find((e) => e.name === exName).weight, reps);
        if (current1RM && est1rm > current1RM) {
          setToast(`New estimated 1RM: ${formatNumber(fromKg(est1rm, state.unit), 1)} ${state.unit}`);
          return;
        }
      }
      setToast('AMRAP saved');
    });
  });

  elements.workoutList.querySelectorAll('.stepper-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const step = Number(btn.getAttribute('data-step'));
      const exName = btn.getAttribute('data-exercise');
      const input = elements.workoutList.querySelector(`input[data-exercise="${exName}"]`);
      const current = Number(input.value || 0);
      const next = Math.max(0, current + step);
      input.value = next;
    });
  });
}

function renderOverview() {
  elements.weekOverview.innerHTML = '';
  const weekData = programData[state.currentWeek];

  const grid = document.createElement('div');
  grid.className = 'week-grid';

  Object.entries(weekData).forEach(([day, exercises]) => {
    const card = document.createElement('div');
    card.className = 'overview-card';
    card.innerHTML = `<h4>Day ${day}</h4>`;
    const list = document.createElement('ul');
    exercises.forEach((ex) => {
      const li = document.createElement('li');
      li.textContent = `${ex.name} · ${ex.weight} × ${ex.reps} (AMRAP ${ex.target})`;
      list.appendChild(li);
    });
    card.appendChild(list);
    grid.appendChild(card);
  });

  elements.weekOverview.appendChild(grid);
}

function renderHistory() {
  elements.historyList.innerHTML = '';
  const entries = Object.entries(state.progressionHistory).sort((a, b) => Number(a[0]) - Number(b[0]));
  if (!entries.length) {
    elements.historyList.innerHTML = '<p class="panel-sub">No AMRAP history yet.</p>';
    return;
  }
  entries.forEach(([week, exercises]) => {
    const block = document.createElement('div');
    block.className = 'overview-card';
    block.innerHTML = `<h4>Week ${week}</h4>`;
    const list = document.createElement('ul');
    Object.entries(exercises).forEach(([name, reps]) => {
      const li = document.createElement('li');
      li.textContent = `${name} · ${reps} reps`;
      list.appendChild(li);
    });
    block.appendChild(list);
    elements.historyList.appendChild(block);
  });
}

function renderSettings() {
  if (!elements.unitSelect || !elements.barbellInput || !elements.platesInput) {
    return;
  }
  if (elements.programTypeSelect) {
    elements.programTypeSelect.value = state.programType;
  }
  state.variant = setVariantOptions(state.programType, state.variant);
  elements.roundingInput.value = fromKg(state.roundingKg, state.unit).toFixed(2);
  elements.squatInput.value = state.oneRepMaxes.squat;
  elements.benchInput.value = state.oneRepMaxes.bench;
  elements.deadliftInput.value = state.oneRepMaxes.deadlift;
  elements.blockPullInput.value = state.blockPullMaxKg != null
    ? fromKg(state.blockPullMaxKg, state.unit).toFixed(1)
    : '';
  elements.ohpInput.value = state.oneRepMaxes.ohp;
  elements.themeSelect.value = state.theme;
  elements.unitSelect.value = state.unit;
  elements.barbellInput.value = fromKg(state.barbellKg, state.unit).toFixed(1);
  elements.platesInput.value = state.platesKg.map((p) => fromKg(p, state.unit).toFixed(2)).join(',');

  const auxMaxes = state.auxiliaryMaxesKg || {};
  const setAuxMax = (input, slot) => {
    if (!input) return;
    const value = auxMaxes[slot];
    input.value = value != null && !Number.isNaN(value)
      ? fromKg(value, state.unit).toFixed(1)
      : '';
  };
  setAuxMax(elements.squatAux1MaxInput, 'squat-aux-1');
  setAuxMax(elements.squatAux2MaxInput, 'squat-aux-2');
  setAuxMax(elements.benchAux1MaxInput, 'bench-aux-1');
  setAuxMax(elements.benchAux2MaxInput, 'bench-aux-2');
  setAuxMax(elements.deadliftAuxMaxInput, 'deadlift-aux');
  setAuxMax(elements.ohpAuxMaxInput, 'ohp-aux');

  const options = getAuxOptions();
  const setOptions = (select, list, value) => {
    select.innerHTML = '';
    list.forEach((name) => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      select.appendChild(opt);
    });
    if (list.includes(value)) {
      select.value = value;
    } else {
      select.value = list[0];
    }
  };

  setOptions(elements.squatAux1Select, options['squat-aux-1'], state.auxiliaryExercises['squat-aux-1']);
  setOptions(elements.squatAux2Select, options['squat-aux-2'], state.auxiliaryExercises['squat-aux-2']);
  setOptions(elements.benchAux1Select, options['bench-aux-1'], state.auxiliaryExercises['bench-aux-1']);
  setOptions(elements.benchAux2Select, options['bench-aux-2'], state.auxiliaryExercises['bench-aux-2']);
  setOptions(elements.deadliftAuxSelect, options['deadlift-aux'], state.auxiliaryExercises['deadlift-aux']);
  setOptions(elements.ohpAuxSelect, options['ohp-aux'], state.auxiliaryExercises['ohp-aux']);

  updateAuxWarning();
}

function updateLabels() {
  elements.currentWeekLabel.textContent = `Week ${state.currentWeek}`;
  elements.currentDayLabel.textContent = `Day ${state.currentDay} · ${formatVariantLabel(state.variant)}`;
  if (elements.programLabel) {
    elements.programLabel.textContent = getProgramLabel(state.programType);
  }

  const nextWeek = state.currentWeek + 1;
  const weekKey = String(state.currentWeek);
  const historyForWeek = state.progressionHistory[weekKey] || {};
  const hasHistory = Object.keys(historyForWeek).length > 0;
  elements.nextProgressionLabel.textContent = hasHistory && programData[String(nextWeek)]
    ? `Week ${nextWeek} ready`
    : 'Locked';
}

function updateAuxWarning() {
  if (!elements.auxMaxWarning) return;
  const missing = [];
  const auxMaxes = state.auxiliaryMaxesKg || {};
  const slotLabels = {
    'squat-aux-1': 'Squat Aux 1 Max',
    'squat-aux-2': 'Squat Aux 2 Max',
    'bench-aux-1': 'Bench Aux 1 Max',
    'bench-aux-2': 'Bench Aux 2 Max',
    'deadlift-aux': 'Deadlift Aux Max',
    'ohp-aux': 'OHP Aux Max',
  };

  Object.entries(slotLabels).forEach(([slot, label]) => {
    const value = auxMaxes[slot];
    if (value == null || Number.isNaN(value)) {
      missing.push(label);
    }
  });

  if (state.programType === 'hypertrophy' && (state.blockPullMaxKg == null || Number.isNaN(state.blockPullMaxKg))) {
    missing.push('Block Pulls 1RM');
  }

  if (!missing.length) {
    elements.auxMaxWarning.classList.add('hidden');
    elements.auxMaxWarning.textContent = '';
    return;
  }

  elements.auxMaxWarning.textContent = `Enter maxes for: ${missing.join(', ')}.`;
  elements.auxMaxWarning.classList.remove('hidden');
}

function render() {
  renderWeekStrip();
  renderDayTabs();
  renderWorkout();
  renderOverview();
  renderHistory();
  renderSettings();
  updateLabels();

  if (state.view === 'overview') {
    elements.weekOverview.style.display = 'block';
    elements.workoutList.style.display = 'none';
  } else {
    elements.weekOverview.style.display = 'none';
    elements.workoutList.style.display = 'grid';
  }
}

function initNav() {
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const view = btn.dataset.view;
      state.view = view;
      if (view === 'history') {
        elements.historyPanel.classList.add('open');
      } else {
        elements.historyPanel.classList.remove('open');
      }
      if (view === 'settings') {
        elements.settingsPanel.classList.add('open');
      } else {
        elements.settingsPanel.classList.remove('open');
      }
      saveState();
      render();
    });
  });
}

function initPanels() {
  elements.settingsBtn.addEventListener('click', () => {
    elements.settingsPanel.classList.add('open');
  });
  elements.closeSettings.addEventListener('click', () => {
    elements.settingsPanel.classList.remove('open');
  });
  elements.closeHistory.addEventListener('click', () => {
    elements.historyPanel.classList.remove('open');
  });
  elements.installGuide.addEventListener('click', () => {
    elements.installPanel.classList.add('open');
  });
  elements.closeInstall.addEventListener('click', () => {
    elements.installPanel.classList.remove('open');
  });

  elements.saveSettings.addEventListener('click', () => {
    const programType = elements.programTypeSelect ? elements.programTypeSelect.value : 'strength';
    const variant = elements.variantSelect.value;
    state.programType = programType;
    state.variant = resolveVariant(programType, variant);
    const selectedUnit = elements.unitSelect.value;
    state.roundingKg = toKg(Number(elements.roundingInput.value), selectedUnit);
    state.oneRepMaxes = {
      squat: Number(elements.squatInput.value),
      bench: Number(elements.benchInput.value),
      deadlift: Number(elements.deadliftInput.value),
      ohp: Number(elements.ohpInput.value),
    };
    const blockPullValue = Number(elements.blockPullInput.value);
    state.blockPullMaxKg = Number.isFinite(blockPullValue)
      ? toKg(blockPullValue, selectedUnit)
      : null;
    state.theme = elements.themeSelect.value;
    state.unit = selectedUnit;
    state.barbellKg = toKg(Number(elements.barbellInput.value), selectedUnit);
    state.platesKg = elements.platesInput.value
      .split(',')
      .map((v) => v.trim())
      .filter((v) => v.length)
      .map((v) => toKg(Number(v), selectedUnit))
      .filter((v) => Number.isFinite(v));
    state.auxiliaryExercises = {
      'squat-aux-1': elements.squatAux1Select.value,
      'squat-aux-2': elements.squatAux2Select.value,
      'bench-aux-1': elements.benchAux1Select.value,
      'bench-aux-2': elements.benchAux2Select.value,
      'deadlift-aux': elements.deadliftAuxSelect.value,
      'ohp-aux': elements.ohpAuxSelect.value,
    };
    const parseAuxMax = (input) => {
      const val = Number(input.value);
      return Number.isFinite(val) ? toKg(val, selectedUnit) : null;
    };
    state.auxiliaryMaxesKg = {
      'squat-aux-1': parseAuxMax(elements.squatAux1MaxInput),
      'squat-aux-2': parseAuxMax(elements.squatAux2MaxInput),
      'bench-aux-1': parseAuxMax(elements.benchAux1MaxInput),
      'bench-aux-2': parseAuxMax(elements.benchAux2MaxInput),
      'deadlift-aux': parseAuxMax(elements.deadliftAuxMaxInput),
      'ohp-aux': parseAuxMax(elements.ohpAuxMaxInput),
    };
    ensureAuxDefaults();
    applyTheme();
    saveState();
    programData = buildProgram();
    normalizeSelection();
    updateAuxWarning();
    render();
    setToast('Settings saved');
    elements.settingsPanel.classList.remove('open');
  });

  if (elements.programTypeSelect) {
    elements.programTypeSelect.addEventListener('change', () => {
      const nextType = elements.programTypeSelect.value;
      setVariantOptions(nextType, elements.variantSelect.value);
      const options = getAuxOptions(nextType);
      const aux = state.auxiliaryExercises || {};
      const setOptions = (select, list, value) => {
        if (!select) return;
        select.innerHTML = '';
        list.forEach((name) => {
          const opt = document.createElement('option');
          opt.value = name;
          opt.textContent = name;
          select.appendChild(opt);
        });
        if (list.includes(value)) {
          select.value = value;
        } else {
          select.value = list[0];
        }
      };

      setOptions(elements.squatAux1Select, options['squat-aux-1'], aux['squat-aux-1']);
      setOptions(elements.squatAux2Select, options['squat-aux-2'], aux['squat-aux-2']);
      setOptions(elements.benchAux1Select, options['bench-aux-1'], aux['bench-aux-1']);
      setOptions(elements.benchAux2Select, options['bench-aux-2'], aux['bench-aux-2']);
      setOptions(elements.deadliftAuxSelect, options['deadlift-aux'], aux['deadlift-aux']);
      setOptions(elements.ohpAuxSelect, options['ohp-aux'], aux['ohp-aux']);
      updateAuxWarning();
    });
  }

  elements.themeSelect.addEventListener('change', () => {
    state.theme = elements.themeSelect.value;
    applyTheme();
    saveState();
  });

  elements.unitSelect.addEventListener('change', () => {
    state.unit = elements.unitSelect.value;
    renderSettings();
  });
}

function normalizeSelection() {
  const weeks = Object.keys(programData).map((wk) => Number(wk)).sort((a, b) => a - b);
  if (!weeks.length) return;
  const minWeek = weeks[0];
  const maxWeek = weeks[weeks.length - 1];
  if (!programData[state.currentWeek]) {
    state.currentWeek = Math.min(Math.max(state.currentWeek, minWeek), maxWeek);
  }
  const days = Object.keys(programData[state.currentWeek]);
  if (!days.includes(state.currentDay)) {
    state.currentDay = days[0];
  }
}

function registerServiceWorker() {
  const baseUrl = window.location.pathname.replace(/\/[^\/]*$/, '/');
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register(baseUrl + 'sw.js').then((reg) => {
      if (reg.waiting) showUpdateToast(reg);
      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateToast(reg);
          }
        });
      });
    });

    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
  }
}

initNav();
initPanels();
applyTheme();
render();
registerServiceWorker();
