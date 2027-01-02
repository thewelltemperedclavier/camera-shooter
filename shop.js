// The upgrades on screen, one kind at a time: what makes the player tougher, what they carry, and one for each gun, which also says so if that
// gun isn't carried. A card says what the next step brings and what it costs, and one tap on the price buys it. The rules are in upgrades.js.
import { LIST, SPECIALS, steps, purse, step, price, buy, affords } from './upgrades.js';
import { ARMS } from './arms.js';
import { rack } from './rack.js';
import { calm } from './scene.js';
const KINDS = [['you', 'You'], ['gear', 'Gear'], ['guns', 'Guns']];
const $ = id => document.getElementById(id), num = n => n.toLocaleString('en-US'); let after = null, sfx = null, cards = null, tabs = null, kind = 'you', shown = 0;
const make = (tag, set, html, into) => { const e = Object.assign(document.createElement(tag), set); e.innerHTML = html; into.append(e); return e; };
const COIN = '<button><i class="coin"></i><span></span></button>';
function card(u, into) {
  const e = u.gun === undefined
    ? make('div', { className: 'card' }, `<i class="gear pic" style="--u:${LIST.indexOf(u)}"></i><b>${u.name}</b><small></small><span class="steps">${'<i></i>'.repeat(steps(u))}</span>${COIN}`, into)
    : make('div', { className: 'card arm' }, `<i class="gunpic pic" style="--g:${u.gun}"></i><b>${ARMS[u.gun].name}</b><em>${u.name}</em><small></small><span class="away">In the rack</span>${COIN}`, into);
  const of = q => e.querySelector(q), b = of('button'); b.addEventListener('click', () => take(u, e)); return { u, e, b, says: of('small'), dots: [...e.querySelectorAll('.steps i')], label: of('button span') };
}
function build() {
  cards = []; tabs = KINDS.map(([id, name]) => {
    const list = (id === 'guns' ? SPECIALS : LIST).filter(u => u.for === id), tab = make('button', { id: 'kind-' + id }, `${name}<i></i>`, $('kinds')), page = make('div', { id: 'cards-' + id, className: 'cards' }, '', $('cards'));
    tab.setAttribute('role', 'tab'); tab.setAttribute('aria-controls', page.id); page.setAttribute('role', 'tabpanel'); page.setAttribute('aria-labelledby', tab.id); tab.addEventListener('click', () => { if (kind === id) return; sfx.unlock(); sfx.dry(); turn(id); });
    for (const u of list) cards.push(card(u, page)); return { id, name, list, tab, page };
  });
  $('leave').addEventListener('click', close);
}
function turn(to) { kind = to; for (const { id, tab, page } of tabs) { tab.setAttribute('aria-selected', id === to); page.hidden = id !== to; } }
function draw() {
  for (const { u, e, says, dots, b, label } of cards) {
    const n = step(u), p = price(u), all = n === steps(u), dear = !all && p > purse.coins; says.textContent = u.says(u.has[all ? n : n + 1]); dots.forEach((s, i) => s.classList.toggle('on', i < n));
    e.classList.toggle('all', all); e.classList.toggle('dear', dear); e.classList.toggle('racked', rack.rest.includes(u.gun)); b.disabled = all; b.setAttribute('aria-disabled', all || dear); label.textContent = all ? dots.length ? 'Complete' : 'Fitted' : num(p); const what = u.gun === undefined ? u.name : `${u.name} for the ${ARMS[u.gun].name.toLowerCase()}`;
    b.setAttribute('aria-label', all ? `${what}: you have it` : dots.length ? `Buy ${what}, step ${n + 1} of ${steps(u)}, for ${p} coins: ${says.textContent}` : `Buy ${what} for ${p} coins: ${says.textContent}`);
  }
  for (const { name, list, tab } of tabs) { const n = affords(list); tab.lastElementChild.textContent = n || ''; tab.setAttribute('aria-label', n ? `${name}, ${n} you can buy now` : name); }
}
const tell = v => { shown = v; $('purse').lastElementChild.textContent = num(v); };
function count(to) {      // the coins run to their new number
  const from = shown, t0 = performance.now(), go = () => { const k = calm ? 1 : Math.min(1, (performance.now() - t0) / 420); tell(Math.round(from + (to - from) * (1 - (1 - k) ** 3))); if (k < 1 && to === purse.coins && !$('shop').hidden) requestAnimationFrame(go); }; go();
}
function take(u, e) {
  sfx.unlock(); if (!buy(u)) { sfx.dry(); if (!calm) $('purse').animate([0, -5, 5, -3, 3, 0].map(x => ({ transform: `translateX(${x}px)`, color: '#ff8d7f' })), 300); return; }
  sfx.fitted(); draw(); count(purse.coins); if (calm) return; const quick = { duration: 460, easing: 'cubic-bezier(.2,.8,.3,1)' };
  e.animate([{ filter: 'brightness(1.9)' }, { filter: 'none' }], { duration: 460, easing: 'ease-out' }); e.firstElementChild.animate([{ transform: 'scale(1.16)' }, { transform: 'none' }], quick); e.querySelectorAll('.steps i')[step(u) - 1]?.animate([{ transform: 'scale(1,3)', background: '#fff' }, { transform: 'none' }], quick);
}
// title: what this is, for those who have it read to them. done: the words on the large button. then: what it does.
export function open(sounds, { title = 'Upgrades', done = 'Done', then = null } = {}) {
  sfx = sounds; after = then; if (!cards) build(); $('shoptitle').textContent = title; $('leave').textContent = done; tell(purse.coins); draw(); const now = tabs.find(t => t.id === kind); turn(affords(now.list) ? kind : tabs.find(t => affords(t.list))?.id ?? kind); $('shop').hidden = false;      // where there is something to buy
}
export function close() { if ($('shop').hidden) return; sfx.unlock(); $('shop').hidden = true; const f = after; after = null; f?.(); }
