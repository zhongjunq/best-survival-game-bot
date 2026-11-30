// Keyboard and mouse: WASD or arrows to walk, mouse to gather and fight,
// number keys for the hotbar, F/G/H to build, Q to eat, P to pause.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    left: false, right: false, up: false, down: false,
    action: false, interact: false,
    mouseX: 0, mouseY: 0,
    clicked: false,
    pressedKeys: [],
  };
  const update = () => {
    input.left = keys.has('KeyA') || keys.has('ArrowLeft');
    input.right = keys.has('KeyD') || keys.has('ArrowRight');
    input.up = keys.has('KeyW') || keys.has('ArrowUp');
    input.down = keys.has('KeyS') || keys.has('ArrowDown');
    input.interact = keys.has('KeyE');
  };
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressedKeys.push(event.code);
    keys.add(event.code);
    update();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    update();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    input.action = false;
    update();
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) input.action = true;
    input.clicked = true;
    trackMouse(event);
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) input.action = false;
  });
  canvas.addEventListener('mousemove', trackMouse);
  function trackMouse(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }
  /** Keys pressed since the last call, consumed once. */
  input.consumePressed = () => {
    const out = input.pressedKeys;
    input.pressedKeys = [];
    return out;
  };
  input.consumeClick = () => {
    const was = input.clicked;
    input.clicked = false;
    return was;
  };
  return input;
}
