// The upgrades on screen: eight cards, what the next step of each brings, and what it costs. The rules are in upgrades.js.
import { LIST, steps, purse, step, price, buy } from './upgrades.js';
import { calm } from './scene.js';
const $ = id => document.getElementById(id), num = n => n.toLocaleString('en-US'); let after = null, sfx = null, cards = null, shown = 0;
function build() {
  cards = LIST.map((u, i) => {
    const e = document.createElement('div'); e.className = 'card'; e.innerHTML = `<i class="gear" style="--u:${i}"></i><b>${u.name}</b><small></small><span class="steps">${'<i></i>'.repeat(steps(u))}</span><button><i class="coin"></i><span></span></button>`; $('cards').append(e);
    const [, , says, dots, b] = e.children; b.addEventListener('click', () => take(u, e, dots)); return { u, e, says, dots, b, label: b.lastElementChild };
  });
  $('leave').addEventListener('click', close);
}
function draw() {
  for (const { u, e, says, dots, b, label } of cards) {
    const n = step(u), p = price(u), all = n === steps(u), dear = !all && p > purse.coins; says.textContent = u.says(u.has[all ? n : n + 1]); [...dots.children].forEach((s, i) => s.classList.toggle('on', i < n));
    e.classList.toggle('all', all); e.classList.toggle('dear', dear); b.disabled = all; b.setAttribute('aria-disabled', all || dear); label.textContent = all ? 'Complete' : num(p);
    b.setAttribute('aria-label', all ? `${u.name} is complete` : `Buy ${u.name}, step ${n + 1} of ${steps(u)}, for ${p} coins: ${says.textContent}`);
  }
}
const tell = v => { shown = v; $('purse').lastElementChild.textContent = num(v); };
function count(to) {      // the coins run to their new number
  const from = shown, t0 = performance.now(), go = () => { const k = calm ? 1 : Math.min(1, (performance.now() - t0) / 420); tell(Math.round(from + (to - from) * (1 - (1 - k) ** 3))); if (k < 1 && to === purse.coins && !$('shop').hidden) requestAnimationFrame(go); }; go();
}
function take(u, e, dots) {
  sfx.unlock(); if (!buy(u)) { sfx.dry(); if (!calm) $('purse').animate([0, -5, 5, -3, 3, 0].map(x => ({ transform: `translateX(${x}px)`, color: '#ff8d7f' })), 300); return; }
  sfx.fitted(); draw(); count(purse.coins); if (calm) return;
  e.animate([{ filter: 'brightness(1.9)' }, { filter: 'none' }], { duration: 460, easing: 'ease-out' }); e.firstElementChild.animate([{ transform: 'scale(1.16)' }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.2,.8,.3,1)' }); dots.children[step(u) - 1].animate([{ transform: 'scale(1,3)', background: '#fff' }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.2,.8,.3,1)' });
}
// title: what stands at the top. done: the words on the large button. then: what it does.
export function open(sounds, { title = 'Upgrades', done = 'Done', then = null } = {}) {
  sfx = sounds; after = then; if (!cards) build(); $('shoptitle').textContent = title; $('leave').textContent = done; tell(purse.coins); draw(); $('shop').hidden = false;
}
export function close() { if ($('shop').hidden) return; sfx.unlock(); $('shop').hidden = true; const f = after; after = null; f?.(); }
