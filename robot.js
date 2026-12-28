// Исполнитель Робот: разбор алгоритма на школьном алгоритмическом языке и прогон на полях задания 15.
const Robot = (() => {
  const DIR = { вверх: [-1, 0], вниз: [1, 0], влево: [0, -1], вправо: [0, 1] };
  const SIDE = { сверху: 'вверх', снизу: 'вниз', слева: 'влево', справа: 'вправо' };
  function tokens(src) {
    const out = [];
    src.replace(/\r/g, '').split('\n').forEach((line, i) => {
      line = line.replace(/\|.*$/, '').replace(/(^|\s)#.*$/, '').toLowerCase().replace(/ё/g, 'е');
      if (/^\s*(алг|использовать|дано|надо)(\s|$)/.test(line)) return;
      for (const m of line.matchAll(/[а-яa-z]+|\d+|[()]/g)) {
        if (m[0] === 'нач' || m[0] === 'кон') continue;
        out.push({ t: m[0], n: i + 1 });
      }
    });
    return out;
  }
  function parse(src) {
    const T = tokens(src); let i = 0;
    const cur = () => T[i]?.t, fail = m => { throw new Error((T[i] ? 'строка ' + T[i].n + ': ' : 'в конце алгоритма: ') + m); };
    const need = w => { if (cur() !== w) fail('ожидалось «' + w + '»' + (cur() ? ', а стоит «' + cur() + '»' : '')); i++; };
    function block(stop) {
      const b = [];
      while (i < T.length && !stop.includes(cur())) b.push(stmt());
      return b;
    }
    function stmt() {
      const w = cur();
      if (DIR[w]) { i++; return { k: 'go', d: w }; }
      if (w === 'закрасить') { i++; return { k: 'paint' }; }
      if (w === 'нц') {
        i++;
        if (cur() === 'пока') { i++; const c = or(); const b = block(['кц']); need('кц'); return { k: 'while', c, b }; }
        if (/^\d+$/.test(cur() || '')) { const n = +cur(); i++; need('раз'); const b = block(['кц']); need('кц'); return { k: 'rep', n, b }; }
        fail('после «нц» ожидалось «пока»');
      }
      if (w === 'если') {
        i++; const c = or(); need('то'); const a = block(['иначе', 'все']); let e = [];
        if (cur() === 'иначе') { i++; e = block(['все']); }
        need('все'); return { k: 'if', c, a, e };
      }
      fail('непонятная команда «' + w + '»');
    }
    function or() { let a = and(); while (cur() === 'или') { i++; const l = a, r = and(); a = s => l(s) || r(s); } return a; }
    function and() { let a = not(); while (cur() === 'и') { i++; const l = a, r = not(); a = s => l(s) && r(s); } return a; }
    function not() { if (cur() === 'не') { i++; const a = not(); return s => !a(s); } return atom(); }
    function atom() {
      if (cur() === '(') { i++; const a = or(); need(')'); return a; }
      const d = SIDE[cur()];
      if (d) {
        i++; let neg = false;
        if (cur() === 'не') { neg = true; i++; }
        if (cur() === 'свободно') { i++; return s => s.free(d) !== neg; }
        if (cur() === 'стена') { i++; return s => s.free(d) === neg; }
        fail('после стороны ожидалось «свободно»');
      }
      if (cur() === 'клетка') {
        i++; const w = cur(); i++;
        if (w === 'закрашена') return s => s.painted.has(s.r + ',' + s.c);
        if (w === 'чистая') return s => !s.painted.has(s.r + ',' + s.c);
        i--; fail('ожидалось «закрашена» или «чистая»');
      }
      fail('ожидалось условие' + (cur() ? ', а стоит «' + cur() + '»' : ''));
    }
    const prog = block([]);
    if (!prog.length) throw new Error('алгоритм пуст');
    return prog;
  }
  // h/v — длины [стена, проход, стена] горизонтальной (слева направо) и вертикальной (сверху вниз) стен
  function field(h, v) {
    const walls = new Set(), want = new Set();
    for (let c = 0; c < h[0] + h[1] + h[2]; c++) if (c < h[0] || c >= h[0] + h[1]) { walls.add('h0,' + c); want.add('0,' + c); }
    for (let r = 0; r < v[0] + v[1] + v[2]; r++) if (r < v[0] || r >= v[0] + v[1]) { walls.add('v' + r + ',0'); want.add(r + ',0'); }
    return { walls, want, r: 0, c: h[0] + h[1] + h[2] - 1 };
  }
  function run(prog, f) {
    let steps = 0;
    const s = { r: f.r, c: f.c, painted: new Set(), free(d) {
      const { r, c } = this;
      return !f.walls.has(d === 'вверх' ? 'h' + r + ',' + c : d === 'вниз' ? 'h' + (r + 1) + ',' + c : d === 'влево' ? 'v' + r + ',' + c : 'v' + r + ',' + (c + 1));
    } };
    const exec = b => { for (const x of b) {
      if (++steps > 20000) throw new Error('алгоритм не завершается');
      if (x.k === 'go') { if (!s.free(x.d)) throw new Error('Робот врезался в стену (команда «' + x.d + '»)'); s.r += DIR[x.d][0]; s.c += DIR[x.d][1]; }
      else if (x.k === 'paint') s.painted.add(s.r + ',' + s.c);
      else if (x.k === 'if') exec(x.c(s) ? x.a : x.e);
      else if (x.k === 'rep') for (let i = 0; i < x.n; i++) exec(x.b);
      else while (x.c(s)) { if (++steps > 20000) throw new Error('алгоритм не завершается'); exec(x.b); }
    } };
    try { exec(prog); } catch (e) { return { err: e.message }; }
    return { extra: [...s.painted].filter(x => !f.want.has(x)).length, miss: [...f.want].filter(x => !s.painted.has(x)).length };
  }
  function grade(src) {
    let prog;
    try { prog = parse(src); } catch (e) { return { score: 0, manual: true, notes: ['Не удалось разобрать алгоритм: ' + e.message + '. По критериям отдельные синтаксические ошибки допускаются – покажите решение учителю.'] }; }
    const sizes = [], R = [1, 2, 3];
    for (const a of R) for (const b of R) for (const c of R) sizes.push([a, b, c]);
    const cases = [[[3, 2, 2], [3, 2, 2]]];
    for (const h of sizes) for (const v of sizes) cases.push([h, v]);
    cases.push([[14, 3, 12], [13, 4, 15]], [[1, 12, 14], [12, 1, 1]], [[15, 1, 1], [1, 14, 16]]);
    let ok = 0, bad = null, crash = null, big = 0, noMiss = true;
    for (const [h, v] of cases) {
      const r = run(prog, field(h, v));
      if (r.err) { crash ||= { ...r, h, v }; continue; }
      if (!r.extra && !r.miss) ok++; else { bad ||= { ...r, h, v }; if (r.miss) noMiss = false; if (r.extra > 10 || r.miss > 10) big++; }
    }
    const at = x => ` (горизонтальная стена ${x.h.join('–')}, вертикальная ${x.v.join('–')}: стена–проход–стена в клетках)`;
    const notes = [`Верно на ${ok} из ${cases.length} полей с разными стенами и проходами.`];
    if (crash) notes.push('Ошибка: ' + crash.err + at(crash) + '.');
    if (bad) notes.push(`Лишних клеток: ${bad.extra}, пропущено: ${bad.miss}` + at(bad) + '.');
    if (!crash && big && noMiss) notes.push('Стены закрашены полностью, но закрашены и проходы: при проходе не длиннее 10 клеток эксперт мог бы поставить 1 балл.');
    return { score: ok === cases.length ? 2 : !crash && !big ? 1 : 0, notes };
  }
  return { grade, parse, run, field };
})();
if (typeof module !== 'undefined') module.exports = Robot;
