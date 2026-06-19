/**
 * script.js — Guess My Number
 * ============================================================
 * Architecture :
 *  1. CONFIG          — Paramètres immuables des niveaux
 *  2. STATE           — État courant de la partie
 *  3. DOM SELECTORS   — Références aux éléments HTML
 *  4. CORE LOGIC      — Génération du nombre, validation, score
 *  5. UI UPDATERS     — Mise à jour visuelle (barre, feedback…)
 *  6. EVENT HANDLERS  — Écoute des interactions utilisateur
 *  7. INIT            — Démarrage de l'application
 * ============================================================
 */

'use strict';

/* ============================================================
   1. CONFIG — Définition des niveaux de difficulté
   ============================================================ */
const LEVELS = {
  easy: {
    label:       'Facile',
    min:         1,
    max:         10,
    maxAttempts: 10,
    colorClass:  'easy',
  },
  medium: {
    label:       'Moyen',
    min:         1,
    max:         50,
    maxAttempts: 7,
    colorClass:  'medium',
  },
  hard: {
    label:       'Difficile',
    min:         1,
    max:         100,
    maxAttempts: 5,
    colorClass:  'hard',
  },
};

const STORAGE_KEY = 'guessMyNumber_highScore';

/* ============================================================
   2. STATE — Variables de la partie en cours
   ============================================================ */
let state = {
  level:          null,   // clé du niveau (ex: 'easy')
  secretNumber:   null,   // nombre secret généré
  attemptsLeft:   0,      // tentatives restantes
  maxAttempts:    0,      // max selon niveau
  gameOver:       false,  // true quand partie terminée
  history:        [],     // tableau d'essais [{value, result}]
  highScore:      0,      // meilleur score en localStorage
};

/* ============================================================
   3. DOM SELECTORS
   ============================================================ */
const $ = (id) => document.getElementById(id);

const screens = {
  level: $('screen-level'),
  game:  $('screen-game'),
};

const dom = {
  // Niveau screen
  globalHighscoreBanner: $('global-highscore-banner'),
  globalHighscoreValue:  $('global-highscore-value'),
  btnEasy:               $('btn-easy'),
  btnMedium:             $('btn-medium'),
  btnHard:               $('btn-hard'),

  // Game screen
  btnBack:         $('btn-back'),
  currentLevelTag: $('current-level-tag'),
  currentRangeTag: $('current-range-tag'),
  miniHighscore:   $('mini-highscore'),
  secretRangeHint: $('secret-range-hint'),

  attemptsBar:     $('attempts-bar'),
  attemptsLeft:    $('attempts-left'),
  attemptsPlural:  $('attempts-plural'),
  attemptsPlural2: $('attempts-plural2'),

  guessInput:   $('guess-input'),
  btnSubmit:    $('btn-submit'),
  inputError:   $('input-error'),

  feedbackMessage: $('feedback-message'),

  resultOverlay:  $('result-overlay'),
  resultEmoji:    $('result-emoji'),
  resultTitle:    $('result-title'),
  resultSubtitle: $('result-subtitle'),
  resultScore:    $('result-score'),
  btnReplay:      $('btn-replay'),

  historyList:  $('history-list'),
  gameCard:     document.querySelector('.game-card'),
};

/* ============================================================
   4. CORE LOGIC
   ============================================================ */

/**
 * Génère un entier aléatoire entre min et max (inclus).
 */
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Calcule le score final selon les tentatives restantes et le niveau.
 * Formule : (attemptsLeft / maxAttempts) × 100, arrondi à l'entier.
 */
function computeScore(attemptsLeft, maxAttempts) {
  return Math.round((attemptsLeft / maxAttempts) * 100);
}

/**
 * Charge le meilleur score depuis localStorage.
 */
function loadHighScore() {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw !== null ? parseInt(raw, 10) : 0;
}

/**
 * Sauvegarde le meilleur score dans localStorage si amélioration.
 * Retourne true si un nouveau record a été établi.
 */
function saveHighScore(score) {
  if (score > state.highScore) {
    state.highScore = score;
    localStorage.setItem(STORAGE_KEY, String(score));
    return true;
  }
  return false;
}

/**
 * Valide la saisie du joueur.
 * Retourne { valid: bool, value: number|null, error: string }
 */
function validateInput(raw, min, max) {
  const trimmed = raw.trim();

  if (trimmed === '') {
    return { valid: false, value: null, error: 'Veuillez entrer un nombre.' };
  }

  const num = Number(trimmed);

  if (!Number.isInteger(num)) {
    return { valid: false, value: null, error: 'Entrez un nombre entier valide.' };
  }

  if (num < min || num > max) {
    return { valid: false, value: null, error: `Le nombre doit être entre ${min} et ${max}.` };
  }

  return { valid: true, value: num, error: '' };
}

/**
 * Traite un essai du joueur.
 */
function processGuess(guessedValue) {
  if (state.gameOver) return;

  const { level, secretNumber, attemptsLeft } = state;
  const cfg = LEVELS[level];

  state.attemptsLeft -= 1;
  let result; // 'correct' | 'too-big' | 'too-small'

  if (guessedValue === secretNumber) {
    result = 'correct';
  } else if (guessedValue > secretNumber) {
    result = 'too-big';
  } else {
    result = 'too-small';
  }

  // Enregistrer dans l'historique
  state.history.push({ value: guessedValue, result });

  // Mise à jour UI
  updateAttemptsDisplay();
  updateFeedback(result, guessedValue);
  renderHistory();

  if (result === 'correct') {
    const score = computeScore(state.attemptsLeft, state.maxAttempts);
    const isNewRecord = saveHighScore(score);
    endGame(true, score, isNewRecord);
  } else if (state.attemptsLeft <= 0) {
    endGame(false, 0, false);
  }
}

/* ============================================================
   5. UI UPDATERS
   ============================================================ */

/**
 * Affiche l'écran souhaité, masque les autres.
 */
function showScreen(name) {
  Object.entries(screens).forEach(([key, el]) => {
    el.classList.toggle('active', key === name);
  });
}

/**
 * Met à jour la barre de progression et le compteur de tentatives.
 */
function updateAttemptsDisplay() {
  const { attemptsLeft, maxAttempts } = state;
  const ratio = attemptsLeft / maxAttempts;

  // Barre
  dom.attemptsBar.style.width = `${ratio * 100}%`;
  dom.attemptsBar.classList.remove('bar-warning', 'bar-danger');
  if (ratio <= 0.25) {
    dom.attemptsBar.classList.add('bar-danger');
  } else if (ratio <= 0.5) {
    dom.attemptsBar.classList.add('bar-warning');
  }

  // Texte
  dom.attemptsLeft.textContent = attemptsLeft;
  const plural = attemptsLeft > 1 ? 's' : '';
  dom.attemptsPlural.textContent  = plural;
  dom.attemptsPlural2.textContent = plural;
}

/**
 * Affiche le message de feedback selon le résultat de l'essai.
 */
function updateFeedback(result, guessedValue) {
  const msg = dom.feedbackMessage;

  // Retrait des classes précédentes
  msg.classList.remove('visible', 'too-big', 'too-small', 'correct');

  // Forcer un reflow pour relancer la transition
  void msg.offsetWidth;

  let icon = '';
  let text = '';

  if (result === 'too-big') {
    icon = '↓';
    text = `${guessedValue} — Trop grand !`;
    msg.classList.add('too-big');
  } else if (result === 'too-small') {
    icon = '↑';
    text = `${guessedValue} — Trop petit !`;
    msg.classList.add('too-small');
  } else {
    icon = '✓';
    text = `${guessedValue} — Correct !`;
    msg.classList.add('correct');
  }

  msg.textContent = `${icon}  ${text}`;
  msg.classList.add('visible');
}

/**
 * Affiche le panneau de fin de partie (victoire ou défaite).
 */
function endGame(won, score, isNewRecord) {
  state.gameOver = true;

  // Désactiver la saisie
  dom.guessInput.disabled = true;
  dom.btnSubmit.disabled  = true;

  // Glow sur la carte
  dom.gameCard.classList.remove('state-win', 'state-lose');
  dom.gameCard.classList.add(won ? 'state-win' : 'state-lose');

  // Remplir le panneau résultat
  if (won) {
    dom.resultEmoji.textContent   = '✓';
    dom.resultTitle.textContent   = 'Félicitations !';
    dom.resultTitle.className     = 'result-title win';
    dom.resultSubtitle.textContent = `Vous avez trouvé le nombre secret en ${state.maxAttempts - state.attemptsLeft} essai${state.maxAttempts - state.attemptsLeft > 1 ? 's' : ''}.`;
    const recordText = isNewRecord ? ' 🏆 Nouveau record !' : '';
    dom.resultScore.textContent   = `Score : ${score} pts${recordText}`;
    launchConfetti();
  } else {
    dom.resultEmoji.textContent   = '✕';
    dom.resultTitle.textContent   = 'Partie perdue !';
    dom.resultTitle.className     = 'result-title lose';
    dom.resultSubtitle.textContent = `Le nombre secret était ${state.secretNumber}.`;
    dom.resultScore.textContent   = 'Score : 0 pts';
  }

  // Mettre à jour l'affichage du meilleur score
  updateHighScoreDisplay();

  // Afficher l'overlay
  setTimeout(() => {
    dom.resultOverlay.classList.add('visible');
  }, won ? 300 : 100);
}

/**
 * Met à jour les deux zones d'affichage du meilleur score.
 */
function updateHighScoreDisplay() {
  const display = state.highScore > 0 ? `${state.highScore} pts` : '—';
  dom.globalHighscoreValue.textContent = display;
  dom.miniHighscore.textContent        = display;
}

/**
 * Affiche l'historique des essais en bas de l'écran de jeu.
 */
function renderHistory() {
  dom.historyList.innerHTML = '';

  if (state.history.length === 0) {
    const empty = document.createElement('span');
    empty.className   = 'history-empty';
    empty.textContent = 'Aucun essai pour l\'instant…';
    dom.historyList.appendChild(empty);
    return;
  }

  state.history.forEach(({ value, result }, index) => {
    const chip = document.createElement('div');
    chip.className  = `history-chip chip-${result}`;
    chip.setAttribute('role', 'listitem');
    chip.setAttribute('aria-label', `Essai ${index + 1} : ${value}`);

    const icon = result === 'correct' ? '✓' : result === 'too-big' ? '↓' : '↑';
    chip.textContent = `${icon} ${value}`;

    // Délai d'animation progressif
    chip.style.animationDelay = `${index * 0.04}s`;
    dom.historyList.appendChild(chip);
  });
}

/**
 * Lance des particules de confettis colorées en cas de victoire.
 */
function launchConfetti() {
  const colors = ['#000000', '#333333', '#666666', '#999999', '#cccccc'];
  const count  = 60;

  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.classList.add('confetti-particle');
    el.style.setProperty('--fall-duration', `${1 + Math.random() * 1}s`);
    el.style.setProperty('--fall-delay',    `${Math.random() * 0.6}s`);
    el.style.left            = `${Math.random() * 100}vw`;
    el.style.top             = `-10px`;
    el.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    el.style.transform       = `rotate(${Math.random() * 360}deg)`;
    el.style.width           = `${6 + Math.random() * 8}px`;
    el.style.height          = `${6 + Math.random() * 8}px`;
    document.body.appendChild(el);

    // Nettoyage après la fin de l'animation
    el.addEventListener('animationend', () => el.remove());
  }
}

/* ============================================================
   6. EVENT HANDLERS
   ============================================================ */

/**
 * Démarre une nouvelle partie avec le niveau donné.
 */
function startGame(levelKey) {
  const cfg = LEVELS[levelKey];

  // Réinitialiser l'état
  state.level        = levelKey;
  state.secretNumber = randomInt(cfg.min, cfg.max);
  state.attemptsLeft = cfg.maxAttempts;
  state.maxAttempts  = cfg.maxAttempts;
  state.gameOver     = false;
  state.history      = [];

  // --- Debug (à retirer avant remise) ---
  // console.log('[DEBUG] Nombre secret :', state.secretNumber);

  // Mettre à jour l'interface du jeu
  dom.currentLevelTag.textContent = cfg.label;
  dom.currentLevelTag.className = `level-tag tag-${levelKey}`;
  dom.currentRangeTag.textContent = `${cfg.min} – ${cfg.max}`;
  dom.secretRangeHint.innerHTML   = `entre <strong>${cfg.min}</strong> et <strong>${cfg.max}</strong>`;
  dom.guessInput.min              = String(cfg.min);
  dom.guessInput.max              = String(cfg.max);
  dom.guessInput.placeholder      = `Entre ${cfg.min} et ${cfg.max}…`;
  dom.guessInput.value            = '';
  dom.guessInput.disabled         = false;
  dom.btnSubmit.disabled          = false;

  // Réinitialiser le feedback
  dom.feedbackMessage.classList.remove('visible', 'too-big', 'too-small', 'correct');
  dom.feedbackMessage.textContent = '';

  // Réinitialiser l'erreur
  dom.inputError.textContent = '';

  // Réinitialiser le résultat
  dom.resultOverlay.classList.remove('visible');
  dom.gameCard.classList.remove('state-win', 'state-lose');

  // Barre d'essais
  updateAttemptsDisplay();

  // Historique vide
  renderHistory();

  // Meilleur score
  updateHighScoreDisplay();

  // Basculer sur l'écran de jeu
  showScreen('game');

  // Focus sur l'input
  setTimeout(() => dom.guessInput.focus(), 400);
}

/**
 * Relancer une partie dans le même niveau.
 */
function replayGame() {
  if (state.level) {
    startGame(state.level);
  }
}

/**
 * Gérer la soumission d'un essai.
 */
function handleSubmit() {
  if (state.gameOver) return;

  const cfg = LEVELS[state.level];
  const { valid, value, error } = validateInput(
    dom.guessInput.value,
    cfg.min,
    cfg.max,
  );

  if (!valid) {
    dom.inputError.textContent = error;
    // Shake de l'input
    dom.guessInput.classList.remove('shake');
    void dom.guessInput.offsetWidth; // reflow
    dom.guessInput.classList.add('shake');
    dom.guessInput.addEventListener('animationend', () => {
      dom.guessInput.classList.remove('shake');
    }, { once: true });
    return;
  }

  // Effacer l'erreur
  dom.inputError.textContent = '';

  // Vider l'input et traiter
  dom.guessInput.value = '';
  processGuess(value);

  // Remettre le focus sur l'input si la partie continue
  if (!state.gameOver) {
    dom.guessInput.focus();
  }
}

/* ============================================================
   7. INIT — Attachement des écouteurs & démarrage
   ============================================================ */
function init() {
  // Charger le meilleur score
  state.highScore = loadHighScore();
  updateHighScoreDisplay();

  // Boutons de sélection de niveau
  dom.btnEasy.addEventListener('click', () => startGame('easy'));
  dom.btnMedium.addEventListener('click', () => startGame('medium'));
  dom.btnHard.addEventListener('click', () => startGame('hard'));

  // Bouton retour
  dom.btnBack.addEventListener('click', () => showScreen('level'));

  // Validation par bouton
  dom.btnSubmit.addEventListener('click', handleSubmit);

  // Validation par la touche Entrée
  dom.guessInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleSubmit();
  });

  // Effacer l'erreur dès que l'utilisateur tape
  dom.guessInput.addEventListener('input', () => {
    dom.inputError.textContent = '';
  });

  // Rejouer
  dom.btnReplay.addEventListener('click', replayGame);

  // Afficher l'écran de sélection de niveau au démarrage
  showScreen('level');
}

// Point d'entrée
document.addEventListener('DOMContentLoaded', init);
