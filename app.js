// Ход экзамена: таймер, черновые ответы, бланк ответов № 1, файлы к заданиям 13–16, проверка.
{
const MIN = 150, KEY = 'oge-inf-2027-v1', $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const K = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(window.KEYDATA), c => c.charCodeAt(0))));
let S = { a: {}, d: {}, t: {}, v13: '13.1' };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

// файлы переживают перезагрузку страницы в IndexedDB
const F = {};
const idb = new Promise(r => { try { const q = indexedDB.open(KEY, 1); q.onupgradeneeded = () => q.result.createObjectStore('f'); q.onsuccess = () => r(q.result); q.onerror = () => r(null); } catch { r(null); } });
const store = async (k, v) => { const d = await idb; if (d) { const o = d.transaction('f', 'readwrite').objectStore('f'); v ? o.put(v, k) : o.delete(k); } };
const loadFiles = async () => { const d = await idb; if (!d) return; await Promise.all([13, 14, 15, 16].map(k => new Promise(r => { const q = d.transaction('f').objectStore('f').get(k); q.onsuccess = () => { if (q.result) F[k] = q.result; r(); }; q.onerror = r; }))); };

const clean = v => v.toUpperCase().replace(/[\s.,;]+/g, '');
const norm = v => clean(v).replace(/Ё/g, 'Е');
const CELLS = 15;
$('#rows').innerHTML = [...Array(12)].map((_, i) => `<label class="row"><span>${i + 1}</span><input class="cells" id="a${i + 1}" data-a="${i + 1}" maxlength="${CELLS}" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Бланк: ответ на задание ${i + 1}"></label>`).join('');
const fit = () => document.querySelectorAll('.cells').forEach(e => { const w = e.clientWidth / CELLS; if (!w) return; const c = fit.c ||= document.createElement('canvas').getContext('2d'); c.font = getComputedStyle(e).font; const g = c.measureText('0').width; e.style.setProperty('--cw', w + 'px'); e.style.letterSpacing = w - g + 'px'; e.style.paddingLeft = (w - g) / 2 + 'px'; });
addEventListener('resize', fit);

document.querySelectorAll('[data-a]').forEach(e => { e.value = S.a[e.dataset.a] || ''; e.addEventListener('input', () => { const p = e.selectionStart, c = clean(e.value); if (c !== e.value) { e.value = c; e.setSelectionRange(p, p); } S.a[e.dataset.a] = c; save(); }); });
// стрелки вниз/вверх и Enter переводят на соседнюю строку бланка
$('#rows').addEventListener('keydown', e => {
  const step = e.key === 'ArrowDown' || e.key === 'Enter' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (!step || !e.target.dataset.a) return;
  e.preventDefault(); const n = $('#a' + (+e.target.dataset.a + step)); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
});
document.querySelectorAll('[data-d]').forEach(e => { e.value = S.d[e.dataset.d] || ''; e.addEventListener('input', () => { S.d[e.dataset.d] = e.value; save(); }); });
document.querySelectorAll('textarea[data-t]').forEach(e => { e.value = S.t[e.dataset.t] || ''; e.addEventListener('input', () => { S.t[e.dataset.t] = e.value; save(); show(); });
  e.addEventListener('keydown', k => { if (k.key === 'Tab' && !k.shiftKey) { k.preventDefault(); e.setRangeText('    ', e.selectionStart, e.selectionEnd, 'end'); e.dispatchEvent(new Event('input')); } }); });

const EXT = { 13: () => S.v13 === '13.1' ? ['odp'] : ['odt'], 14: () => ['ods', 'xlsx'], 15: () => ['kum', 'txt'], 16: () => ['py', 'txt'] };
function show() {
  for (const k of [13, 14, 15, 16]) {
    const f = F[k], p = $('#h' + k), ok = f && EXT[k]().includes(f.name.split('.').pop().toLowerCase());
    p.className = f ? (ok ? 'has' : 'warn') : 'has';
    p.textContent = f ? (ok ? 'Файл: ' + f.name : `Файл ${f.name} не подходит, нужен .${EXT[k]().join(' или .')}`) : (k > 14 && (S.t[k] || '').trim() ? 'Записано в поле под заданием ' + k : '');
    $('#f' + k).accept = EXT[k]().map(x => '.' + x).join(',');
    $('#x' + k).hidden = !f;
  }
}
for (const k of [13, 14, 15, 16]) {
  $('#f' + k).addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; F[k] = { name: f.name, buf: await f.arrayBuffer() }; store(k, F[k]); show(); });
  $('#x' + k).addEventListener('click', () => { delete F[k]; store(k); $('#f' + k).value = ''; show(); });
}
document.querySelectorAll('[name=v13]').forEach(e => { e.checked = e.value === S.v13; e.addEventListener('change', () => { S.v13 = e.value; save(); show(); }); });
$('#who').value = S.who || ''; $('#who').addEventListener('input', e => { S.who = e.target.value; save(); });

const view = v => { for (const x of ['start', 'exam', 'result']) $('#' + x).hidden = x !== v; $('#tools').hidden = v !== 'exam'; if (v === 'exam') { fit(); show(); } };
const left = () => S.t0 + MIN * 6e4 - Date.now(), two = n => String(n).padStart(2, '0');
let timer;
function tick() {
  const ms = Math.max(0, left()), s = Math.ceil(ms / 1000);
  $('#clock').textContent = `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
  $('#clock').classList.toggle('low', s <= 300);
  const w = s <= 300 ? '5' : s <= 1800 ? '30' : '';
  if (w && tick.w !== w) { tick.w = w; $('#say').textContent = `До окончания экзамена осталось ${w} минут.`; }
  if (ms <= 0) finish(true);
}
const go = () => { warmUp(); view('exam'); tick(); clearInterval(timer); timer = setInterval(tick, 500); };
$('#begin').addEventListener('click', () => { S.t0 = Date.now(); save(); go(); scrollTo(0, 0); });
$('#toggle').addEventListener('click', () => { const o = $('.blank').classList.toggle('open'); $('#toggle').textContent = o ? 'Закрыть бланк' : 'Бланк ответов'; fit(); });
$('#stop').addEventListener('click', () => {
  const draft = [], empty = []; for (let i = 1; i <= 12; i++) if (!S.a[i]) ((S.d[i] || '').trim() ? draft : empty).push(i);
  const nof = [13, 14, 15, 16].filter(k => !F[k] && !(k > 14 && (S.t[k] || '').trim()));
  $('#ask').innerHTML = (draft.length ? `<p class="warn"><b>Не перенесены в бланк ответы на задания: ${draft.join(', ')}.</b> Проверяется только бланк.</p>` : '') + (empty.length ? `<p>Нет ответа на задания: ${empty.join(', ')}.</p>` : '') + (nof.length ? `<p>Не приложены файлы к заданиям: ${nof.join(', ')}.</p>` : '') + '<p>После завершения изменить ответы будет нельзя.</p>';
  $('#sure').showModal();
});
$('#back').addEventListener('click', () => $('#sure').close());
$('#yes').addEventListener('click', () => { $('#sure').close(); finish(false); });

const text = buf => { const u = new Uint8Array(buf); if (u[0] === 255 && u[1] === 254) return new TextDecoder('utf-16le').decode(u); if (u[0] === 254 && u[1] === 255) return new TextDecoder('utf-16be').decode(u); try { return new TextDecoder('utf-8', { fatal: true }).decode(u); } catch { return new TextDecoder('windows-1251').decode(u); } };
const source = k => F[k] ? text(F[k].buf) : (S.t[k] || '');
// Python загружается заранее, во время экзамена, чтобы к проверке уже быть готовым
let warm = null;
function warmUp() {
  if (warm) return warm;
  let w; try { w = new Worker('py-worker.js?3'); } catch { return null; }
  const me = warm = { w, state: 'load' };
  me.ready = new Promise(r => { me.done = r; });
  w.onmessage = ({ data: m }) => { if (m.ready) { me.state = 'ok'; me.done(true); } else if (m.fail) { me.state = 'bad'; me.done(false); } };
  w.onerror = () => { me.state = 'bad'; me.done(false); };
  return me;
}
async function python(code) {
  if (warm?.state === 'bad') warm = null;
  const me = warmUp(), fail = () => { me?.w.terminate(); warm = null; return { score: null, retry: true, notes: ['Среда Python не загрузилась, поэтому программа пока не проверена. Остальные баллы посчитаны. Нажмите «Проверить задание 16 ещё раз» или покажите программу учителю.'] }; };
  if (!me || !await Promise.race([me.ready, new Promise(r => setTimeout(r, 180000, false))])) return fail();
  const T = K.tests, notes = []; let ok = 0;
  for (let i = 0; i < T.length; i++) {
    const m = await new Promise(r => { const to = setTimeout(r, 5000, null); me.w.onmessage = ({ data }) => { clearTimeout(to); r(data); }; me.w.postMessage({ i, code, input: [...T[i][0], 0].join('\n') + '\n' }); });
    if (!m) { me.w.terminate(); warm = null; return { score: 0, notes: [...notes, `Тест ${i + 1}: программа не завершилась за 5 секунд (бесконечный цикл?).`] }; }
    const good = !m.err && m.out.trim() === String(T[i][1]); if (good) ok++;
    notes.push(`Тест ${i + 1} (${T[i][0].join(', ')}, 0): ` + (good ? 'верно' : m.err ? 'ошибка ' + m.err : `ответ «${m.out.trim().slice(0, 60)}», а нужно ${T[i][1]}`) + '.');
  }
  return { score: ok === T.length ? 2 : ok === T.length - 1 ? 1 : 0, notes };
}
const PENDING = { score: null, pending: true, notes: ['Запускаем программу на Python… Остальные баллы уже посчитаны.'] };
async function check() {
  const R = {}, say = t => $('#say2').textContent = t;
  for (let i = 1; i <= 12; i++) { const a = S.a[i] || ''; R[i] = { score: +(norm(a) === norm(K.a[i])), max: 1, mine: a, right: K.a[i] }; }
  const bad = e => ({ score: 0, manual: true, notes: ['Файл не удалось прочитать: ' + e.message + '.'] }), none = { score: 0, notes: ['Ответ не представлен.'] };
  const okext = k => F[k] && EXT[k]().includes(F[k].name.split('.').pop().toLowerCase()), wrong = k => ({ score: 0, notes: [`Файл ${F[k].name} – не тот формат, который указан в условии.`] });
  say('Проверяем задания 13 и 14…');
  R[13] = !F[13] ? none : !okext(13) ? wrong(13) : await (S.v13 === '13.1' ? Office.grade13p : Office.grade13t)(F[13].buf).catch(bad);
  R[14] = !F[14] ? none : !okext(14) ? wrong(14) : await Office.grade14(F[14].buf, F[14].name, K.t14).catch(bad);
  R[15] = none; if (source(15).trim()) try { R[15] = Robot.grade(source(15)); } catch (e) { R[15] = bad(e); }
  R[16] = !source(16).trim() ? none : PENDING;
  for (const [k, max] of [[13, 2], [14, 3], [15, 2], [16, 2]]) R[k] = { ...R[k], max };
  say(''); return R;
}
const mark = n => n >= 17 ? 5 : n >= 11 ? 4 : n >= 5 ? 3 : 2;
async function finish(auto) {
  if (S.t1) return; S.t1 = Math.min(Date.now(), S.t0 + MIN * 6e4); S.auto = auto; save(); clearInterval(timer);
  if ($('#sure').open) $('#sure').close();
  await grade();
}
async function grade() {
  view('result'); scrollTo(0, 0); $('#report').hidden = true; $('#wait').hidden = false;
  S.r = await check(); save(); render(); await grade16();
}
async function grade16() { // остальной отчёт всё это время остаётся на экране
  if (S.r[16].score !== null) return;
  S.r[16] = { ...PENDING, max: 2 }; render();
  S.r[16] = { ...await python(source(16)), max: 2 }; save(); render();
}
// Пока не все баллы проставлены или подтверждены, отметка не заключительная
function open(R) {
  const no = [], maybe = [], name = k => k === 13 ? S.v13 : k;
  for (const k of [13, 14, 15, 16]) if (R[k].score === null) no.push(name(k)); else if (R[k].manual) maybe.push(name(k));
  if (!no.length && !maybe.length) return '';
  return 'Оценка не заключительная.' + (no.length ? ` Балл за задание ${no.join(', ')} ещё не выставлен.` : '') + (maybe.length ? ` Баллы за ${maybe.length > 1 ? 'задания' : 'задание'} ${maybe.join(', ')} должен подтвердить учитель.` : '');
}
function render() {
  $('#wait').hidden = true; $('#report').hidden = false;
  const R = S.r, sum = Object.values(R).reduce((s, r) => s + (r.score || 0), 0), m = Math.round((S.t1 - S.t0) / 6e4);
  $('#sum').textContent = sum; $('#mark').textContent = mark(sum); $('#spent').textContent = `${Math.floor(m / 60)}:${two(m % 60)}`;
  $('#auto').hidden = !S.auto; $('#whoR').textContent = S.who || '';
  $('#p1').innerHTML = [...Array(12)].map((_, i) => { const r = R[i + 1], d = (S.d[i + 1] || '').trim(); return `<tr><td>${i + 1}</td><td>${esc(r.mine) || '–'}${!r.mine && d ? `<p class="src">в черновике: ${esc(d)}</p>` : ''}</td><td>${esc(r.right)}</td><td class="${r.score ? 'g' : 'b'}">${r.score}</td></tr>`; }).join('');
  $('#p2').innerHTML = [13, 14, 15, 16].map(k => { const r = R[k]; return `<tr><td>${k === 13 ? S.v13 : k}</td><td>${r.notes.map(n => `<p>${esc(n)}</p>`).join('')}${r.manual ? '<p class="src">Балл предварительный: нужна проверка учителя.</p>' : ''}</td><td class="${r.score ? 'g' : 'b'}">${r.score ?? '?'} из ${r.max}</td></tr>`; }).join('');
  $('#again').hidden = !R[16].retry; const w = open(R); $('#part').hidden = !w; $('#part').textContent = w; $('#markT').textContent = w ? 'отметка (не заключительная)' : 'отметка';
}
$('#again').addEventListener('click', grade16);
$('#copy').addEventListener('click', async () => {
  const R = S.r, sum = Object.values(R).reduce((s, r) => s + (r.score || 0), 0);
  const t = [`Пробный ОГЭ по информатике${S.who ? ' – ' + S.who : ''}`, `Начало: ${new Date(S.t0).toLocaleString('ru-RU')}, время работы: ${$('#spent').textContent}${S.auto ? ' (время вышло)' : ''}`, `Баллы: ${sum} из 21, отметка: ${mark(sum)}`, open(R), '',
    ...[...Array(12)].map((_, i) => `${i + 1}. ${R[i + 1].mine || '–'} ${R[i + 1].score ? '(верно)' : `(неверно, правильно ${R[i + 1].right})`}`), ...[13, 14, 15, 16].map(k => `${k === 13 ? S.v13 : k}. ${R[k].score ?? '?'} из ${R[k].max}. ${R[k].notes.join(' ')}`),
    ...[15, 16].filter(k => source(k).trim()).map(k => `\nРешение ${k}:\n${source(k).trim()}`)].join('\n');
  try { await navigator.clipboard.writeText(t); $('#copied').textContent = 'Скопировано – вставьте в сообщение учителю.'; } catch { $('#raw').hidden = false; $('#raw').value = t; $('#raw').select(); $('#copied').textContent = 'Скопируйте текст из поля ниже.'; }
});
$('#reset').addEventListener('click', () => $('#wipe').showModal());
$('#keep').addEventListener('click', () => $('#wipe').close());
$('#clear').addEventListener('click', async () => { localStorage.removeItem(KEY); const who = S.who; for (const k of [13, 14, 15, 16]) await store(k); try { localStorage.setItem(KEY, JSON.stringify({ who })); } catch {} setTimeout(() => location.reload(), 200); });

loadFiles().then(() => { if (S.t1) { S.r ? (view('result'), render(), grade16()) : grade(); } else if (S.t0) { left() > 0 ? go() : finish(true); } else view('start'); });
}
