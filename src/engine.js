export const RECIPES = {
  nail: { ironCost: 1, durationSeconds: 1, goldValue: 2 },
  sword: { ironCost: 5, durationSeconds: 5, goldValue: 15 },
  armor: { ironCost: 25, durationSeconds: 20, goldValue: 100 },
};

export const RECIPE_REQUIREMENTS = {
  sword: { recipeId: 'nail', count: 20 },
  armor: { recipeId: 'sword', count: 15 },
};

export const UPGRADE_MAX_LEVELS = { forgeSpeed: 13, quality: 10 };

export function createInitialState() {
  return {
    iron: 0,
    ironPerSecond: 0,
    wood: 0,
    crafted: { nail: 0, sword: 0, armor: 0 },
    gold: 0,
    totalGoldEarned: 0,
    sparkles: 0,
    totalSparklesEarned: 0,
    skills: { iron: 0, offline: 0, luck: 0, forgeAutomation: false },
    lastSale: null,
    lastUpdateAt: Date.now(),
    forge: null,
    upgrades: { clickLevel: 0, automationLevel: 0, forgeSpeedLevel: 0, woodAutomationLevel: 0, qualityLevel: 0 },
  };
}

export function collectWood(state) {
  state.wood += 1;
}

export function isRecipeUnlocked(state, recipeId) {
  if (!Object.hasOwn(RECIPES, recipeId)) return false;
  const requirement = RECIPE_REQUIREMENTS[recipeId];
  return !requirement || state.crafted[requirement.recipeId] >= requirement.count;
}

export function getSaleValue(state, recipeId) {
  return RECIPES[recipeId].goldValue * (1 + 0.1 * state.upgrades.qualityLevel);
}

export function collectIron(state) {
  state.iron += getClickRate(state);
}

export function getIronMultiplier(state) {
  return 1 + 0.1 * state.skills.iron;
}

export function getClickRate(state) {
  return (1 + state.upgrades.clickLevel) * getIronMultiplier(state);
}

export function getLuckyChance(state) {
  return Math.min(1, 0.1 + 0.05 * state.skills.luck);
}

export function getOfflineCap(state) {
  return 7200 + 1800 * state.skills.offline;
}

export function buySkill(state, id) {
  if (!Object.hasOwn(state.skills, id) || state.sparkles < 1) return false;
  if (id === 'forgeAutomation') {
    if (state.skills.forgeAutomation) return false;
    state.sparkles -= 1;
    state.skills.forgeAutomation = true;
    return true;
  }
  if (id !== 'iron' && state.skills.iron < 1) return false;
  if (id === 'luck' && state.skills.luck >= 18) return false;
  state.sparkles -= 1;
  state.skills[id] += 1;
  state.ironPerSecond = state.upgrades.automationLevel * getIronMultiplier(state);
  return true;
}

export function getUpgradeCost(state, id) {
  if (Object.hasOwn(UPGRADE_MAX_LEVELS, id) && state.upgrades[`${id}Level`] >= UPGRADE_MAX_LEVELS[id]) return null;
  if (id === 'click') return Math.ceil(10 * 1.15 ** state.upgrades.clickLevel);
  if (id === 'automation') return Math.ceil(50 * 1.15 ** state.upgrades.automationLevel);
  if (id === 'forgeSpeed') return Math.ceil(100 * 1.15 ** state.upgrades.forgeSpeedLevel);
  if (id === 'woodAutomation') return Math.ceil(50 * 1.15 ** state.upgrades.woodAutomationLevel);
  if (id === 'quality') return Math.ceil(100 * 1.15 ** state.upgrades.qualityLevel);
  return null;
}

export function buyUpgrade(state, id) {
  const cost = getUpgradeCost(state, id);
  if (cost === null || state.gold < cost) return false;

  state.gold -= cost;
  if (id === 'click') {
    state.upgrades.clickLevel += 1;
  } else if (id === 'forgeSpeed') {
    state.upgrades.forgeSpeedLevel += 1;
  } else if (id === 'woodAutomation') {
    state.upgrades.woodAutomationLevel += 1;
  } else if (id === 'quality') {
    state.upgrades.qualityLevel += 1;
  } else {
    state.upgrades.automationLevel += 1;
    state.ironPerSecond = state.upgrades.automationLevel * getIronMultiplier(state);
  }
  return true;
}

export function getPrestigeGain(state) {
  return Math.max(0, Math.floor(Math.sqrt(state.totalGoldEarned / 1000)) - state.totalSparklesEarned);
}

export function getNextPrestigeThreshold(state) {
  const earned = Math.max(Math.floor(Math.sqrt(state.totalGoldEarned / 1000)), state.totalSparklesEarned);
  return 1000 * (earned + 1) ** 2;
}

export function prestige(state) {
  const gain = getPrestigeGain(state);
  if (gain <= 0) return false;

  state.sparkles += gain;
  state.totalSparklesEarned += gain;
  state.iron = 0;
  state.wood = 0;
  state.crafted = { nail: 0, sword: 0, armor: 0 };
  state.gold = 0;
  state.forge = null;
  state.lastSale = null;
  state.upgrades.clickLevel = 0;
  state.upgrades.automationLevel = 0;
  state.upgrades.forgeSpeedLevel = 0;
  state.upgrades.woodAutomationLevel = 0;
  state.upgrades.qualityLevel = 0;
  state.ironPerSecond = 0;
  state.lastUpdateAt = Date.now();
  return true;
}

export function getForgeDuration(state, recipeId) {
  return RECIPES[recipeId].durationSeconds * 0.9 ** (state.upgrades.forgeSpeedLevel ?? 0);
}

function beginCraft(state, recipeId, repeat) {
  const recipe = RECIPES[recipeId];
  if (!isRecipeUnlocked(state, recipeId) || state.iron < recipe.ironCost || state.wood < 1) return false;

  const durationSeconds = getForgeDuration(state, recipeId);
  if (!(durationSeconds > 0)) throw new Error(`Invalid forge duration for ${recipeId}.`);
  state.iron -= recipe.ironCost;
  state.wood -= 1;
  state.forge = { recipeId, remainingSeconds: durationSeconds, repeat, durationSeconds };
  return true;
}

export function startForge(state, recipeId, repeat = false) {
  if (!Object.hasOwn(RECIPES, recipeId) || state.forge !== null
    || (repeat === true && !state.skills.forgeAutomation)) return false;
  return beginCraft(state, recipeId, repeat === true);
}

export function setForgeRepeat(state, enabled) {
  if (state.forge === null || (enabled === true && !state.skills.forgeAutomation)) return false;
  state.forge.repeat = enabled === true;
  return true;
}

// Credit passive resources only up to each completion before attempting a restart.
function simulate(state, elapsedSeconds, ironPerSecond, woodPerSecond, onSales) {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds <= 0) return false;

  let remaining = elapsedSeconds;
  let hadLuckySale = false;
  const sales = onSales ? { count: 0, gold: 0, luckyCount: 0, luckyGold: 0 } : null;
  while (state.forge !== null && state.forge.remainingSeconds <= remaining) {
    const segment = state.forge.remainingSeconds;
    state.iron += ironPerSecond * segment;
    state.wood += woodPerSecond * segment;
    remaining -= segment;

    const { recipeId, repeat } = state.forge;
    const lucky = Math.random() < getLuckyChance(state);
    hadLuckySale = hadLuckySale || lucky;
    const goldValue = getSaleValue(state, recipeId) * (lucky ? 1.5 : 1);
    if (sales) {
      sales.count += 1;
      sales.gold += goldValue;
      if (lucky) {
        sales.luckyCount += 1;
        sales.luckyGold += goldValue;
      }
    }
    state.gold += goldValue;
    state.totalGoldEarned += goldValue;
    state.crafted[recipeId] += 1;
    state.lastSale = { recipeId, lucky, goldValue };
    state.forge = null;
    if (repeat) beginCraft(state, recipeId, true);
  }

  if (state.forge !== null) state.forge.remainingSeconds -= remaining;
  state.iron += ironPerSecond * remaining;
  state.wood += woodPerSecond * remaining;
  if (sales && sales.count > 0) onSales(sales);
  return hadLuckySale;
}

export function advanceTime(state, elapsedSeconds) {
  return simulate(state, elapsedSeconds, 0, 0);
}

export function tick(state, onSales) {
  const now = Date.now();
  const elapsedSeconds = Math.max(0, (now - state.lastUpdateAt) / 1000);
  const hadLuckySale = advanceGameTime(state, elapsedSeconds, onSales);
  state.lastUpdateAt = now;
  return hadLuckySale;
}

export function advanceGameTime(state, elapsedSeconds, onSales) {
  return simulate(state, elapsedSeconds, state.ironPerSecond, state.upgrades.woodAutomationLevel, onSales);
}