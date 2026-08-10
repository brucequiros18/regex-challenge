'use strict';

/* ============================================================

   Regex Challenge Game — game logic

   ============================================================ */

/**
 * Predefined pool of challenges.
 * `source` is the regex body (no slashes) used both to build the
 * RegExp and to render the syntax-highlighted display.
 * `flags` are the RegExp flags to apply.
 * `hint` is a plain-English description shown on request.
 */

const CHALLENGES = [
  {
    source: '^\\d{3}$',
    flags: '',
    hint: 'Exactly three digits, e.g. 482'
  },
  {
    source: '^[A-Z][a-z]{2,9}$',
    flags: '',
    hint: 'One capital letter followed by 2–9 lowercase letters, e.g. Regex'
  },
  {
    source: '^[a-z0-9_]{3,16}$',
    flags: '',
    hint: 'A username: 3–16 lowercase letters, digits or underscores'
  },
  {
    source: '^\\(\\d{3}\\) \\d{3}-\\d{4}$',
    flags: '',
    hint: 'A phone number formatted like (555) 123-4567'
  },
  {
    source: '^[\\w.+-]+@[\\w-]+\\.[a-zA-Z]{2,}$',
    flags: '',
    hint: 'A valid email address, e.g. player@example.com'
  },
  {
    source: '^#[0-9A-Fa-f]{6}$',
    flags: '',
    hint: 'A 6-digit hex color code, e.g. #1A2B3C'
  },
  {
    source: '^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$',
    flags: '',
    hint: 'A date formatted as YYYY-MM-DD, e.g. 2026-08-07'
  },
  {
    source: '^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).{8,}$',
    flags: '',
    hint: 'At least 8 characters, with a lowercase letter, an uppercase letter, and a digit'
  },
  {
    source: '^https?:\\/\\/[\\w.-]+\\.[a-z]{2,}(\\/\\S*)?$',
    flags: '',
    hint: 'A URL starting with http:// or https://'
  },
  {
    source: '^(0|[1-9]\\d*)$',
    flags: '',
    hint: 'A whole number with no leading zeros, unless it is just 0'
  }
];

const POINTS_PER_CORRECT = 10;
const POINTS_LOST_PER_SECOND = 1;
const MIN_ROUND_SCORE = 0;
const MAX_COMBO = 5;

/* ---------- levels (each draws a themed deck from CHALLENGES) ---------- */

const LEVELS = [
  {
    id: 'warmup',
    name: '01_warmup.regex',
    title: 'Warm-up',
    description: 'Simple anchors and counts',
    difficulty: 2,
    indices: [0, 1, 2]
  },
  {
    id: 'formats',
    name: '02_formats.regex',
    title: 'Formats',
    description: 'Phone, email, hex, and dates',
    difficulty: 4,
    indices: [3, 4, 5, 6]
  },
  {
    id: 'pro',
    name: '03_pro.regex',
    title: 'Pro',
    description: 'Lookaheads, alternation, URLs',
    difficulty: 6,
    indices: [7, 8, 9]
  }
];

/* ---------- state ---------- */

let currentLevel = null;
let sessionBest = {}; // levelId -> best score this session
let deck = [];
let currentIndex = 0;
let score = 0;
let correctCount = 0;
let challengeStartedAt = 0;
let liveTimerId = null;
let awaitingNext = false; // true while a "Correct!" transition is in flight
let lowAnnounced = false; // per-round: announced low-points to screen readers once
let solveTimes = [];      // seconds per correctly answered round
let advanceTimerId = null;
let wrongStreak = 0;      // consecutive misses — drives the sound-effect ladder
let combo = 0;            // consecutive correct answers — drives the point multiplier
let comboMax = 0;         // best combo reached this level

/* ---------- element refs ---------- */

const screens = {
  welcome: document.getElementById('screen-welcome'),
  levels: document.getElementById('screen-levels'),
  game: document.getElementById('screen-game'),
  end: document.getElementById('screen-end')
};

const el = {
  btnStart: document.getElementById('btn-start'),
  btnBackStart: document.getElementById('btn-back-start'),
  btnLevels: document.getElementById('btn-levels'),
  btnExitLevel: document.getElementById('btn-exit-level'),
  levelList: document.getElementById('level-list'),
  btnHint: document.getElementById('btn-hint'),
  btnSkip: document.getElementById('btn-skip'),
  btnRestart: document.getElementById('btn-restart'),
  form: document.getElementById('answer-form'),
  input: document.getElementById('answer-input'),
  feedback: document.getElementById('feedback'),
  hintText: document.getElementById('hint-text'),
  regexDisplay: document.getElementById('regex-display'),
  roundCurrent: document.getElementById('round-current'),
  roundTotal: document.getElementById('round-total'),
  scoreValue: document.getElementById('score-value'),
  comboValue: document.getElementById('combo-value'),
  livePoints: document.getElementById('live-points'),
  finalScore: document.getElementById('final-score'),
  finalSummary: document.getElementById('final-summary'),
  finalRank: document.getElementById('final-rank'),
  answerRow: document.querySelector('.answer-row'),
  timerAnnounce: document.getElementById('timer-announce'),
  patternAnnounce: document.getElementById('pattern-announce')
};

/* ---------- utilities ---------- */

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Fisher–Yates shuffle, returns a new array. */
function shuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Renders a regex source string as syntax-highlighted markup:
 * anchors, escapes (\d \w \s ...), character classes, quantifiers,
 * and groups each get their own token color. Anything left over is
 * treated as a literal character.
 */
function highlightRegex(source) {
  const tokenPattern = /(\\[dDwWsSbB])|(\[[^\]]*\])|(\{[0-9,]+\})|(\(\?[:=!]|\(|\))|([\^$])|([+*?|])/g;

  let html = '';
  let lastIndex = 0;
  let match;

  while ((match = tokenPattern.exec(source)) !== null) {
    html += escapeHtml(source.slice(lastIndex, match.index));

    const token = match[0];
    let cls = 'tok-lit';
    if (match[1]) cls = 'tok-escape';
    else if (match[2]) cls = 'tok-class';
    else if (match[3]) cls = 'tok-quant';
    else if (match[4]) cls = 'tok-group';
    else if (match[5]) cls = 'tok-anchor';
    else if (match[6]) cls = 'tok-quant';

    html += `<span class="${cls}">${escapeHtml(token)}</span>`;
    lastIndex = tokenPattern.lastIndex;
  }

  html += escapeHtml(source.slice(lastIndex));
  return `<span class="tok-lit">/</span>${html}<span class="tok-lit">/</span>`;
}

function showScreen(name) {
  const titles = {
    welcome: 'Regex Challenge — start',
    levels: 'Regex Challenge — levels',
    game: currentLevel ? `Regex Challenge — ${currentLevel.title}` : 'Regex Challenge',
    end: 'Regex Challenge — results'
  };
  document.title = titles[name] || 'Regex Challenge Game';
  Object.entries(screens).forEach(([key, node]) => {
    if (key === name) {
      node.hidden = false;
      node.classList.add('is-active');
    } else {
      node.hidden = true;
      node.classList.remove('is-active');
    }
  });
}

function secondsSince(timestamp) {
  return Math.floor((Date.now() - timestamp) / 1000);
}

/**
 * Builds a RegExp that matches any prefix of a valid answer:
 * strips the trailing `$` anchor so partial input can earn the
 * "on track" glow without triggering a false verdict.
 */
function prefixRegex(source, flags) {
  const body = source.replace(/\$$/, '');
  if (body === '^') return null;
  return new RegExp(body, flags);
}

function onAnswerInput() {
  const challenge = deck[currentIndex];
  const value = el.input.value;
  if (!challenge || value === '') {
    el.answerRow.classList.remove('is-on-track');
    return;
  }
  const prefix = prefixRegex(challenge.source, challenge.flags);
  const onTrack = prefix ? prefix.test(value) : false;
  el.answerRow.classList.toggle('is-on-track', onTrack);
}

/* ---------- live "points if you answer now" ticker ---------- */

function multiplier() {
  return Math.min(combo + 1, MAX_COMBO);
}

function updateComboUI(pop) {
  const mult = multiplier();
  el.comboValue.textContent = `x${mult}`;
  el.comboValue.classList.toggle('is-combo', mult >= 2);
  if (pop) {
    el.comboValue.classList.remove('is-pop');
    void el.comboValue.offsetWidth; // restart the pop animation
    el.comboValue.classList.add('is-pop');
  }
}

function resetCombo() {
  combo = 0;
  updateComboUI(false);
}

function startLiveTimer() {
  stopLiveTimer();
  updateLivePoints();
  liveTimerId = setInterval(updateLivePoints, 250);
}

function stopLiveTimer() {
  if (liveTimerId !== null) {
    clearInterval(liveTimerId);
    liveTimerId = null;
  }
}

function updateLivePoints() {
  const elapsed = secondsSince(challengeStartedAt);
  const potential = Math.max(POINTS_PER_CORRECT - elapsed * POINTS_LOST_PER_SECOND, MIN_ROUND_SCORE) * multiplier();
  el.livePoints.textContent = `+${potential}`;
  el.livePoints.classList.toggle('is-low', potential <= 3);
  if (potential <= 3 && !lowAnnounced) {
    lowAnnounced = true;
    el.timerAnnounce.textContent = `Clock running low — ${potential} point${potential === 1 ? '' : 's'} left on this pattern`;
  }
}

/* ---------- levels ---------- */

function renderLevels() {
  el.levelList.innerHTML = '';
  LEVELS.forEach((level) => {
    const best = sessionBest[level.id];
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'level-row';

    const main = document.createElement('span');
    main.className = 'level-row__main';

    const title = document.createElement('span');
    title.className = 'level-row__title';
    title.textContent = level.title;

    const desc = document.createElement('span');
    desc.className = 'level-row__desc';
    desc.textContent = level.description;

    main.append(title, desc);

    const count = document.createElement('span');
    count.className = 'level-row__count';
    count.textContent = `${level.indices.length} rounds`;

    const bestChip = document.createElement('span');
    bestChip.className = 'level-best';
    bestChip.textContent = best !== undefined ? `Best: ${best}` : '';

    row.setAttribute(
      'aria-label',
      `${level.title}: ${level.description}, ${level.indices.length} rounds${best !== undefined ? `, best score ${best}` : ''}`
    );

    row.append(main, count);
    if (best !== undefined) row.append(bestChip);
    row.addEventListener('click', () => startLevel(level.id));
    el.levelList.appendChild(row);
  });
}

function showLevels() {
  leaveGame();
  renderLevels();
  showScreen('levels');
  const first = el.levelList.querySelector('.level-row');
  if (first) first.focus();
}

function startLevel(levelId) {
  leaveGame();
  currentLevel = LEVELS.find((l) => l.id === levelId);
  if (!currentLevel) return;
  deck = shuffle(currentLevel.indices.map((i) => CHALLENGES[i]));
  currentIndex = 0;
  score = 0;
  correctCount = 0;
  solveTimes = [];
  wrongStreak = 0;
  combo = 0;
  comboMax = 0;
  updateComboUI(false);
  el.roundTotal.textContent = String(deck.length);
  el.scoreValue.textContent = '0';
  el.scoreValue.classList.remove('is-pop');
  showScreen('game');
  loadChallenge();
  Sound.musicStart();
}

function startGame() {
  showLevels();
}

function loadChallenge() {
  if (currentIndex >= deck.length) {
    endGame();
    return;
  }

  awaitingNext = false;
  const challenge = deck[currentIndex];

  el.roundCurrent.textContent = String(currentIndex + 1);
  el.regexDisplay.innerHTML = highlightRegex(challenge.source);
  el.patternAnnounce.textContent = `Level ${currentLevel ? currentLevel.title : ''}. Pattern: ${challenge.source}. Type a string that matches it.`;
  el.hintText.textContent = challenge.hint;
  el.hintText.hidden = true;
  el.btnHint.setAttribute('aria-expanded', 'false');
  el.btnHint.textContent = 'Hint';

  el.feedback.textContent = '';
  el.feedback.className = 'feedback';
  el.input.value = '';
  el.input.readOnly = false;
  el.input.classList.remove('is-locked');
  el.answerRow.classList.remove('is-locked', 'is-on-track');
  el.input.focus();

  lowAnnounced = false;
  challengeStartedAt = Date.now();
  startLiveTimer();
}

function submitAnswer(event) {
  event.preventDefault();
  if (awaitingNext) {
    return;
  }

  const challenge = deck[currentIndex];
  const value = el.input.value;

  const regex = new RegExp(challenge.source, challenge.flags);

  // Guard against a blank submission, unless the pattern genuinely
  // accepts an empty string (none in the default deck do).
  if (value === '' && !regex.test(value)) {
    showFeedback(false, 'Type something first.');
    return;
  }

  const isMatch = regex.test(value);

  if (isMatch) {
    const elapsed = secondsSince(challengeStartedAt);
    const mult = multiplier();
    const earned = Math.max(POINTS_PER_CORRECT - elapsed * POINTS_LOST_PER_SECOND, MIN_ROUND_SCORE) * mult;
    score += earned;
    correctCount += 1;
    solveTimes.push(elapsed);
    wrongStreak = 0;
    combo += 1;
    if (combo > comboMax) comboMax = combo;
    el.scoreValue.textContent = String(score);

    stopLiveTimer();
    showFeedback(true, mult > 1 ? `Correct! +${earned} points (x${mult})` : `Correct! +${earned} points`);
    Sound.stopWrong();
    Sound.playCorrect(mult);
    updateComboUI(true);

    el.scoreValue.classList.remove('is-pop');
    void el.scoreValue.offsetWidth; // restart the pop animation
    el.scoreValue.classList.add('is-pop');

    const gamePanel = document.querySelector('#screen-game .panel');
    gamePanel.classList.remove('is-correct-pulse');
    void gamePanel.offsetWidth;
    gamePanel.classList.add('is-correct-pulse');

    advanceAfterDelay();
  } else {
    showFeedback(false, `Not quite — ${challenge.hint}`);
    wrongStreak += 1;
    if (combo > 0) resetCombo();
    Sound.playWrong(wrongStreak);
    revealHint(true);
    el.answerRow.classList.add('shake');
    el.answerRow.addEventListener('animationend', () => {
      el.answerRow.classList.remove('shake');
    }, { once: true });
  }
}

function showFeedback(isCorrect, message) {
  el.feedback.textContent = message;
  el.feedback.className = `feedback ${isCorrect ? 'is-correct' : 'is-incorrect'}`;
}

function advanceAfterDelay() {
  awaitingNext = true;
  el.input.readOnly = true;
  el.input.classList.add('is-locked');
  el.answerRow.classList.add('is-locked');
  clearTimeout(advanceTimerId);
  advanceTimerId = setTimeout(() => {
    currentIndex += 1;
    loadChallenge();
  }, 850);
}

function leaveGame() {
  clearTimeout(advanceTimerId);
  stopLiveTimer();
  Sound.stopWrong();
  Sound.musicStop();
}

function skipChallenge() {
  if (awaitingNext) return;
  stopLiveTimer();
  wrongStreak = 0;
  if (combo > 0) resetCombo();
  Sound.stopWrong();
  showFeedback(false, 'Skipped — no points awarded.');
  advanceAfterDelay();
}

function setHint(open) {
  el.hintText.hidden = !open;
  el.btnHint.setAttribute('aria-expanded', String(open));
  el.btnHint.textContent = open ? 'Hide hint' : 'Hint';
}

function revealHint(open) {
  setHint(open);
}

function toggleHint() {
  setHint(el.hintText.hidden);
}

function endGame() {
  stopLiveTimer();
  Sound.musicStop();
  const total = deck.length;
  const accuracy = total === 0 ? 0 : Math.round((correctCount / total) * 100);
  const fastest = solveTimes.length ? Math.min(...solveTimes) : null;

  if (currentLevel) {
    const prev = sessionBest[currentLevel.id];
    if (prev === undefined || score > prev) sessionBest[currentLevel.id] = score;
  }

  el.finalScore.textContent = String(score);
  const fastestNote = fastest !== null ? ` · fastest solve ${fastest}s` : '';
  const comboNote = comboMax >= 2 ? ` · best combo x${Math.min(comboMax, MAX_COMBO)}` : '';
  const levelNote = currentLevel ? ` in ${currentLevel.title}` : '';
  el.finalSummary.textContent = `${correctCount} of ${total} patterns matched · ${accuracy}% accuracy${fastestNote}${comboNote}`;
  el.finalRank.textContent = rankFor(score, total) + levelNote;

  showScreen('end');
  Sound.playEnd();
  el.btnRestart.focus();
}

function rankFor(finalScore, total) {
  const maxPossible = total * POINTS_PER_CORRECT;
  const ratio = maxPossible === 0 ? 0 : finalScore / maxPossible;
  if (ratio >= 0.9) return 'Rank: regex wizard';
  if (ratio >= 0.7) return 'Rank: pattern pro';
  if (ratio >= 0.4) return 'Rank: getting there';
  return 'Rank: keep practicing';
}

/* ---------- events ---------- */

el.btnStart.addEventListener('click', startGame);
el.btnRestart.addEventListener('click', () => {
  if (currentLevel) startLevel(currentLevel.id);
});
el.btnLevels.addEventListener('click', showLevels);
el.btnBackStart.addEventListener('click', () => {
  leaveGame();
  showScreen('welcome');
  el.btnStart.focus();
});
el.btnExitLevel.addEventListener('click', showLevels);
el.btnHint.addEventListener('click', toggleHint);
el.btnSkip.addEventListener('click', skipChallenge);
el.form.addEventListener('submit', submitAnswer);

el.input.addEventListener('input', onAnswerInput);
el.input.addEventListener('keydown', (event) => {
  if (event.key === '?' && el.input.value === '') {
    event.preventDefault();
    toggleHint();
  }
});
