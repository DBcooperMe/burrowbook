'use strict';
/* The PC shell. The app asks its Mac or Android shell to save, remind and export; in a browser this file answers instead. */
{
const TRY = location.hash === '#try', framed = self !== top, isMac = /Mac|iPhone|iPad/.test(navigator.platform), KEY = 'burrowbook';
const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const page = f => { const go = n => window.burrow ? f(window.burrow) : n && setTimeout(go, 200, n - 1); go(50); };

/* A garden with a few notes in it, for trying the app. Nothing here is saved. */
const sample = () => {
  const now = Date.now(), p = h => ({ t: 'p', h }), h = x => ({ t: 'h', h: x }), li = x => ({ t: 'li', h: x }), todo = (x, d = 0) => ({ t: 'todo', d, h: x });
  const L = [
    ['Try me', 'emberbell', [p('This is a real garden, so go ahead and type. The mole below writes along with you.'), h('Three things to do'), todo('Click Tuck the mole'), todo('Poke Dobbin the snail'), todo('Write “call mom tomorrow at 6pm” and see what happens'), h('Then'), li('Tick all three boxes and watch Tuck.'), li('Press Look around to see the whole island.')], true],
    ['Weekend plan', 'rosecap', [todo('Drink water', 1), todo('Clean the desk', 1), todo('Fix my sleep schedule'), p('Sunday is for doing nothing, and doing it properly.')]],
    ['Songs to find', 'sunspindle', [li('The one from the cab, with the flute'), li('Whatever was playing at the chai stall'), li('That sad one, but the happy version')]],
    ['Grocery list', 'tidefern', [todo('Oat milk'), todo('Noodles', 1), todo('Coriander, the fresh one')]],
    ['3am ideas', 'moonpuff', [p('What if notes were plants? You would water them by writing, and forgotten ones would still be there, waiting in the garden, a little shy. You would never lose a thought, only walk past it. And someone small would live underneath and keep it all in order.')]],
    ['Business ideas', 'frostberry', [p('Hats for snails.'), p('A second hat for snails.')]]
  ];
  return JSON.stringify({ version: 1, open: 'try0', settings: { sfx: 70, music: 45, time: 'dusk', memes: 'en', nudge: false, nudgeAt: '20:00' }, notes: L.map(([title, plant, blocks, pinned], i) => ({ id: 'try' + i, title, plant, slot: -1, pinned: !!pinned, created: now - i * 5e6, updated: now - i * 5e6, blocks })) });
};

/* ---------- reminders: checked while the app is open; ones missed while it was closed are shown when it opens ---------- */
let reg = null, plan = { items: [] }, fired = []; try { plan = JSON.parse(get(KEY + '.plan')) || plan; fired = JSON.parse(get(KEY + '.fired')) || []; } catch {}
const state = () => !('Notification' in self) || framed ? 'denied' : Notification.permission === 'default' ? 'ask' : Notification.permission;
const show = async i => {
  const o = { body: i.text + (i.body ? '\n' + i.body : ''), icon: 'icon-192.png', image: `pics/${i.pic || 'wave'}.jpg`, tag: i.id, data: i }; if (i.act) o.actions = [{ action: 'done', title: plan.done || 'Done' }, { action: 'later', title: plan.later || 'In an hour' }];
  page(b => b.due(i)); if (state() !== 'granted') return;
  try { if (reg) await reg.showNotification(i.title, o); else { delete o.actions; const n = new Notification(i.title, o); n.onclick = () => { focus(); answer({ act: 'open', item: i }); }; } } catch (e) { console.error(e); }
};
const later = []; const check = () => {
  const now = Date.now(), due = plan.items.filter(i => i.at <= now && now - i.at < 2 * 864e5 && !fired.includes(i.id + i.at)); for (let k = later.length; k--;) if (later[k].at <= now) due.push(...later.splice(k, 1));
  if (!due.length) return; fired = [...fired, ...due.map(i => i.id + i.at)].slice(-200); if (!TRY) put(KEY + '.fired', JSON.stringify(fired)); due.slice(-3).forEach(show);
};
const answer = ({ act, item }) => { if (act === 'later') later.push({ ...item, at: Date.now() + 36e5 }); else page(b => act === 'done' ? b.done(item.id) : item.note && b.openNote(item.note)); };

const ops = {
  load: () => TRY ? sample() : get(KEY),
  save: m => TRY || put(KEY, m.data),
  quarantine: () => put(KEY + '.damaged.' + Date.now(), get(KEY) || ''),
  notifyState: state,
  askNotify: async () => { if (state() === 'ask') try { await Notification.requestPermission(); } catch {} return state(); },
  schedule: m => { check(); plan = m; if (!TRY) put(KEY + '.plan', JSON.stringify({ items: m.items, done: m.done, later: m.later })); return true; },
  test: m => { show(m.item); return true; },
  openNotify: () => { page(() => toast(framed ? 'Reminders work in the full app, not in this preview.' : 'Click the icon beside the web address, then allow notifications.')); return true; },
  export: async m => {
    if (framed) { try { await navigator.clipboard.writeText(m.data); toast('Copied the note as text'); } catch { toast('Exporting works in the full app.'); } return 'copied'; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([m.data], { type: 'text/markdown' })); a.download = m.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return 'saved';
  }
};
const store = { postMessage: async m => ops[m.op] ? ops[m.op](m) : true };
try { Object.defineProperty(window, 'webkit', { value: { messageHandlers: { store } }, configurable: true }); } catch { window.webkit = { messageHandlers: { store } }; }
setTimeout(() => { check(); setInterval(check, 10000); }, 2500);

/* ---------- words that only fit the Mac app ---------- */
document.documentElement.classList.add('web'); document.getElementById('folderBtn').remove();
document.getElementById('fallback').textContent = 'The garden can’t be drawn in this browser, but your notes still work.';
if (!isMac) { document.querySelectorAll('[title*="⌘"]').forEach(e => { e.title = e.title.replace('⌘', 'Ctrl+'); }); document.querySelector('#new kbd').remove(); }
new MutationObserver(() => { const b = [...document.querySelectorAll('#body b')].find(e => e.textContent === '⌘N'); if (b && document.getElementById('title').value === 'Welcome to the burrow') { b.parentElement.textContent = 'Press Plant a note to start a new one'; document.getElementById('body').dispatchEvent(new Event('input', { bubbles: true })); } }).observe(document.getElementById('body'), { childList: true, subtree: true });

/* ---------- installing ---------- */
if (!framed && !TRY) {
  if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(r => { reg = r; }).catch(console.error); navigator.serviceWorker.addEventListener('message', e => answer(e.data)); }
  let ask = null; const b = document.createElement('button'); b.id = 'install'; b.className = 'btn gold'; b.textContent = 'Install on this computer'; b.hidden = true; document.body.append(b);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; b.hidden = false; }); addEventListener('appinstalled', () => { b.hidden = true; });
  b.onclick = async () => { if (!ask) return; ask.prompt(); await ask.userChoice; ask = null; b.hidden = true; };
}
}
