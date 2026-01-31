import { RULES, LAYOUT } from './data.js';

export function mround(number, multiple) {
  if (multiple === 0) return 0;
  if (number === 0) return 0;
  if (number * multiple < 0) throw new Error('MROUND sign mismatch');
  const q = number / multiple;
  const qRounded = q >= 0 ? Math.floor(q + 0.5) : Math.ceil(q - 0.5);
  return qRounded * multiple;
}

function findRepTargets(intensity) {
  const tol = 1e-9;
  for (const entry of RULES.repTargets) {
    if (Math.abs(entry.intensity - intensity) <= tol) return entry;
  }
  throw new Error(`No rep target for intensity ${intensity}`);
}

function getExercise1RM(ex, inputs) {
  const perExercise = inputs.exercise1RMs || {};
  const mainRMs = inputs.oneRepMaxes || {};

  if (perExercise[ex.name] != null) return perExercise[ex.name];

  if (ex.category === 'main' && ex.mainLiftKey && mainRMs[ex.mainLiftKey] != null) {
    return mainRMs[ex.mainLiftKey];
  }

  if (ex.default1RM != null) return ex.default1RM;
  throw new Error(`Missing 1RM for exercise ${ex.name}`);
}

function getSingleAt8Percent(ex) {
  if (ex.singleAt8Percent != null) return ex.singleAt8Percent;
  return 0.9;
}

function getTrainingMax(ex, inputs) {
  const oneRm = getExercise1RM(ex, inputs);
  const singleAt8 = (inputs.singleAt8Weights || {})[ex.name];
  if (singleAt8 != null) {
    const percent = getSingleAt8Percent(ex);
    return singleAt8 / percent;
  }
  return oneRm;
}

function getProgressionDelta(diff) {
  if (diff <= -2) return RULES.progressionDeltas.below2;
  if (diff === -1) return RULES.progressionDeltas.below1;
  if (diff === 0) return RULES.progressionDeltas.hit;
  if (diff === 1) return RULES.progressionDeltas.plus1;
  if (diff === 2) return RULES.progressionDeltas.plus2;
  if (diff === 3) return RULES.progressionDeltas.plus3;
  if (diff === 4) return RULES.progressionDeltas.plus4;
  return RULES.progressionDeltas.plus5;
}

function getProgressedTM({ exercise, weekIndex, currentTM, history, previousIntensity }) {
  if (!history || weekIndex === 0) return currentTM;
  const weekKey = String(weekIndex);
  const byWeek = history[weekKey];
  if (!byWeek) return currentTM;
  const reps = byWeek[exercise.name];
  if (reps == null) return currentTM;

  const targets = findRepTargets(previousIntensity);
  const diff = reps - targets.lastSetTarget;
  const delta = getProgressionDelta(diff);
  return currentTM * (1 + delta);
}

export function generateProgramWithProgression({
  variant,
  oneRepMaxes,
  exercise1RMs,
  singleAt8Weights,
  roundingIncrement,
  progressionHistory,
}) {
  const variantLayout = LAYOUT[variant];
  if (!variantLayout) throw new Error(`Unknown variant: ${variant}`);

  const roundInc = roundingIncrement != null ? roundingIncrement : RULES.roundingIncrement;
  const weeks = RULES.weeks;

  const baseTM = {};
  for (const exercises of Object.values(variantLayout.days)) {
    for (const ex of exercises) {
      if (baseTM[ex.name] == null) {
        baseTM[ex.name] = getTrainingMax(ex, { oneRepMaxes, exercise1RMs, singleAt8Weights });
      }
    }
  }

  const output = {};
  const tmByExercise = { ...baseTM };

  for (const weekNum of weeks) {
    const weekIndex = weekNum - 1;
    const weekData = {};

    for (const [dayNum, exercises] of Object.entries(variantLayout.days)) {
      weekData[dayNum] = exercises.map((ex) => {
        const intensity = ex.category === 'main'
          ? RULES.intensityMain[weekIndex]
          : RULES.intensityAux[weekIndex];

        const prevIntensity = ex.category === 'main'
          ? RULES.intensityMain[Math.max(weekIndex - 1, 0)]
          : RULES.intensityAux[Math.max(weekIndex - 1, 0)];

        const tm = getProgressedTM({
          exercise: ex,
          weekIndex,
          currentTM: tmByExercise[ex.name],
          history: progressionHistory || null,
          previousIntensity: prevIntensity,
        });

        tmByExercise[ex.name] = tm;
        const weight = mround(tm * intensity, roundInc);
        const repTargets = findRepTargets(intensity);

        return {
          name: ex.name,
          weight,
          reps: repTargets.normalReps,
          target: repTargets.lastSetTarget,
          sets: ex.sets,
          intensity,
        };
      });
    }

    output[String(weekNum)] = weekData;
  }

  return output;
}
