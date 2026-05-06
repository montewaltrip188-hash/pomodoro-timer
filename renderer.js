// ===== Configuration =====
const WORK_MIN = 25;
const SHORT_BREAK_MIN = 5;
const LONG_BREAK_MIN = 15;
const ROUNDS = 4;
const CIRCUMFERENCE = 2 * Math.PI * 88; // matches SVG r=88

// ===== DOM Elements =====
const $phaseTitle = document.getElementById('phase-title');
const $roundInfo = document.getElementById('round-info');
const $ringProgress = document.getElementById('ring-progress');
const $timerDisplay = document.getElementById('timer-display');
const $phaseHint = document.getElementById('phase-hint');
const $btnStart = document.getElementById('btn-start');
const $btnReset = document.getElementById('btn-reset');
const $btnSkip = document.getElementById('btn-skip');
const $dots = document.getElementById('dots');

// ===== State =====
let phase = 'work';        // 'work' | 'short_break' | 'long_break'
let currentRound = 1;
let totalTime = WORK_MIN * 60;
let timeLeft = totalTime;
let running = false;
let timerInterval = null;

// ===== Audio (lazy-init) =====
let audioCtx = null;

function playSound() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const notes = [800, 1000, 800, 1000, 800, 1000];
  notes.forEach((freq, i) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.value = freq;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.15, audioCtx.currentTime + i * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + i * 0.25 + 0.24);
    osc.start(audioCtx.currentTime + i * 0.25);
    osc.stop(audioCtx.currentTime + i * 0.25 + 0.25);
  });
}

// ===== Title bar buttons =====
document.getElementById('btn-minimize').addEventListener('click', () => {
  window.electronAPI.minimize();
});
document.getElementById('btn-close').addEventListener('click', () => {
  window.electronAPI.close();
});

// ===== Rendering =====
function formatTime(mins, secs) {
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function updateTimer() {
  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;
  const formatted = formatTime(mins, secs);
  $timerDisplay.textContent = formatted;
  document.title = `${formatted} - 番茄钟`;

  const progress = totalTime > 0 ? timeLeft / totalTime : 0;
  $ringProgress.setAttribute('stroke-dashoffset', CIRCUMFERENCE * (1 - progress));
}

function updatePhase() {
  const isBreak = phase !== 'work';
  $phaseTitle.classList.toggle('break', isBreak);
  $ringProgress.classList.toggle('break', isBreak);
  $timerDisplay.classList.toggle('break', isBreak);

  $phaseTitle.textContent = isBreak ? '休息时间' : '专注时间';

  if (phase === 'work') {
    $phaseHint.textContent = `专注中 - 第 ${currentRound} 轮 / 共 ${ROUNDS} 轮`;
  } else if (phase === 'short_break') {
    $phaseHint.textContent = '短休息';
  } else {
    $phaseHint.textContent = '长休息 - 你值得拥有!';
  }

  $roundInfo.textContent = `第 ${currentRound} 轮 / 共 ${ROUNDS} 轮`;
  updateDots();
}

// Create dot elements once
const dotEls = [];
for (let i = 0; i < ROUNDS; i++) {
  const dot = document.createElement('div');
  dot.className = 'dot';
  $dots.appendChild(dot);
  dotEls.push(dot);
}

function updateDots() {
  for (let i = 0; i < ROUNDS; i++) {
    const dot = dotEls[i];
    dot.classList.toggle('done', i < currentRound - 1);
    dot.classList.toggle('active', i === currentRound - 1 && phase === 'work' && running);
  }
}

// ===== Timer Logic =====
function start() {
  if (running) return;
  running = true;
  $btnStart.textContent = '暂停';
  if (audioCtx?.state === 'suspended') audioCtx.resume();
  timerInterval = setInterval(tick, 1000);
  updateDots();
}

function pause() {
  running = false;
  $btnStart.textContent = '开始';
  clearInterval(timerInterval);
  timerInterval = null;
  updateDots();
}

function tick() {
  if (timeLeft <= 0) {
    pause();
    phaseComplete();
    return;
  }
  timeLeft--;
  updateTimer();
}

function phaseComplete() {
  playSound();

  let notifyBody = '';

  if (phase === 'work') {
    if (currentRound >= ROUNDS) {
      phase = 'long_break';
      totalTime = LONG_BREAK_MIN * 60;
      notifyBody = '干得漂亮! 休息一会儿吧';
    } else {
      phase = 'short_break';
      totalTime = SHORT_BREAK_MIN * 60;
      notifyBody = '做得不错! 短暂休息一下';
    }
  } else {
    if (phase === 'long_break') {
      currentRound = 1;
    } else {
      currentRound++;
    }
    phase = 'work';
    totalTime = WORK_MIN * 60;
    notifyBody = '休息结束, 继续专注!';
  }

  timeLeft = totalTime;
  updateTimer();
  updatePhase();

  window.electronAPI.notify('番茄钟', notifyBody);
  window.electronAPI.focusWindow();
}

function reset() {
  pause();
  phase = 'work';
  currentRound = 1;
  totalTime = WORK_MIN * 60;
  timeLeft = totalTime;
  updateTimer();
  updatePhase();
}

function skip() {
  pause();
  timeLeft = 0;
  phaseComplete();
}

// ===== Event Listeners =====
$btnStart.addEventListener('click', () => {
  running ? pause() : start();
});
$btnReset.addEventListener('click', reset);
$btnSkip.addEventListener('click', skip);

// ===== Init =====
$ringProgress.setAttribute('stroke-dasharray', CIRCUMFERENCE);
updateTimer();
updatePhase();
