const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('index.html', 'utf8');
const scriptMatch = html.match(/<script>([\s\S]*)<\/script>/);

if (!scriptMatch) {
  throw new Error('Script block was not found in index.html');
}

function createClassList() {
  const classes = new Set();
  return {
    add: (...items) => items.forEach((item) => classes.add(item)),
    remove: (...items) => items.forEach((item) => classes.delete(item)),
    contains: (item) => classes.has(item),
    toString: () => [...classes].join(' ')
  };
}

function createElement(id) {
  const listeners = {};
  return {
    id,
    dataset: {},
    hidden: false,
    textContent: '',
    classList: createClassList(),
    addEventListener(type, handler) {
      listeners[type] = listeners[type] || [];
      listeners[type].push(handler);
    },
    click() {
      (listeners.click || []).forEach((handler) => handler({ preventDefault() {} }));
    },
    dispatch(type, event = {}) {
      (listeners[type] || []).forEach((handler) => handler({ preventDefault() {}, ...event }));
    }
  };
}

function createCanvas() {
  const canvas = createElement('gameCanvas');
  canvas.width = 800;
  canvas.height = 600;
  canvas.getBoundingClientRect = () => ({ width: 800, height: 600 });
  canvas.getContext = () => ({
    setTransform() {},
    clearRect() {},
    fillRect() {},
    beginPath() {},
    arc() {},
    fill() {},
    stroke() {},
    save() {},
    translate() {},
    rotate() {},
    closePath() {},
    restore() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    // roundRect is intentionally omitted to test the fallback path.
    set fillStyle(value) {},
    set strokeStyle(value) {},
    set lineWidth(value) {},
    set lineCap(value) {}
  });
  return canvas;
}

const elements = {
  gameCanvas: createCanvas(),
  score: createElement('score'),
  timer: createElement('timer'),
  overlay: createElement('overlay'),
  overlayTitle: createElement('overlayTitle'),
  overlayText: createElement('overlayText'),
  startButton: createElement('startButton'),
  restartButton: createElement('restartButton'),
  fullscreenButton: createElement('fullscreenButton'),
  openNote: createElement('openNote')
};

const arrowButtons = ['up', 'left', 'down', 'right'].map((direction) => {
  const button = createElement(`arrow-${direction}`);
  button.dataset.dir = direction;
  return button;
});

const windowListeners = {};
const documentListeners = {};
let animationFrameCallback = null;
let intervalId = 0;

const document = {
  fullscreenElement: null,
  documentElement: {
    requestFullscreen() {
      document.fullscreenElement = document.documentElement;
      (documentListeners.fullscreenchange || []).forEach((handler) => handler({}));
    }
  },
  exitFullscreen() {
    document.fullscreenElement = null;
    (documentListeners.fullscreenchange || []).forEach((handler) => handler({}));
  },
  getElementById(id) {
    if (!elements[id]) {
      throw new Error(`Unexpected element lookup: ${id}`);
    }
    return elements[id];
  },
  querySelectorAll(selector) {
    if (selector !== '.arrow-button') {
      throw new Error(`Unexpected selector lookup: ${selector}`);
    }
    return arrowButtons;
  },
  addEventListener(type, handler) {
    documentListeners[type] = documentListeners[type] || [];
    documentListeners[type].push(handler);
  }
};

const windowObject = {
  devicePixelRatio: 1,
  AudioContext: undefined,
  webkitAudioContext: undefined,
  addEventListener(type, handler) {
    windowListeners[type] = windowListeners[type] || [];
    windowListeners[type].push(handler);
  },
  dispatch(type, event = {}) {
    (windowListeners[type] || []).forEach((handler) => handler({ preventDefault() {}, ...event }));
  }
};

const context = {
  document,
  window: windowObject,
  Math,
  console,
  setTimeout(handler) { handler(); return 1; },
  setInterval() { intervalId += 1; return intervalId; },
  clearInterval() {},
  requestAnimationFrame(handler) { animationFrameCallback = handler; return 1; }
};
context.globalThis = context;

vm.runInNewContext(scriptMatch[1], context, { filename: 'index.html' });

if (elements.score.textContent !== '⭐ 0/7') {
  throw new Error(`Unexpected initial score: ${elements.score.textContent}`);
}

if (elements.timer.textContent !== '⏰ 45') {
  throw new Error(`Unexpected initial timer: ${elements.timer.textContent}`);
}

if (elements.overlayTitle.textContent !== 'Собери звездочки!') {
  throw new Error(`Unexpected start title: ${elements.overlayTitle.textContent}`);
}

if (elements.openNote.hidden) {
  throw new Error('Open note should be visible on the start screen');
}

elements.startButton.click();

if (!elements.overlay.classList.contains('hidden')) {
  throw new Error('Overlay should be hidden after pressing start');
}

windowObject.dispatch('keydown', { key: 'ArrowRight', code: 'ArrowRight' });
if (typeof animationFrameCallback !== 'function') {
  throw new Error('Animation frame was not requested');
}
animationFrameCallback(16);
windowObject.dispatch('keyup', { key: 'ArrowRight', code: 'ArrowRight' });

elements.fullscreenButton.click();
if (elements.fullscreenButton.textContent !== 'Обычный экран') {
  throw new Error('Fullscreen button did not switch to exit text');
}

elements.fullscreenButton.click();
if (elements.fullscreenButton.textContent !== 'На весь экран') {
  throw new Error('Fullscreen button did not switch back to enter text');
}

console.log('Smoke test passed: index.html initializes, starts, handles keyboard input, and toggles fullscreen.');
