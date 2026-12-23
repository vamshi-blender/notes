/**
 * A page that is only a color input. On iOS, WebKit opens the system color picker for it as a popover
 * and closes it when the input loses focus, which SwiftUI's ColorPicker gives no way to do.
 */
export const COLOR_INPUT_HTML = `<!doctype html>
<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">
<style>
  html, body { margin: 0; height: 100%; background: transparent; }
  body { display: grid; place-items: center; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
  .ring, .color, input { grid-area: 1 / 1; border-radius: 50%; }
  .ring {
    width: 30px; height: 30px;
    background: conic-gradient(red, magenta, blue, cyan, lime, yellow, red);
    -webkit-mask: radial-gradient(closest-side, transparent 80%, #000 82%);
  }
  .color { width: 20px; height: 20px; }
  input { width: 44px; height: 44px; margin: 0; padding: 0; border: 0; opacity: 0; }
</style>
<div class="ring"></div>
<div class="color"></div>
<input type="color" alpha aria-label="Pen color">
<script>
  const input = document.querySelector('input');
  const swatch = document.querySelector('.color');
  const send = (message) => window.ReactNativeWebView.postMessage(JSON.stringify(message));

  // The value is #rrggbb, or color(srgb r g b / a) where the input supports alpha.
  function toHex(value) {
    if (value[0] === '#') return value;
    const [r, g, b, a = 1] = value.match(/[\\d.]+(?:e-?\\d+)?/g).map(Number);
    return '#' + [r, g, b, a].map((n) => Math.round(n * 255).toString(16).padStart(2, '0')).join('');
  }

  function setColor(color) {
    swatch.style.background = color;
    // While the picker is open it already has the newest color.
    if (document.activeElement !== input) input.value = 'alpha' in input ? color : color.slice(0, 7);
  }

  input.addEventListener('input', () => send({ color: toHex(input.value) }));
  input.addEventListener('focus', () => send({ isPresented: true }));
  input.addEventListener('blur', () => send({ isPresented: false }));
  input.addEventListener('touchstart', (event) => {
    if (document.activeElement === input) {
      event.preventDefault();
      input.blur();
    }
  }, { passive: false });
</script>`;
