import { RECIPES, advanceGameTime, createInitialState, getOfflineCap } from './engine.js';

export const SAVE_KEY = 'forge-idle-save';

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateNumber(value, field, { integer = false, nonnegative = true } = {}) {
  if (!Number.isFinite(value) || (nonnegative && value < 0)
    || (integer && !Number.isSafeInteger(value))) {
    throw new Error(`Invalid save schema: ${field} must be a ${integer ? 'safe integer' : 'finite number'}${nonnegative ? ' >= 0' : ''}.`);
  }
}

function validateState(state) {
  if (!isRecord(state)) throw new Error('Invalid save schema: expected a game state object.');

  for (const field of ['iron', 'ironPerSecond', 'wood', 'gold', 'totalGoldEarned']) {
    validateNumber(state[field], field);
  }
  if (!isRecord(state.crafted)) throw new Error('Invalid save schema: crafted must be an object.');
  for (const id of Object.keys(RECIPES)) {
    validateNumber(state.crafted[id], `crafted.${id}`, { integer: true });
  }
  validateNumber(state.sparkles, 'sparkles', { integer: true });
  validateNumber(state.totalSparklesEarned, 'totalSparklesEarned', { integer: true });
  if (!isRecord(state.skills)) throw new Error('Invalid save schema: skills must be an object.');
  for (const field of ['iron', 'offline', 'luck']) {
    validateNumber(state.skills[field], `skills.${field}`, { integer: true });
  }
  if (typeof state.skills.forgeAutomation !== 'boolean') {
    throw new Error('Invalid save schema: skills.forgeAutomation must be a boolean.');
  }
  if (state.skills.luck > 18 || (state.skills.iron === 0 && (state.skills.offline > 0 || state.skills.luck > 0))
    || state.sparkles + state.skills.iron + state.skills.offline + state.skills.luck + Number(state.skills.forgeAutomation) > state.totalSparklesEarned) {
    throw new Error('Invalid save schema: inconsistent skills or sparkle balance.');
  }
  validateNumber(state.lastUpdateAt, 'lastUpdateAt', { nonnegative: false });

  if (state.lastSale !== null) {
    if (!isRecord(state.lastSale) || !Object.hasOwn(RECIPES, state.lastSale.recipeId)
      || typeof state.lastSale.lucky !== 'boolean') {
      throw new Error('Invalid save schema: lastSale must contain a known recipe and a lucky flag.');
    }
    validateNumber(state.lastSale.goldValue, 'lastSale.goldValue');
  }

  if (!isRecord(state.upgrades)) {
    throw new Error('Invalid save schema: upgrades must be an object.');
  }
  for (const field of ['clickLevel', 'automationLevel', 'forgeSpeedLevel', 'woodAutomationLevel', 'qualityLevel']) {
    validateNumber(state.upgrades[field], `upgrades.${field}`, { integer: true });
  }
  if (state.forge !== null) {
    if (!isRecord(state.forge) || typeof state.forge.recipeId !== 'string'
      || !Object.hasOwn(RECIPES, state.forge.recipeId)) {
      throw new Error('Invalid save schema: forge must be null or contain a known recipeId.');
    }
    if (state.forge.repeat !== undefined && typeof state.forge.repeat !== 'boolean') {
      throw new Error('Invalid save schema: forge.repeat must be a boolean.');
    }
    if (state.forge.repeat === true && !state.skills.forgeAutomation) {
      throw new Error('Invalid save schema: forge.repeat requires forge automation.');
    }
    validateNumber(state.forge.remainingSeconds, 'forge.remainingSeconds');
    if (state.forge.remainingSeconds <= 0) {
      throw new Error('Invalid save schema: forge.remainingSeconds must be positive.');
    }
    if (state.forge.durationSeconds !== undefined) {
      validateNumber(state.forge.durationSeconds, 'forge.durationSeconds');
      if (state.forge.durationSeconds <= 0) {
        throw new Error('Invalid save schema: forge.durationSeconds must be positive.');
      }
    }
  }
}

// Legacy unversioned saves predate forge repeat, forge speed, and the skill tree.
function migrateState(state) {
  if (!isRecord(state)) return state;
  if (isRecord(state.upgrades) && state.upgrades.forgeSpeedLevel === undefined) {
    state.upgrades.forgeSpeedLevel = 0;
  }
  if (isRecord(state.forge) && state.forge.repeat === undefined) {
    state.forge.repeat = false;
  }
  if (state.skills === undefined && state.totalSparklesEarned === undefined) {
    state.skills = { iron: 0, offline: 0, luck: 0 };
    state.totalSparklesEarned = state.sparkles;
    if (Number.isFinite(state.ironPerSecond) && state.ironPerSecond >= 0 && isRecord(state.upgrades)
      && Number.isSafeInteger(state.upgrades.automationLevel) && state.upgrades.automationLevel >= 0) {
      state.ironPerSecond = state.upgrades.automationLevel;
    }
  }
  if (state.lastSale === undefined) state.lastSale = null;
  if (state.wood === undefined && state.crafted === undefined
    && isRecord(state.upgrades) && state.upgrades.woodAutomationLevel === undefined
    && state.upgrades.qualityLevel === undefined) {
    state.wood = 0;
    state.crafted = { nail: 0, sword: 0, armor: 0 };
    state.upgrades.woodAutomationLevel = 0;
    state.upgrades.qualityLevel = 0;
  }
  if (isRecord(state.skills) && state.skills.forgeAutomation === undefined) {
    if (isRecord(state.upgrades) && state.upgrades.forgeAutomationUnlocked !== undefined
      && typeof state.upgrades.forgeAutomationUnlocked !== 'boolean') {
      throw new Error('Invalid save schema: upgrades.forgeAutomationUnlocked must be a boolean.');
    }
    state.skills.forgeAutomation = false;
    if (isRecord(state.forge) && state.forge.repeat === true) state.forge.repeat = false;
  }
  if (isRecord(state.upgrades)) delete state.upgrades.forgeAutomationUnlocked;
  return state;
}

function validateStorage(storage, method) {
  if (storage === null || storage === undefined || typeof storage[method] !== 'function') {
    throw new Error(`Invalid storage: ${method} must be a function.`);
  }
}

// Saves use the game state directly, without a versioned envelope.
export function saveGame(state, storage) {
  validateStorage(storage, 'setItem');
  validateState(state);
  storage.setItem(SAVE_KEY, JSON.stringify(state));
}

export function parseGameSave(saved) {
  if (typeof saved !== 'string') throw new Error('Invalid save: expected a JSON string.');
  let state;
  try {
    state = JSON.parse(saved);
  } catch {
    throw new Error('Invalid save JSON: unable to parse game state.');
  }
  migrateState(state);
  validateState(state);
  return state;
}

export function loadGame(storage, now = Date.now()) {
  validateStorage(storage, 'getItem');
  if (!Number.isFinite(now)) throw new Error('Invalid now: expected a finite timestamp.');

  const saved = storage.getItem(SAVE_KEY);
  if (saved === null) {
    const state = createInitialState();
    state.lastUpdateAt = now;
    return state;
  }
  const state = parseGameSave(saved);

  const elapsedSeconds = Math.max(0, (now - state.lastUpdateAt) / 1000);
  const offlineCap = getOfflineCap(state);
  advanceGameTime(state, Math.min(elapsedSeconds, offlineCap));
  state.lastUpdateAt = now;
  return state;
}
