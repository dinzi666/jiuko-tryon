let rerender = () => {};

export function bindRerender(fn) {
  rerender = fn;
}

export function go(hash) {
  if (location.hash === hash) rerender();
  else location.hash = hash;
}

export function refresh() {
  rerender();
}
