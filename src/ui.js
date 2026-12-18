import {
  RECIPES, RECIPE_REQUIREMENTS, UPGRADE_MAX_LEVELS, collectIron, collectWood, startForge, setForgeRepeat, buyUpgrade, getUpgradeCost,
  getPrestigeGain, getNextPrestigeThreshold, prestige, tick as tickEngine, getForgeDuration, getClickRate,
  getLuckyChance, getOfflineCap, buySkill, isRecipeUnlocked, getSaleValue, createInitialState,
} from './engine.js';
import { loadGame, saveGame, parseGameSave } from './storage.js';

const names = { nail: 'Clou', sword: 'Épée', armor: 'Armure' };
const recipeIcons = { nail: '⚒', sword: '⚔', armor: '⬡' };
const upgradeNames = {
  click: 'Marteau renforcé',
  automation: 'Apprenti mineur',
  forgeSpeed: 'Soufflet de forge',
  woodAutomation: 'Bûcheron',
  quality: 'Qualité de forge',
};
const format = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const formatDuration = new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 4 });
const skillNames = { iron: 'Marteau astral', offline: 'Souffle éternel', luck: 'Main chanceuse' };

export function mountGame(root, storage) {
  let state = loadGame(storage);
  root.innerHTML = `
    <div class="topbar">
      <dl class="resources" aria-label="Ressources">
        <div><dt><span aria-hidden="true">⛏️</span> Fer</dt><dd data-testid="iron"></dd></div>
        <div><dt><span aria-hidden="true">🪵</span> Bois</dt><dd data-testid="wood"></dd></div>
        <div><dt><span aria-hidden="true">🪙</span> Or</dt><dd data-testid="gold"></dd></div>
        <div><dt><span aria-hidden="true">✨</span> Étincelles</dt><dd data-testid="sparkles"></dd></div>
      </dl>
      <div class="topbar-actions">
        <button type="button" class="menu-trigger" data-testid="open-menu" aria-haspopup="dialog">☰ Menu</button>
        <button type="button" class="shop-shortcut" data-testid="open-upgrades-shortcut" aria-haspopup="dialog" aria-label="Améliorations en or : achat disponible" hidden>⚒ Boutique</button>
      </div>
    </div>
    <div class="game-grid">
      <section class="panel forge-panel" role="region" aria-label="Forge" data-testid="forge">
        <p class="eyebrow">Au cœur du feu</p><h2>La forge <span class="heading-mark" aria-hidden="true">02</span></h2>
        <div class="workshop" data-testid="workshop">
          <div class="workshop-backdrop" aria-hidden="true"><div class="hearth"><i></i><i></i><i></i></div></div>
          <div class="bellows" data-testid="bellows" aria-hidden="true" hidden>
            <svg viewBox="0 0 90 76"><path class="bellows-body" d="M12 32 L53 15 L78 27 L78 53 L53 63 L12 43 Z" fill="#795640" stroke="#241e1a" stroke-width="4"/><path d="M22 30 L52 21 M22 36 L54 35 M22 42 L52 49" stroke="#c59866" stroke-width="2"/><path d="M78 35 L89 33 L89 45 L78 44" fill="#56625c" stroke="#241e1a" stroke-width="3"/><path class="bellows-handle" d="M52 16 L41 4" stroke="#c19360" stroke-linecap="round" stroke-width="5"/></svg>
          </div>
          <div class="scene-actor miner" data-testid="miner" aria-hidden="true" hidden>
            <svg viewBox="0 0 72 105"><path d="M8 92 L17 72 L32 64 L47 72 L58 94 Z" fill="#505f5c"/><path d="M19 93 L24 76 L42 76 L49 93" fill="none" stroke="#293632" stroke-width="5"/><path d="M25 35 Q35 27 44 36 L48 61 L38 72 L23 63 Z" fill="#c0874e" stroke="#342b23" stroke-width="3"/><circle cx="34" cy="27" r="11" fill="#d9b18c" stroke="#342b23" stroke-width="3"/><path d="M22 24 Q34 11 46 24 Z" fill="#cfad69" stroke="#342b23" stroke-width="3"/><g class="miner-tool"><path d="M41 39 L55 49 L63 34" fill="none" stroke="#d9b18c" stroke-width="6" stroke-linecap="round"/><path d="M58 25 L65 52" stroke="#986a43" stroke-width="4"/><path d="M51 30 Q62 19 70 29" fill="none" stroke="#93a6a4" stroke-width="5" stroke-linecap="round"/></g></svg>
            <span>Mineur</span>
          </div>
          <div class="scene-actor lumberjack" data-testid="lumberjack" aria-hidden="true" hidden>
            <svg viewBox="0 0 72 105"><path d="M9 96 L14 79 L47 79 L62 96" fill="#654634" stroke="#33271d" stroke-width="3"/><path d="M23 92 L26 75 L43 75 L48 92" fill="none" stroke="#3b3630" stroke-width="5"/><path d="M22 37 Q34 28 45 37 L48 64 L39 75 L22 64 Z" fill="#647b60" stroke="#342b23" stroke-width="3"/><circle cx="34" cy="27" r="11" fill="#d9b18c" stroke="#342b23" stroke-width="3"/><path d="M21 25 Q32 11 46 24" fill="#a46943" stroke="#342b23" stroke-width="4"/><g class="lumberjack-tool"><path d="M42 40 L55 50 L62 38" fill="none" stroke="#d9b18c" stroke-width="6" stroke-linecap="round"/><path d="M58 22 L65 52" stroke="#986a43" stroke-width="4"/><path d="M55 25 L66 20 L69 30 L58 31 Z" fill="#aab9ae" stroke="#342b23" stroke-width="2"/></g></svg>
            <span>Bûcheron</span>
          </div>
          <div class="anvil" data-testid="anvil" role="img" aria-label="Enclume de l’atelier">
            <span class="anvil-top"></span><span class="anvil-body"></span><span class="anvil-base"></span>
          </div>
          <div class="lucky-spark" data-testid="lucky-spark" aria-hidden="true"><i>✦</i><i>✧</i><i>✦</i></div>
          <span class="workshop-plaque" aria-hidden="true">ATELIER · 01</span>
        </div>
        <div class="gather-actions">
          <div class="gather-action">
            <button class="primary collect" type="button" data-testid="collect-iron"><span aria-hidden="true">⛏</span> Récolter du fer</button>
            <span class="collect-feedback" data-testid="iron-feedback" aria-hidden="true"></span>
          </div>
          <div class="gather-action">
            <button class="collect collect-wood" type="button" data-testid="collect-wood"><span aria-hidden="true">♣</span> Récolter du bois (+1)</button>
            <span class="collect-feedback" data-testid="wood-feedback" aria-hidden="true"></span>
          </div>
        </div>
        <div class="forge-status">
          <label for="forge-progress">Progression de la forge</label>
          <progress id="forge-progress" data-testid="forge-progress" max="100" value="0"></progress>
          <p data-testid="forge-status"></p>
          <p data-testid="last-sale"></p>
          <p class="sale-feedback" data-testid="sale-feedback" hidden></p>
          <span class="sr-only" data-testid="lucky-announcement" role="status" aria-live="polite"></span>
        </div>
        <div class="milestone" data-testid="milestone" hidden>
          <p data-testid="milestone-message" role="status" aria-live="polite"></p>
          <button type="button" data-testid="dismiss-milestone" aria-label="Fermer le message de déblocage">✕</button>
        </div>
        <h3>Choisir une recette</h3>
        <div class="recipes">
          ${Object.entries(RECIPES).map(([id, recipe]) => `
            <button type="button" class="recipe" data-testid="recipe-${id}" aria-pressed="false">
              <span class="recipe-icon" aria-hidden="true">${recipeIcons[id]}</span><strong>${names[id]}</strong>
              <span data-testid="recipe-duration-${id}"></span>
              <span class="reward" data-testid="recipe-value-${id}"></span>
              <span class="requirement" data-testid="recipe-requirement-${id}"></span>
              <span class="recipe-blocked" data-testid="recipe-blocked-${id}"></span>
            </button>`).join('')}
        </div>
        <p class="hint" data-testid="forge-help"></p>
      </section>
      <section class="panel shop-panel" role="region" aria-label="Boutique" data-testid="shop">
        <p class="eyebrow">Investir pour grandir</p><h2>Boutique <span class="heading-mark" aria-hidden="true">03</span></h2>
        <p class="hint">Développez votre atelier et investissez vos Étincelles dans des compétences permanentes.</p>
        <div class="shop-actions">
          <button type="button" data-testid="open-upgrades" aria-haspopup="dialog"><span aria-hidden="true">⚒️</span> Améliorations en or <span class="upgrade-notice" data-testid="upgrade-notice" hidden>Achat disponible</span></button>
          <button type="button" data-testid="open-skills" aria-haspopup="dialog"><span aria-hidden="true">✨</span> Compétences des Étincelles <span class="attention-label" data-testid="skill-notice" hidden>Nouvelles Étincelles !</span></button>
        </div>
        <article class="prestige">
          <p class="eyebrow">Un nouveau départ</p><h3>Prestige</h3>
          <p>Gain : <strong data-testid="prestige-gain"></strong> Étincelle(s)</p>
          <p data-testid="prestige-next"></p>
          <p class="hint">Réinitialise fer, bois, or, paliers, améliorations en or et forge. Conserve vos compétences, Étincelles et l’or gagné à vie.</p>
          <button type="button" data-testid="prestige">Renaître avec les Étincelles</button>
        </article>
      </section>
      <section class="panel stats-panel" role="region" aria-label="Stats" data-testid="stats">
        <p class="eyebrow">Le carnet de l’atelier</p><h2>Rendement <span class="heading-mark" aria-hidden="true">01</span></h2>
        <dl class="details">
          <div><dt>Fer par clic</dt><dd data-testid="click-rate"></dd></div>
          <div><dt>Fer par seconde</dt><dd data-testid="iron-rate"></dd></div>
          <div><dt>Bois par seconde</dt><dd data-testid="wood-rate"></dd></div>
          <div><dt>Bonus de fer</dt><dd data-testid="sparkle-bonus"></dd></div>
          <div><dt>Chance de création chanceuse</dt><dd data-testid="lucky-chance"></dd></div>
          <div><dt>Plafond hors ligne</dt><dd data-testid="offline-cap"></dd></div>
          <div><dt>Or gagné à vie</dt><dd data-testid="lifetime-gold"></dd></div>
        </dl>
        <p class="hint">Dépensez vos Étincelles dans l’arbre de compétences pour obtenir des bonus permanents.</p>
      </section>
    </div>
    <dialog class="game-dialog" data-testid="upgrades-dialog" aria-labelledby="upgrades-title">
      <div class="dialog-heading"><div><p class="eyebrow">Votre atelier</p><h2 id="upgrades-title">Améliorations en or</h2></div>
        <button type="button" class="close-dialog" data-close="upgrades-dialog" aria-label="Fermer les améliorations">✕</button></div>
      <div class="upgrade-grid">
        <article class="upgrade">
          <h3><span aria-hidden="true">🔨</span> Marteau renforcé</h3><p>+1 fer de base par clic.</p>
          <p>Niveau <strong data-testid="click-level"></strong></p>
          <button type="button" data-testid="upgrade-click"></button>
        </article>
        <article class="upgrade">
          <h3><span aria-hidden="true">⛏️</span> Apprenti mineur</h3><p>+1 fer de base par seconde, même hors ligne.</p>
          <p>Niveau <strong data-testid="automation-level"></strong></p>
          <button type="button" data-testid="upgrade-automation"></button>
        </article>
        <article class="upgrade">
          <h3><span aria-hidden="true">🔥</span> Soufflet de forge</h3><p>Durée des nouvelles forges ×0,9 par niveau, jusqu’à 74,6 % de réduction. Sans effet sur l’objet en cours.</p>
          <p>Niveau <strong data-testid="forgeSpeed-level"></strong></p>
          <button type="button" data-testid="upgrade-forgeSpeed"></button>
        </article>
        <article class="upgrade">
          <h3><span aria-hidden="true">🪓</span> Bûcheron</h3><p>+1 bois par seconde et par niveau, même hors ligne.</p>
          <p>Niveau <strong data-testid="woodAutomation-level"></strong></p>
          <button type="button" data-testid="upgrade-woodAutomation"></button>
        </article>
        <article class="upgrade">
          <h3><span aria-hidden="true">💎</span> Qualité de forge</h3><p>+10 % de prix de vente par niveau, jusqu’à +100 %. Le bonus chanceux s’applique ensuite.</p>
          <p>Niveau <strong data-testid="quality-level"></strong></p>
          <button type="button" data-testid="upgrade-quality"></button>
        </article>
      </div>
    </dialog>
    <dialog class="game-dialog" data-testid="skills-dialog" aria-labelledby="skills-title">
      <div class="dialog-heading"><div><p class="eyebrow">Forge astrale</p><h2 id="skills-title">Compétences des Étincelles</h2></div>
        <button type="button" class="close-dialog" data-close="skills-dialog" aria-label="Fermer les compétences">✕</button></div>
        <div class="skill-tree" aria-label="Arbre de compétences">
          <p class="hint">Chaque niveau coûte 1 Étincelle et reste acquis après un prestige. Le Souffle éternel et la Main chanceuse requièrent le Marteau astral.</p>
          <div class="skill-tree-root">
          <div class="skill" data-testid="skill-root">
            <h4><span aria-hidden="true">🔨</span> Marteau astral</h4><p>+10 % de fer par clic et par seconde par niveau.</p>
            <p>Niveau <strong data-testid="skill-iron-level"></strong></p>
            <button type="button" data-testid="skill-iron"></button>
          </div>
          </div>
          <div class="skill-tree-branches">
          <div class="skill" data-testid="skill-branch-offline">
            <h4><span aria-hidden="true">⏳</span> Souffle éternel</h4><p>+30 minutes de progression hors ligne par niveau.</p>
            <p>Niveau <strong data-testid="skill-offline-level"></strong></p>
            <button type="button" data-testid="skill-offline"></button>
          </div>
          <div class="skill" data-testid="skill-branch-luck">
            <h4><span aria-hidden="true">🍀</span> Main chanceuse</h4><p>+5 points de chance par niveau, jusqu’à 100 %.</p>
            <p>Niveau <strong data-testid="skill-luck-level"></strong></p>
            <button type="button" data-testid="skill-luck"></button>
          </div>
          </div>
          <div class="skill">
            <h4><span aria-hidden="true">⚙️</span> Forge automatique</h4>
            <p>Débloque définitivement la fabrication en boucle, sans prérequis. Les anciens achats en or doivent être renouvelés avec une Étincelle.</p>
            <p data-testid="forgeAutomation-status" role="status" aria-live="polite"></p>
            <button type="button" data-testid="skill-forgeAutomation"></button>
          </div>
        </div>
    </dialog>
    <dialog class="game-dialog menu-dialog" data-testid="menu-dialog" aria-labelledby="menu-title">
      <div class="dialog-heading"><div><p class="eyebrow">Votre partie</p><h2 id="menu-title">Menu</h2></div>
        <button type="button" class="close-dialog" data-close="menu-dialog" aria-label="Fermer le menu">✕</button></div>
      <div class="menu-actions">
        <button type="button" data-testid="export-save">Exporter la partie en JSON</button>
        <label class="file-label" for="import-file">Importer une partie JSON</label>
        <input id="import-file" data-testid="import-file" type="file" accept=".json,application/json">
        <button type="button" class="danger" data-testid="reset-game">Recommencer à zéro</button>
      </div>
      <p class="hint">Importer ou recommencer remplace la partie actuelle après confirmation.</p>
      <p class="menu-error" role="alert" data-testid="menu-error" hidden></p>
    </dialog>
    <dialog class="game-dialog confirm-dialog" data-testid="confirm-dialog" aria-labelledby="confirm-title" aria-describedby="confirm-description">
      <h2 id="confirm-title" data-testid="confirm-title"></h2>
      <p id="confirm-description" data-testid="confirm-description"></p>
      <div class="confirm-actions">
        <button type="button" data-testid="confirm-cancel">Annuler</button>
        <button type="button" class="danger" data-testid="confirm-accept">Confirmer</button>
      </div>
    </dialog>
    <div class="save-status" role="status" aria-live="polite" data-testid="save-status">Sauvegarde automatique activée.</div>
    <div class="save-error" role="alert" data-testid="save-error" hidden></div>`;

  const get = (id) => root.querySelector(`[data-testid="${id}"]`);
  const elements = Object.fromEntries(
    [...root.querySelectorAll('[data-testid]')].map((element) => [element.dataset.testid, element]),
  );
  const text = (id, value) => {
    if (elements[id].textContent !== String(value)) elements[id].textContent = value;
  };
  let destroyed = false;
  let lastSaveAt = Date.now();
  let saveFailed = false;
  let importSequence = 0;
  let pendingConfirmation = null;
  let skillsNeedAttention = false;
  let sparkTimer = null;
  let saleTimer = null;
  let saleSummary = null;
  const collections = {
    iron: { amount: 0, timer: null },
    wood: { amount: 0, timer: null },
  };
  const listeners = [];

  function clearLuckySpark() {
    clearTimeout(sparkTimer);
    sparkTimer = null;
    elements['lucky-spark'].classList.remove('is-active');
  }

  function clearFeedback() {
    clearLuckySpark();
    clearTimeout(saleTimer);
    saleTimer = null;
    saleSummary = null;
    elements['sale-feedback'].hidden = true;
    elements.anvil.classList.remove('sale-impact');
    text('lucky-announcement', '');
    for (const [id, collection] of Object.entries(collections)) {
      clearTimeout(collection.timer);
      collection.timer = null;
      collection.amount = 0;
      elements[`${id}-feedback`].classList.remove('is-active');
    }
    elements.milestone.hidden = true;
    text('milestone-message', '');
  }

  function showCollection(id, amount) {
    const collection = collections[id];
    collection.amount += amount;
    text(`${id}-feedback`, `+${format.format(collection.amount)} ${id === 'iron' ? 'fer' : 'bois'}`);
    if (collection.timer !== null) return;
    elements[`${id}-feedback`].classList.add('is-active');
    collection.timer = setTimeout(() => {
      collection.amount = 0;
      collection.timer = null;
      elements[`${id}-feedback`].classList.remove('is-active');
    }, 800);
  }

  function showMilestone(message) {
    elements.milestone.hidden = false;
    text('milestone-message', message);
  }

  function showSales(sales) {
    if (!saleSummary) {
      saleSummary = { count: 0, gold: 0, luckyCount: 0, luckyGold: 0 };
      text('lucky-announcement', '');
    }
    for (const key of Object.keys(saleSummary)) saleSummary[key] += sales[key];
    const luckyText = saleSummary.luckyCount
      ? ` · Chanceux : +${format.format(saleSummary.luckyGold)} or` : '';
    text('sale-feedback', `+${format.format(saleSummary.gold)} or${luckyText}`);
    elements['sale-feedback'].hidden = false;
    if (sales.luckyCount && sparkTimer === null) {
      elements['lucky-spark'].classList.add('is-active');
      sparkTimer = setTimeout(clearLuckySpark, 1200);
    }
    if (saleTimer !== null) return;
    elements.anvil.classList.add('sale-impact');
    saleTimer = setTimeout(() => {
      if (saleSummary.luckyCount) {
        text('lucky-announcement', `Vente chanceuse : +${format.format(saleSummary.luckyGold)} or.`);
      }
      saleSummary = null;
      saleTimer = null;
      elements['sale-feedback'].hidden = true;
      elements.anvil.classList.remove('sale-impact');
    }, 1200);
  }

  function advanceClock() {
    const swordUnlocked = isRecipeUnlocked(state, 'sword');
    const armorUnlocked = isRecipeUnlocked(state, 'armor');
    tickEngine(state, showSales);
    if (!swordUnlocked && isRecipeUnlocked(state, 'sword')) {
      showMilestone('Épée débloquée ! Choisissez cette recette pour la fabriquer.');
    }
    if (!armorUnlocked && isRecipeUnlocked(state, 'armor')) {
      showMilestone('Armure débloquée ! Choisissez cette recette pour la fabriquer.');
    }
  }

  function listen(element, event, listener) {
    element.addEventListener(event, listener);
    listeners.push([element, event, listener]);
  }

  function showMenuError(message) {
    elements['menu-error'].hidden = false;
    text('menu-error', message);
  }

  function clearMenuError() {
    elements['menu-error'].hidden = true;
    text('menu-error', '');
  }

  function openDialog(id) {
    clearMenuError();
    elements[id].showModal();
  }

  function confirmAction(title, description, action, kind = '') {
    text('confirm-title', title);
    text('confirm-description', description);
    pendingConfirmation = { action, kind };
    elements['confirm-dialog'].showModal();
  }

  function replaceGame(nextState, message) {
    try {
      saveGame(nextState, storage);
    } catch (error) {
      showMenuError(`Impossible de remplacer la partie : ${error.message}. La partie actuelle est conservée.`);
      return;
    }
    state = nextState;
    clearFeedback();
    skillsNeedAttention = false;
    lastSaveAt = Date.now();
    saveFailed = false;
    elements['save-error'].hidden = true;
    clearMenuError();
    text('save-status', message);
    render();
  }

  function save() {
    try {
      saveGame(state, storage);
      lastSaveAt = Date.now();
      elements['save-error'].hidden = true;
      if (saveFailed) text('save-status', 'Sauvegarde de nouveau disponible.');
      saveFailed = false;
    } catch (error) {
      saveFailed = true;
      elements['save-error'].hidden = false;
      text('save-error', `Échec de sauvegarde : ${error.message}. Votre progression reste en mémoire, mais risque d’être perdue à la fermeture. Vérifiez le stockage du navigateur.`);
      text('save-status', 'Progression non sauvegardée.');
    }
  }

  function render() {
    elements.bellows.hidden = state.upgrades.forgeSpeedLevel <= 0;
    elements.miner.hidden = state.upgrades.automationLevel <= 0;
    elements.lumberjack.hidden = state.upgrades.woodAutomationLevel <= 0;
    elements.workshop.classList.toggle('is-forging', state.forge !== null);
    for (const id of ['iron', 'wood', 'gold']) text(id, format.format(Math.floor(state[id])));
    text('sparkles', format.format(state.sparkles));
    text('click-rate', format.format(getClickRate(state)));
    text('iron-rate', format.format(state.ironPerSecond));
    text('wood-rate', format.format(state.upgrades.woodAutomationLevel));
    text('sparkle-bonus', `+${format.format(state.skills.iron * 10)} %`);
    text('lucky-chance', `${format.format(getLuckyChance(state) * 100)} %`);
    text('offline-cap', `${format.format(getOfflineCap(state) / 3600)} h`);
    text('lifetime-gold', format.format(state.totalGoldEarned));
    for (const id of Object.keys(upgradeNames)) {
      const max = UPGRADE_MAX_LEVELS[id];
      text(`${id}-level`, max ? `${state.upgrades[`${id}Level`]} / ${max}` : state.upgrades[`${id}Level`]);
      const cost = getUpgradeCost(state, id);
      text(`upgrade-${id}`, cost === null ? 'Niveau maximum' : `Améliorer — ${format.format(cost)} or`);
      elements[`upgrade-${id}`].setAttribute('aria-label', cost === null
        ? `${upgradeNames[id]} : niveau maximum` : `${upgradeNames[id]} : améliorer au niveau ${state.upgrades[`${id}Level`] + 1} pour ${format.format(cost)} or`);
      elements[`upgrade-${id}`].disabled = cost === null || state.gold < cost;
    }
    const automatic = state.skills.forgeAutomation;
    text('forgeAutomation-status', automatic ? 'Débloquée définitivement. Choisissez une recette pour lancer la boucle.' : 'Pas encore débloquée');
    text('skill-forgeAutomation', automatic ? 'Déjà débloquée' : 'Débloquer — 1 Étincelle');
    elements['skill-forgeAutomation'].disabled = automatic || state.sparkles < 1;
    const canBuyUpgrade = Object.keys(upgradeNames).some((id) => {
      const cost = getUpgradeCost(state, id);
      return cost !== null && state.gold >= cost;
    });
    elements['upgrade-notice'].hidden = !canBuyUpgrade;
    elements['open-upgrades-shortcut'].hidden = !canBuyUpgrade;
    elements['open-upgrades'].classList.toggle('has-upgrade', canBuyUpgrade);
    text('forge-help', automatic
      ? 'Chaque objet consomme 1 bois au démarrage. Un clic lance la boucle tant que le fer et le bois suffisent ; un autre clic l’arrête après l’objet en cours. La vente est automatique ; une création chanceuse se vend 1,5 fois son prix.'
      : 'Chaque objet consomme 1 bois au démarrage. Un clic lance un seul objet, vendu automatiquement. Débloquez la forge automatique pour fabriquer en boucle. Une création chanceuse se vend 1,5 fois son prix.');
    for (const [id, recipe] of Object.entries(RECIPES)) {
      const active = state.forge !== null && state.forge.recipeId === id;
      const unlocked = isRecipeUnlocked(state, id);
      const requirement = RECIPE_REQUIREMENTS[id];
      text(`recipe-duration-${id}`, `${recipe.ironCost} fer · 1 bois · ${formatDuration.format(getForgeDuration(state, id))} s`);
      text(`recipe-value-${id}`, `Vente : ${format.format(getSaleValue(state, id))} or`);
      text(`recipe-requirement-${id}`, requirement
        ? `${unlocked ? 'Débloqué' : 'Verrouillé'} : ${Math.min(state.crafted[requirement.recipeId], requirement.count)} / ${requirement.count} ${requirement.recipeId === 'nail' ? 'clous' : 'épées'} fabriqués`
        : 'Disponible dès le départ');
      elements[`recipe-${id}`].disabled = state.forge !== null ? !active || !automatic : !unlocked || state.iron < recipe.ironCost || state.wood < 1;
      let blocked = '';
      if (!unlocked) {
        blocked = 'Recette verrouillée';
      } else if (state.forge !== null && (!active || !automatic)) {
        blocked = 'Forge occupée';
      } else if (state.forge === null) {
        const missing = [];
        if (state.iron < recipe.ironCost) missing.push(`${format.format(recipe.ironCost - Math.floor(state.iron))} fer`);
        if (state.wood < 1) missing.push('1 bois');
        if (missing.length) blocked = `Il manque : ${missing.join(' et ')}`;
      }
      text(`recipe-blocked-${id}`, blocked);
      elements[`recipe-${id}`].setAttribute('aria-pressed', String(active && Boolean(state.forge.repeat)));
    }
    const progress = elements['forge-progress'];
    if (state.forge) {
      const recipe = RECIPES[state.forge.recipeId];
      const duration = state.forge.durationSeconds ?? recipe.durationSeconds;
      progress.value = Math.max(0, Math.min(100, 100 * (1 - state.forge.remainingSeconds / duration)));
      const loopStatus = state.forge.repeat ? 'Boucle active tant que le fer et le bois suffisent'
        : automatic ? 'Boucle arrêtée : dernier objet en cours' : 'Fabrication unique';
      text('forge-status', `${names[state.forge.recipeId]} en cours — ${Math.ceil(state.forge.remainingSeconds)} s restantes. ${loopStatus}.`);
    } else {
      progress.value = 0;
      text('forge-status', automatic
        ? 'Enclume disponible. Choisissez une recette débloquée. La boucle s’arrête si le fer ou le bois manque.'
        : 'Enclume disponible. Choisissez une recette pour fabriquer un objet.');
    }
    if (state.lastSale) {
      const { recipeId, lucky, goldValue } = state.lastSale;
      text('last-sale', `Dernière vente : ${names[recipeId]}${lucky ? ' — création chanceuse !' : ''} — ${format.format(goldValue)} or.`);
    } else {
      text('last-sale', 'Aucune vente pour le moment.');
    }
    for (const id of Object.keys(skillNames)) {
      const locked = id !== 'iron' && state.skills.iron === 0;
      const maxed = id === 'luck' && state.skills.luck >= 18;
      text(`skill-${id}-level`, state.skills[id]);
      text(`skill-${id}`, maxed ? 'Niveau maximum' : locked ? 'Requiert Marteau astral niveau 1' : 'Améliorer — 1 Étincelle');
      elements[`skill-${id}`].setAttribute('aria-label', `${skillNames[id]} : ${elements[`skill-${id}`].textContent}`);
      elements[`skill-${id}`].disabled = locked || maxed || state.sparkles < 1;
    }
    const gain = getPrestigeGain(state);
    text('prestige-gain', format.format(gain));
    text('prestige-next', `Prochaine Étincelle : ${format.format(Math.floor(state.totalGoldEarned))} / ${format.format(getNextPrestigeThreshold(state))} or gagnés à vie.`);
    elements.prestige.disabled = gain <= 0;
    elements['open-skills'].classList.toggle('needs-attention', skillsNeedAttention);
    elements['skill-notice'].hidden = !skillsNeedAttention;
    if (pendingConfirmation?.kind === 'prestige' && elements['confirm-dialog'].open) {
      text('confirm-description', prestigeDescription(gain));
    }
  }

  function prestigeDescription(gain) {
    return `Vous gagnerez ${format.format(gain)} Étincelle(s). Le fer, le bois, l’or, la forge, les paliers et les améliorations normales seront remis à zéro. Vos Étincelles, vos compétences et votre or gagné à vie seront conservés.`;
  }

  function update(forceSave = false) {
    if (destroyed) return;
    const wasForging = state.forge !== null;
    advanceClock();
    render();
    if (forceSave || (wasForging && state.forge === null) || Date.now() - lastSaveAt >= 5000) save();
  }

  function bind(id, action) {
    const button = get(id);
    const listener = () => {
      if (destroyed) return;
      advanceClock();
      action();
      render();
      save();
    };
    listen(button, 'click', listener);
  }

  for (const [trigger, dialog] of [
    ['open-menu', 'menu-dialog'], ['open-upgrades', 'upgrades-dialog'],
    ['open-upgrades-shortcut', 'upgrades-dialog'], ['open-skills', 'skills-dialog'],
  ]) {
    listen(get(trigger), 'click', () => {
      openDialog(dialog);
      if (trigger === 'open-skills') {
        skillsNeedAttention = false;
        render();
      }
    });
  }
  for (const button of root.querySelectorAll('[data-close]')) {
    listen(button, 'click', () => get(button.dataset.close).close());
  }
  listen(elements['dismiss-milestone'], 'click', () => { elements.milestone.hidden = true; });
  listen(elements['menu-dialog'], 'close', () => {
    if (elements['menu-dialog'].open) return;
    importSequence += 1;
    elements['import-file'].value = '';
  });
  listen(elements['confirm-dialog'], 'close', () => {
    if (!elements['confirm-dialog'].open) pendingConfirmation = null;
  });
  listen(elements['confirm-cancel'], 'click', () => elements['confirm-dialog'].close());
  listen(elements['confirm-accept'], 'click', () => {
    const confirmation = pendingConfirmation;
    if (confirmation?.kind === 'prestige') {
      const shownGain = getPrestigeGain(state);
      advanceClock();
      const currentGain = getPrestigeGain(state);
      render();
      if (currentGain !== shownGain) {
        text('confirm-description', `${prestigeDescription(currentGain)} Le gain a changé : vérifiez-le avant de confirmer.`);
        return;
      }
    }
    pendingConfirmation = null;
    elements['confirm-dialog'].close();
    if (confirmation) confirmation.action();
  });
  listen(elements['reset-game'], 'click', () => {
    clearMenuError();
    importSequence += 1;
    confirmAction('Recommencer à zéro ?', 'Toute la progression, les Étincelles et les compétences seront définitivement remplacées.', () => {
      replaceGame(createInitialState(), 'Nouvelle partie sauvegardée.');
    });
  });
  listen(elements['export-save'], 'click', () => {
    clearMenuError();
    advanceClock();
    render();
    try {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = root.ownerDocument.createElement('a');
      link.href = url;
      link.download = 'forge-idle-sauvegarde.json';
      root.ownerDocument.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 0);
      }
    } catch (error) {
      showMenuError(`Impossible d’exporter la partie : ${error.message}.`);
    }
  });
  listen(elements['import-file'], 'change', (event) => {
    const file = event.target.files[0];
    if (!file) return;
    clearMenuError();
    const sequence = ++importSequence;
    const reader = new FileReader();
    reader.addEventListener('error', () => {
      if (!destroyed && sequence === importSequence) {
        showMenuError(`Impossible de lire le fichier : ${reader.error?.message || 'erreur de lecture'}.`);
      }
    });
    reader.addEventListener('load', () => {
      if (destroyed || sequence !== importSequence) return;
      const json = reader.result;
      try {
        parseGameSave(json);
      } catch (error) {
        showMenuError(`Sauvegarde invalide : ${error.message}. La partie actuelle est conservée.`);
        return;
      }
      confirmAction('Importer cette partie ?', `Le fichier « ${file.name} » remplacera votre partie actuelle. La progression hors ligne sera calculée.`, () => {
        try {
          const imported = loadGame({ getItem: () => json });
          replaceGame(imported, 'Partie importée et sauvegardée.');
        } catch (error) {
          showMenuError(`Impossible d’importer la partie : ${error.message}. La partie actuelle est conservée.`);
        }
      });
    });
    reader.readAsText(file);
    event.target.value = '';
  });
  bind('collect-iron', () => {
    const amount = getClickRate(state);
    collectIron(state);
    showCollection('iron', amount);
  });
  bind('collect-wood', () => {
    collectWood(state);
    showCollection('wood', 1);
  });
  for (const id of Object.keys(RECIPES)) bind(`recipe-${id}`, () => {
    if (state.forge && state.forge.recipeId === id) {
      setForgeRepeat(state, !state.forge.repeat);
    } else if (state.forge === null) {
      startForge(state, id, state.skills.forgeAutomation);
    }
  });
  for (const id of Object.keys(upgradeNames)) bind(`upgrade-${id}`, () => buyUpgrade(state, id));
  bind('skill-forgeAutomation', () => {
    if (buySkill(state, 'forgeAutomation')) {
      showMilestone('Forge automatique débloquée ! Choisissez une recette pour lancer la boucle.');
    }
  });
  for (const id of Object.keys(skillNames)) bind(`skill-${id}`, () => buySkill(state, id));
  listen(elements.prestige, 'click', () => {
    advanceClock();
    render();
    const gain = getPrestigeGain(state);
    if (gain <= 0) return;
    confirmAction('Confirmer le prestige ?', prestigeDescription(gain), () => {
      if (prestige(state)) {
        skillsNeedAttention = true;
        clearFeedback();
      }
      render();
      save();
    }, 'prestige');
  });
  render();
  const interval = setInterval(() => update(), 100);

  return {
    tick() { update(true); },
    destroy() {
      if (destroyed) return;
      update(true);
      destroyed = true;
      clearInterval(interval);
      importSequence += 1;
      clearFeedback();
      for (const [element, event, listener] of listeners) element.removeEventListener(event, listener);
    },
  };
}
