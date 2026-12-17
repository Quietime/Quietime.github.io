// A menu or a player is a sibling of the page content. Keep the previously inert elements inert
// when it closes. A menu also needs its close button in the masthead.
export function isolateLayer(panel, toggle) {
  const background = [...document.body.children].filter((child) =>
    child !== panel && !child.contains(toggle || null) && !child.inert &&
    child.matches('main, footer, header, a, [data-menu]'));
  background.forEach((child) => { child.inert = true; });

  function cycle(e) {
    if (e.key !== 'Tab') return;
    const controls = [...panel.querySelectorAll('button:enabled, a[href], iframe, [tabindex="0"]')]
      .filter((control) => control.getClientRects().length && getComputedStyle(control).visibility !== 'hidden');
    if (toggle) controls.push(toggle);
    const first = controls[0], last = controls.at(-1);
    if (!first) return;
    const index = controls.indexOf(document.activeElement);
    if (toggle && index >= 0) {
      e.preventDefault();
      controls[(index + (e.shiftKey ? -1 : 1) + controls.length) % controls.length].focus();
    } else if (index < 0 || document.activeElement === (e.shiftKey ? first : last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  }
  document.addEventListener('keydown', cycle);
  return () => {
    document.removeEventListener('keydown', cycle);
    background.forEach((child) => { child.inert = false; });
  };
}
