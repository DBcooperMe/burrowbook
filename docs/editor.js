'use strict';
/* A small block editor. A note is a list of blocks: p, h, li or todo. */
const esc = s => s.replace(/[&<>]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;' }[c]));
function inline(node) {
  let o = ''; for (const n of node.childNodes) {
    if (n.nodeType === 3) { o += esc(n.data.replace(/\u200b/g, '')); continue; } if (n.nodeType !== 1) continue;
    const t = n.tagName, fw = n.style?.fontWeight, bold = t === 'B' || t === 'STRONG' || fw === 'bold' || +fw >= 600, it = t === 'I' || t === 'EM' || n.style?.fontStyle === 'italic'; let s = inline(n); if (!s) continue; if (bold) s = `<b>${s}</b>`; if (it) s = `<i>${s}</i>`; o += s;
  } return o;
}
const plain = h => { const d = document.createElement('div'); d.innerHTML = h.replace(/<(?!\/?[bi]>)/g, '&lt;'); return d.textContent; };
function parseLine(l) {
  let m; if ((m = l.match(/^\s*(?:[-*]\s+)?\[( |x|X)?\]\s+(.*)$/))) return { t:'todo', d: m[1] && m[1] !== ' ' ? 1 : 0, h: esc(m[2]) };
  if ((m = l.match(/^#{1,6}\s+(.*)$/))) return { t:'h', h: esc(m[1]) }; if ((m = l.match(/^\s*[-*•]\s+(.*)$/))) return { t:'li', h: esc(m[1]) }; return { t:'p', h: esc(l) };
}
class Editor {
  constructor(el, on) {
    this.el = el; this.on = on; this.comp = false; try { document.execCommand('styleWithCSS', false, false); document.execCommand('defaultParagraphSeparator', false, 'div'); } catch {}
    el.addEventListener('keydown', e => this.key(e)); el.addEventListener('beforeinput', e => { const t = e.inputType; if (t === 'insertParagraph' || t === 'insertLineBreak') { e.preventDefault(); this.on.key('enter'); this.split(); } else if (t === 'deleteContentBackward' && !this.comp && this.back()) e.preventDefault(); });
    el.addEventListener('input', e => { if (this.soft) this.on.key(/^delete/.test(e.inputType) ? 'back' : e.data === ' ' ? 'space' : 'key'); if (this.comp) { this.empty(); this.on.change('insertText'); } else this.changed(e.inputType); }); el.addEventListener('compositionstart', () => { this.comp = true; const c = this.sel(); this.was = c ? this.el.children[c.a[0]]?.textContent : null; }); el.addEventListener('compositionend', () => { this.comp = false; this.changed('insertText', this.was); this.was = null; });
    el.addEventListener('paste', e => { e.preventDefault(); this.insertText(e.clipboardData.getData('text/plain')); }); el.addEventListener('drop', e => { e.preventDefault(); const t = e.dataTransfer.getData('text/plain'); if (t) { this.el.focus(); this.insertText(t); } });
    el.addEventListener('copy', e => this.copy(e)); el.addEventListener('cut', e => { this.copy(e); this.removeSel(); this.changed('cut'); });
    el.addEventListener('mousedown', e => { const b = e.target.closest?.('.b'); if (b?.dataset.t === 'todo' && e.clientX - b.getBoundingClientRect().left < 28 && this.el.isContentEditable) { e.preventDefault(); this.toggle(b); } });
  }
  make(b) { const d = document.createElement('div'); d.className = 'b'; d.dataset.t = ['p','h','li','todo'].includes(b.t) ? b.t : 'p'; if (d.dataset.t === 'todo') d.dataset.d = b.d ? 1 : 0; const t = document.createElement('div'); t.innerHTML = String(b.h || '').replace(/<(?!\/?[bi]>)/g, '&lt;'); d.innerHTML = inline(t) || '<br>'; return d; }
  load(blocks) { this.el.replaceChildren(...(blocks?.length ? blocks : [{ t:'p', h:'' }]).map(b => this.make(b))); this.empty(); }
  read() { return [...this.el.children].map(d => { const b = { t: d.dataset.t || 'p', h: inline(d) }; if (b.t === 'todo') b.d = +d.dataset.d || 0; return b; }); }
  empty() { this.el.classList.toggle('empty', this.el.children.length === 1 && this.el.firstChild.dataset?.t === 'p' && !this.el.textContent); }
  // ---------- caret as [block, offset]
  at(n, o) { if (n === this.el) { const k = this.el.children[Math.min(o, this.el.children.length - 1)]; return k ? [[...this.el.children].indexOf(k), o >= this.el.children.length ? k.textContent.length : 0] : null; } let b = n; while (b && b.parentNode !== this.el) b = b.parentNode; if (!b) return null; const r = document.createRange(); r.selectNodeContents(b); r.setEnd(n, o); return [[...this.el.childNodes].indexOf(b), r.toString().length]; }
  sel() { const s = getSelection(); if (!s.rangeCount || !this.el.contains(s.anchorNode)) return null; const r = s.getRangeAt(0), a = this.at(r.startContainer, r.startOffset), b = this.at(r.endContainer, r.endOffset); return a && b ? { a, b, flat: r.collapsed } : null; }
  pos([bi, o]) { const b = this.el.children[clamp(bi, 0, this.el.children.length - 1)]; const w = document.createTreeWalker(b, 4); let n, last = null; while ((n = w.nextNode())) { if (o <= n.length) return [n, o]; o -= n.length; last = n; } return last ? [last, last.length] : [b, 0]; }
  put(a, b = a) { if (!this.el.children.length) return; const r = document.createRange(); r.setStart(...this.pos(a)); r.setEnd(...this.pos(b)); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  removeSel() { const s = this.sel(); if (!s || s.flat) return s?.a; const r = getSelection().getRangeAt(0); if (s.a[0] === s.b[0]) r.deleteContents(); else { const A = this.el.children[s.a[0]], B = this.el.children[s.b[0]], tail = document.createRange(); tail.setStart(...this.pos(s.b)); tail.setEnd(B, B.childNodes.length); const f = tail.extractContents(), head = document.createRange(); head.setStart(...this.pos(s.a)); head.setEnd(A, A.childNodes.length); head.deleteContents(); for (let i = s.b[0]; i > s.a[0]; i--) this.el.children[i].remove(); A.append(f); } this.tidy(); this.put(s.a); return s.a; }
  tidy() { // browsers leave odd wrappers behind; put everything back into plain blocks
    const s = this.sel(); let dirty = false;
    for (const n of [...this.el.childNodes]) { if (n.nodeType === 1 && n.classList.contains('b')) { if (n.querySelector('span,font,div,p,[style],strong,em') || n.hasAttribute('style')) { n.removeAttribute('style'); n.innerHTML = inline(n) || '<br>'; dirty = true; } else if (!n.textContent && !n.querySelector('br')) { n.innerHTML = '<br>'; dirty = true; } } else { const d = this.make({ t:'p' }), t = document.createElement('div'); n.replaceWith(d); t.append(n); d.innerHTML = inline(t) || '<br>'; dirty = true; } }
    if (!this.el.children.length) { this.el.append(this.make({ t:'p' })); dirty = true; } if (dirty && s) this.put(s.a, s.b); this.empty();
  }
  changed(type, was) { // `was` is the line before a phone keyboard started composing, when one did
    this.tidy(); const s = this.sel(); if (s?.flat && type === 'insertText') {
      const b = this.el.children[s.a[0]], T = b.dataset.t, R = T === 'p' ? /^(#{1,3}|[-*]|(?:[-*] )?\[ ?\]) / : T === 'li' ? /^\[ ?\] / : null, flat = x => x.replace(/\u00a0/g, ' '), m = R && flat(b.textContent).match(R), n = m?.[0].length;
      if (m && (s.a[1] === n || (s.a[1] > n && was != null && !R.test(flat(was))))) { const r = document.createRange(); r.setStart(b, 0); r.setEnd(...this.pos([s.a[0], n])); r.deleteContents(); if (!b.textContent) b.innerHTML = '<br>'; this.kind(b, m[0][0] === '#' ? 'h' : m[0].includes('[') ? 'todo' : 'li'); this.put([s.a[0], s.a[1] - n]); this.empty(); }
    }
    this.on.change(type);
  }
  kind(b, t) { b.dataset.t = t; if (t === 'todo') b.dataset.d ||= 0; else delete b.dataset.d; }
  setKind(t) { this.el.focus(); const s = this.sel() || { a:[0,0], b:[0,0] }, L = [...this.el.children].slice(s.a[0], s.b[0] + 1), all = L.every(b => b.dataset.t === t); for (const b of L) this.kind(b, all ? 'p' : t); this.put(s.a, s.b); this.empty(); this.on.change('format'); }
  toggle(b) { const v = b.dataset.d === '1' ? 0 : 1; b.dataset.d = v; const L = [...this.el.querySelectorAll('[data-t=todo]')]; this.on.check(v, v && L.length > 1 && L.every(x => x.dataset.d === '1'), b); this.on.change('check'); }
  split() { const p = this.removeSel(); if (!p) return; const b = this.el.children[p[0]], t = b.dataset.t; if ((t === 'li' || t === 'todo') && !b.textContent) { this.kind(b, 'p'); this.put([p[0], 0]); this.empty(); this.on.change('enter'); return; } const r = document.createRange(); r.setStart(...this.pos(p)); r.setEnd(b, b.childNodes.length); const f = r.extractContents(), n = this.make({ t: t === 'h' ? (p[1] ? 'p' : 'h') : t }); const w = document.createElement('div'); w.append(f); n.innerHTML = inline(w) || '<br>'; if (!b.textContent) b.innerHTML = '<br>'; b.after(n); this.tidy(); this.put([p[0] + 1, 0]); n.scrollIntoView({ block:'nearest' }); this.on.change('enter'); }
  insertText(txt) { if (!txt) return; this.el.focus(); const p = this.removeSel() || [this.el.children.length - 1, 1e9], L = txt.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n'); const b = this.el.children[p[0]]; if (L.length === 1) { const [n, o] = this.pos(p); if (n.nodeType === 3) { n.insertData(o, L[0]); } else { b.textContent = L[0]; } this.put([p[0], Math.min(p[1], b.textContent.length) + L[0].length]); }
    else { const r = document.createRange(); r.setStart(...this.pos(p)); r.setEnd(b, b.childNodes.length); const w = document.createElement('div'); w.append(r.extractContents()); const tail = inline(w); let at = p[0]; const first = parseLine(L[0]); if (!b.textContent) { const n = this.make(first); b.replaceWith(n); } else b.append(document.createTextNode(L[0])); let last = this.el.children[at]; for (const l of L.slice(1)) { const n = this.make(parseLine(l)); last.after(n); last = n; at++; } const len = last.textContent.length; if (tail) { if (!last.textContent) last.innerHTML = ''; last.insertAdjacentHTML('beforeend', tail); } this.put([at, len]); last.scrollIntoView({ block:'nearest' }); }
    this.tidy(); this.on.change('paste'); }
  copy(e) { const s = this.sel(); if (!s || s.flat) return; e.preventDefault(); const L = [...this.el.children].slice(s.a[0], s.b[0] + 1); let out; if (L.length === 1) out = getSelection().toString(); else out = L.map((b, i) => { let t = b.textContent; const T = b.dataset.t, end = i === L.length - 1 ? s.b[1] : t.length, st = i ? 0 : s.a[1]; t = t.slice(st, end); return (st ? '' : T === 'h' ? '# ' : T === 'li' ? '- ' : T === 'todo' ? (b.dataset.d === '1' ? '- [x] ' : '- [ ] ') : '') + t; }).join('\n'); e.clipboardData.setData('text/plain', out); }
  back() { // Backspace at the start of a line, or across lines. Returns true when it was handled here.
    const s = this.sel(); if (!s) return false; if (!s.flat) { if (s.a[0] === s.b[0]) return false; this.removeSel(); this.on.change('cut'); return true; } if (s.a[1] !== 0) return false; const b = this.el.children[s.a[0]];
    if (b.dataset.t !== 'p') { this.kind(b, 'p'); this.put(s.a); this.empty(); this.on.change('format'); return true; } if (s.a[0] === 0) return false;
    const q = b.previousElementSibling, n = q.textContent.length; q.innerHTML = (inline(q) + inline(b)) || '<br>'; b.remove(); this.put([s.a[0] - 1, n]); this.on.change('cut'); return true;
  }
  key(e) {
    this.soft = e.key === 'Unidentified' || e.keyCode === 229; if (this.comp || e.isComposing) return; const m = e.metaKey || e.ctrlKey;
    if (e.key === 'Enter' && m) { e.preventDefault(); const s = this.sel(), b = s && this.el.children[s.a[0]]; if (b?.dataset.t === 'todo') this.toggle(b); return; }
    if (e.key === 'Enter') { e.preventDefault(); this.on.key('enter'); this.split(); return; }
    if (e.key === 'Backspace' && !m && !e.altKey) { this.on.key('back'); if (this.back()) e.preventDefault(); return; }
    if (e.key.length === 1 && !m) { const s = this.sel(); if (s && !s.flat && s.a[0] !== s.b[0]) this.removeSel(); this.on.key(e.key === ' ' ? 'space' : 'key'); }
    if (e.key === 'Tab') e.preventDefault();
  }
}
const toMarkdown = n => `# ${n.title || 'Untitled'}\n\n` + n.blocks.map(b => { const x = plain(b.h.replace(/<\/?b>/g, '**').replace(/<\/?i>/g, '_')); return b.t === 'h' ? `\n## ${x}\n` : b.t === 'li' ? `- ${x}` : b.t === 'todo' ? `- [${b.d ? 'x' : ' '}] ${x}` : x ? x + '\n' : ''; }).join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
