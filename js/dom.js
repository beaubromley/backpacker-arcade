// Tiny DOM helper. Text always goes in as text nodes, so nothing is ever parsed as HTML.
export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.flat().filter(c => c != null && c !== false));
  return node;
}
// A low-poly star as inline SVG (fixed strings only).
export function star(on = true, size = 28) {
  const s = document.createElement('span');
  s.className = `star${on ? ' on' : ''}`;
  s.style.width = s.style.height = `${size}px`;
  s.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><polygon class="a" points="50,4 62,36 50,50"/><polygon class="b" points="50,4 38,36 50,50"/><polygon class="a" points="96,38 62,36 50,50"/><polygon class="b" points="4,38 38,36 50,50"/><polygon class="a" points="50,50 62,36 76,92"/><polygon class="b" points="50,50 38,36 24,92"/><polygon class="b" points="50,50 76,92 50,72"/><polygon class="a" points="50,50 24,92 50,72"/><polygon class="a" points="96,38 50,50 76,92"/><polygon class="b" points="4,38 50,50 24,92"/></svg>';
  return s;
}
