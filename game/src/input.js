// Keyboard and mouse input. The game reads the keyboard as a set of
// held keys plus a queue of just-pressed keys, so a tap on the same
// frame it lands still comes out — inputs must come out when the
// player means them. Mouse position and clicks drive the menus.

export function createInput() {
  return {
    held: new Set(),
    pressed: [],
    mouse: { x: 0, y: 0, clicked: false, down: false },
  };
}

export function attachInput(input, element) {
  const down = (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) {
      input.held.add(event.code);
      input.pressed.push(event.code);
    }
  };
  const up = (event) => input.held.delete(event.code);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => input.held.clear());
  element.addEventListener('mousemove', (event) => {
    const rect = element.getBoundingClientRect();
    input.mouse.x = (event.clientX - rect.left) * (element.width / rect.width);
    input.mouse.y = (event.clientY - rect.top) * (element.height / rect.height);
  });
  element.addEventListener('mousedown', (event) => {
    input.mouse.down = true;
    input.mouse.clicked = true;
    event.preventDefault();
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}

// Read one frame's worth of intent for a fighter's control map.
// Returns held directions and the attacks tapped this frame.
export function readControls(input, map) {
  const held = input.held;
  const taps = new Set(input.pressed);
  return {
    left: held.has(map.left),
    right: held.has(map.right),
    jump: held.has(map.jump),
    down: held.has(map.down),
    jumpTap: taps.has(map.jump),
    jab: taps.has(map.jab),
    kick: taps.has(map.kick),
    upper: taps.has(map.upper),
    special: taps.has(map.special),
  };
}

export function endFrame(input) {
  input.pressed.length = 0;
  input.mouse.clicked = false;
}
