// Чтение файлов .odt, .odp, .ods и .xlsx прямо в браузере и проверка по критериям заданий 13 и 14.
const Office = (() => {
  async function unzip(buf) {
    const d = new DataView(buf), u = new Uint8Array(buf), out = {}; let e = buf.byteLength - 22;
    while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('файл повреждён или имеет другой формат');
    let p = d.getUint32(e + 16, true);
    for (let k = d.getUint16(e + 10, true); k--;) {
      const m = d.getUint16(p + 10, true), cs = d.getUint32(p + 20, true), nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true), lo = d.getUint32(p + 42, true);
      const name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)), st = lo + 30 + d.getUint16(lo + 26, true) + d.getUint16(lo + 28, true);
      out[name] = { m, data: u.subarray(st, st + cs) }; p += 46 + nl + xl + cl;
    }
    return out;
  }
  async function xml(z, name) {
    const f = z[name]; if (!f) return null;
    const s = f.m ? await new Response(new Blob([f.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(f.data);
    return new DOMParser().parseFromString(s, 'application/xml');
  }
  const all = (n, t) => n ? [...n.getElementsByTagName(t)] : [];
  const at = (n, a) => n?.getAttribute(a) ?? null;
  const near = (a, b, e) => Math.abs(a - b) <= e;
  const pt = v => { const m = /^(-?[\d.]+)(cm|mm|in|pt|px)$/.exec(v || ''); return m ? m[1] * { cm: 28.3465, mm: 2.83465, in: 72, pt: 1, px: .75 }[m[2]] : null; };
  const norm = s => s.replace(/[\u00a0\s]+/g, ' ').replace(/[–—−-]+/g, '–').replace(/[«»“”„"]/g, '"').trim();

  // ---------- 14: электронная таблица ----------
  async function grade14(buf, name, key) {
    const z = await unzip(buf), nums = [], charts = [];
    const extOds = !!z['content.xml'];
    if (extOds) {
      const c = await xml(z, 'content.xml');
      for (const t of all(c, 'table:table')) {
        for (const row of all(t, 'table:table-row')) { let col = 0; for (const x of row.children) {
          const v = at(x, 'office:value'); if (v !== null && col > 3) nums.push(+v);
          else if (col > 3 && /\d/.test(x.textContent)) nums.push(+x.textContent.replace(',', '.'));
          col += +(at(x, 'table:number-columns-repeated') || 1);
        } }
      }
      for (const n of Object.keys(z).filter(n => /^[^/]+\/content\.xml$/.test(n))) {
        const x = await xml(z, n), ch = all(x, 'chart:chart')[0]; if (!ch) continue;
        const vals = all(x, 'table:table-cell').map(q => at(q, 'office:value')).filter(v => v !== null).map(Number);
        charts.push({ pie: /circle|ring/.test(at(ch, 'chart:class') || ''), vals, legend: !!all(x, 'chart:legend').length, labels: all(x, 'style:chart-properties').some(q => /value/.test(at(q, 'chart:data-label-number') || '')) });
      }
    } else if (z['xl/workbook.xml']) {
      const ss = all(await xml(z, 'xl/sharedStrings.xml'), 'si').map(s => s.textContent);
      for (const n of Object.keys(z).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))) for (const c of all(await xml(z, n), 'c')) {
        if (/^[A-D]\d/.test(at(c, 'r') || '')) continue;
        const v = all(c, 'v')[0]?.textContent; if (v == null) continue;
        nums.push(+(at(c, 't') === 's' ? ss[+v] || '' : v).replace(',', '.'));
      }
      for (const n of Object.keys(z).filter(n => /^xl\/charts\/chart[^/]*\.xml$/.test(n))) {
        const x = await xml(z, n), t = (r, a) => all(x, a).concat(all(x, a.replace('c:', '')));
        charts.push({ pie: !!(t(0, 'c:pieChart').length + t(0, 'c:pie3DChart').length + t(0, 'c:doughnutChart').length), vals: t(0, 'c:val').flatMap(q => all(q, 'c:v').concat(all(q, 'v'))).map(q => +q.textContent), legend: !!t(0, 'c:legend').length, labels: t(0, 'c:showVal').some(q => at(q, 'val') !== '0') });
      }
    } else return { score: 0, notes: ['Нужен файл .ods или .xlsx.'] };
    const notes = []; let score = 0;
    const has = (v, e) => nums.some(x => near(x, v, e));
    if (has(key.a1, 1e-9)) { score++; notes.push('Вопрос 1 – верно.'); } else notes.push('Вопрос 1 – верного числа в таблице нет.');
    if (has(key.a2, .0051)) { score++; notes.push('Вопрос 2 – верно.'); } else notes.push('Вопрос 2 – верного среднего балла в таблице нет.');
    const same = c => key.pie.every(v => c.vals.includes(v)) && c.vals.filter(v => !key.pie.includes(v)).length === 0;
    const good = charts.find(c => c.pie && same(c) && c.legend && c.labels);
    if (good) { score++; notes.push('Диаграмма – верно.'); }
    else if (!charts.length) notes.push('Диаграмма в файле не найдена.');
    else {
      const c = charts.find(same) || charts.find(x => x.pie) || charts[0], w = [];
      if (!c.pie) w.push('она не круговая'); if (!same(c)) w.push('данные не совпадают с числом учеников трёх районов'); if (!c.legend) w.push('нет легенды'); if (!c.labels) w.push('нет числовых значений');
      notes.push('Диаграмма не засчитана: ' + w.join(', ') + '.');
    }
    return { score, notes };
  }

  // ---------- стили ODF ----------
  function styles(...docs) {
    const S = {}, D = {};
    for (const d of docs) if (d) {
      for (const s of all(d, 'style:style')) S[at(s, 'style:family') + '|' + at(s, 'style:name')] ||= s;
      for (const s of all(d, 'style:default-style')) D[at(s, 'style:family')] ||= s;
    }
    const props = s => { const o = {}; for (const k of s?.children || []) if (/-properties$/.test(k.nodeName)) for (const a of k.attributes) o[a.name] = a.value; const f = o['style:font-name'] || o['fo:font-family']; if (f) o.font = f; return o; };
    return (fam, name) => {
      const chain = []; let n = name, g = 0;
      while (n && S[fam + '|' + n] && g++ < 20) { chain.unshift(props(S[fam + '|' + n])); n = at(S[fam + '|' + n], 'style:parent-style-name'); }
      return Object.assign({}, props(D[fam]), ...chain);
    };
  }
  function size(base, own, parentSize) { // размер шрифта с учётом процентов
    const v = own['fo:font-size']; if (!v) return parentSize;
    return /%$/.test(v) ? parentSize * parseFloat(v) / 100 : pt(v);
  }
  function runs(p, st, fam = 'paragraph') { // [{t, b, i, u, s}]
    const P = st(fam, at(p, fam === 'paragraph' ? 'text:style-name' : 'presentation:style-name')), out = [];
    (function walk(n, a) {
      for (const k of n.childNodes) {
        if (k.nodeType === 3) out.push({ t: k.data, b: /bold|[6-9]00/.test(a['fo:font-weight'] || ''), i: /italic|oblique/.test(a['fo:font-style'] || ''), u: !!a['style:text-underline-style'] && a['style:text-underline-style'] !== 'none', s: pt(a['fo:font-size']) });
        else if (k.nodeName === 'text:s') out.push({ t: ' '.repeat(+(at(k, 'text:c') || 1)), sp: true });
        else if (k.nodeName === 'text:tab') out.push({ t: '\t', tab: true });
        else if (k.nodeName === 'text:line-break') out.push({ t: '\n', br: true });
        else if (/^text:(span|a)$/.test(k.nodeName)) { const o = {}, q = st('text', at(k, 'text:style-name')); for (const x in q) o[x] = q[x]; walk(k, { ...a, ...o }); }
      }
    })(p, P);
    return { P, R: out, text: out.map(r => r.t).join('') };
  }
  const words = R => { const w = []; let c = null; for (const r of R) for (const ch of r.t) { if (/\s/.test(ch)) { c = null; continue; } const f = (r.b ? 'b' : '') + (r.i ? 'i' : '') + (r.u ? 'u' : ''); if (!c) w.push(c = { t: '', f: {} }); c.t += ch; if (/[\p{L}\d]/u.test(ch)) c.f[f] = 1; } return w; };
  function dist(a, b) { let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; }

  // ---------- 13.2: текстовый документ ----------
  // образец: *жирный* _курсив_ ~подчёркнутый~
  const M = s => { const R = []; let b = 0, i = 0, u = 0; for (const c of s) { if (c === '*') b ^= 1; else if (c === '_') i ^= 1; else if (c === '~') u ^= 1; else R.push({ t: c, b: !!b, i: !!i, u: !!u }); } return R; };
  const MODEL = {
    head: 'ТРАНССИБИРСКАЯ МАГИСТРАЛЬ',
    ps: ['*Транссибирская магистраль*, также известная как _Транссиб_ или _Великий Сибирский путь_ (историческое название), – железная дорога, соединяющая ~Москву~ с крупнейшими городами Сибири и Дальнего Востока.', 'Это *_самая длинная_* железная дорога в мире, она проходит по территории двух частей света – _Европы_ и _Азии_.'],
    tb: [['~Строительство~'], ['*Начало*', '1891 г.'], ['*Завершение*', '1916 г.'], ['*Полная электрификация*', '2002 г.'], ['~Маршрут~'], ['*Длина, км*', '9288,2'], ['*Ширина колеи, мм*', '1520'], ['*Конечная станция*', '_«Владивосток»_']],
  };
  function fmtErr(R, model) { const a = words(R), b = words(M(model)); let n = 0; const key = w => Object.keys(w.f).sort().join('+'); for (const w of b) { const k = a.findIndex(x => norm(x.t) === norm(w.t)); if (k >= 0) { if (key(a[k]) !== key(w)) n++; a.splice(0, k + 1); } } return n; }
  async function grade13t(buf, name) {
    const z = await unzip(buf), c = await xml(z, 'content.xml'), sx = await xml(z, 'styles.xml');
    const body = all(c, 'office:text')[0];
    if (!body) return { score: 0, notes: ['Это не текстовый документ .odt.'] };
    const st = styles(c, sx), A = [], B = [];
    const flow = []; (function w(n) { for (const k of n.children) { if (/^text:(p|h)$/.test(k.nodeName)) flow.push({ p: k, ...runs(k, st) }); else if (k.nodeName === 'table:table') flow.push({ table: k }); else if (/^text:(section|list|list-item)$/.test(k.nodeName)) w(k); } })(body);
    const tab = flow.find(f => f.table), ti = flow.indexOf(tab), main = (ti < 0 ? flow : flow.slice(0, ti)).filter(f => !f.table), full = main.filter(f => f.text.trim());
    if (main.some((f, i) => !f.text.trim() && i > 0)) A.push('есть пустые абзацы вместо интервалов');
    const typos = (got, want) => dist(norm(got), norm(want));
    let present = false, tpresent = false;
    if (full.length !== 3) A.push(`до таблицы должно быть 3 абзаца (заголовок и два абзаца текста), найдено ${full.length}`);
    const [h, p1, p2] = full, want = [MODEL.head, ...MODEL.ps.map(s => s.replace(/[*_~]/g, ''))];
    if (h) {
      let e = 0; [h, p1, p2].forEach((f, i) => e += f ? typos(f.text, want[i]) : want[i].length);
      present = e < 60; if (e > 5) A.push(`текст отличается от образца (${e} знаков)`); else if (e) A.info = `опечаток в тексте: ${e} (допускается до 5)`;
      if (h.P['fo:text-align'] !== 'center') A.push('заголовок не выровнен по центру');
      const ps = [p1, p2].filter(Boolean);
      if (full.flatMap(f => f.R).some(r => r.s && r.t.trim() && !near(r.s, 14, .1))) A.push('шрифт основного текста не 14 пт');
      if (ps.some(f => f.P['fo:text-align'] !== 'justify')) A.push('абзацы не выровнены по ширине');
      if (ps.some(f => !near(pt(f.P['fo:text-indent']) ?? 0, 28.35, 1.6) || /^[\s\u00a0]/.test(f.text))) A.push('отступ первой строки не 1 см');
      if (ps.some(f => { const l = f.P['fo:line-height']; return /%$/.test(l || '') && (parseFloat(l) < 99 || parseFloat(l) > 151); })) A.push('междустрочный интервал вне диапазона 1–1,5');
      if (full.some(f => f.R.some(r => r.br))) A.push('строки разорваны вручную');
      const gap = (a, b) => (pt(a.P['fo:margin-bottom']) ?? 0) + (pt(b.P['fo:margin-top']) ?? 0), T = tab ? st('table', at(tab.table, 'table:style-name')) : {};
      const gaps = full.slice(1).map((f, i) => gap(full[i], f)); if (tab) gaps.push(gap(full.at(-1), { P: T }));
      if (gaps.some(g => g < 11.8 || g > 24.3)) A.push('интервал между абзацами (или перед таблицей) не 12–24 пт');
      const fe = fmtErr(h.R, MODEL.head) + (p1 ? fmtErr(p1.R, MODEL.ps[0]) : 0) + (p2 ? fmtErr(p2.R, MODEL.ps[1]) : 0); if (fe) A.push(`неверно выделены слова (жирный/курсив/подчёркивание): ${fe}`);
    }
    if (!tab) B.push('таблицы нет');
    else {
      const rows = all(tab.table, 'table:table-row').map(r => [...r.children].filter(x => x.nodeName === 'table:table-cell'));
      const get = x => { const q = all(x, 'text:p').concat(all(x, 'text:h')).map(p => runs(p, st)); return { q, text: q.map(a => a.text).join(' '), R: q.flatMap(a => [...a.R, { t: ' ' }]), v: st('table-cell', at(x, 'table:style-name'))['style:vertical-align'] }; };
      if (rows.length !== 8) B.push(`в таблице должно быть 8 строк, найдено ${rows.length}`);
      else {
        let e = 0, al = 0, v = 0, f = 0, s = 0, m = 0;
        MODEL.tb.forEach((w, i) => { const cs = rows[i].map(get); if (cs.length !== w.length) m++; w.forEach((t, j) => {
          const g = cs[j]; if (!g) { e += t.length; return; }
          e += typos(g.text, t.replace(/[*_~]/g, '')); f += fmtErr(g.R, t); if (g.v !== 'middle') v++;
          const a = g.q[0]?.P['fo:text-align'] || 'start', left = w.length === 2 && j === 1; if (left ? !/left|start|justify/.test(a) : a !== 'center') al++;
          if (g.R.some(r => r.s && r.t.trim() && !near(r.s, 14, .1))) s++;
        }); });
        tpresent = e < 40;
        if (m) B.push('ячейки в строках 1 и 5 должны быть объединены, остальные строки – из двух столбцов');
        if (e > 3) B.push(`текст таблицы отличается от образца (${e} знаков)`); if (f) B.push(`неверно выделены слова в таблице: ${f}`);
        if (al) B.push(`неверное горизонтальное выравнивание в ячейках: ${al}`); if (v) B.push(`нет вертикального выравнивания по центру в ячейках: ${v}`); if (s) B.push('шрифт в таблице не 14 пт');
      }
      const T = st('table', at(tab.table, 'table:style-name')), pl = all(sx, 'style:page-layout-properties')[0], tw = pl ? pt(at(pl, 'fo:page-width')) - (pt(at(pl, 'fo:margin-left')) || 0) - (pt(at(pl, 'fo:margin-right')) || 0) : null, w = pt(T['style:width']);
      const ml = pt(T['fo:margin-left']) || 0, mr = pt(T['fo:margin-right']) || 0;
      if (T['table:align'] !== 'center' && !(T['table:align'] === 'margins' && ml > 3 && near(ml, mr, 3))) B.push('таблица не выровнена по центру страницы');
      if (tw && w && w > tw - 3 && !(ml > 3 && mr > 3)) B.push('ширина таблицы не меньше ширины текста');
    }
    const a = A.length, b = B.length, score = !a && !b ? 2 : (a <= 3 && b <= 3 && present && tpresent) || (!a && present) || (!b && tpresent) ? 1 : 0;
    const notes = [a ? 'Основной текст: ' + A.join('; ') + '.' : 'Основной текст – нарушений не найдено.', b ? 'Таблица: ' + B.join('; ') + '.' : 'Таблица – нарушений не найдено.'];
    if (A.info) notes.push(A.info + '.');
    return { score, notes, manual: true };
  }

  // ---------- 13.1: презентация ----------
  async function grade13p(buf) {
    const z = await unzip(buf), c = await xml(z, 'content.xml'), sx = await xml(z, 'styles.xml'), pages = all(c, 'draw:page');
    if (!all(c, 'office:presentation').length) return { score: 0, notes: ['Это не презентация .odp.'] };
    const st = styles(c, sx), E = [], fonts = new Set();
    const pl = all(sx, 'style:page-layout').find(p => at(p, 'style:name') === at(all(sx, 'style:master-page').find(m => at(m, 'style:name') === at(pages[0], 'draw:master-page-name')), 'style:page-layout-name')), pp = all(pl, 'style:page-layout-properties')[0];
    if (pp && !near(pt(at(pp, 'fo:page-width')) / pt(at(pp, 'fo:page-height')), 16 / 9, .02)) E.push('формат слайдов не 16:9');
    if (pages.length !== 3) E.push(`слайдов должно быть 3, найдено ${pages.length}`);
    if (all(c, 'anim:par').some(a => at(a, 'presentation:preset-class'))) E.push('в презентации есть анимация');
    const obj = pg => [...pg.children].filter(x => /^draw:(frame|custom-shape|rect)$/.test(x.nodeName) && at(x, 'presentation:placeholder') !== 'true').map(x => {
      const img = !!all(x, 'draw:image').length, fam = at(x, 'presentation:style-name') ? 'presentation' : 'graphic', base = st(fam, at(x, fam === 'presentation' ? 'presentation:style-name' : 'draw:style-name')), sz = new Set();
      for (const p of all(x, 'text:p')) (function w(n, a) { for (const k of n.childNodes) { if (k.nodeType === 3 && k.data.trim()) { if (a['fo:font-size'] && !/%/.test(a['fo:font-size'])) sz.add(Math.round(pt(a['fo:font-size']))); if (a.font) fonts.add(a.font.replace(/['"\d]/g, '').trim()); } else if (k.nodeType === 1) w(k, k.nodeName === 'text:span' ? { ...a, ...st('text', at(k, 'text:style-name')) } : a); } })(p, { ...base, ...(at(p, 'text:style-name') ? st('paragraph', at(p, 'text:style-name')) : {}) });
      return { img, cls: at(x, 'presentation:class'), text: img ? '' : all(x, 'text:p').map(p => p.textContent).join(' ').trim(), sz, x: pt(at(x, 'svg:x')) || 0, y: pt(at(x, 'svg:y')) || 0, w: pt(at(x, 'svg:width')) || 0, h: pt(at(x, 'svg:height')) || 0 };
    }).filter(o => o.img || o.text);
    const S = pages.map(obj), sizeErr = (o, n) => o && o.sz.size && [...o.sz].some(v => v !== n);
    const title = s => s.find(o => o.cls === 'title') || s.filter(o => o.text).sort((a, b) => a.y - b.y)[0];
    if (S[0]) { const t = S[0].filter(o => o.text).sort((a, b) => a.y - b.y); if (t.length < 2) E.push('на титульном слайде нужны название и подзаголовок'); if (!/леопард/i.test(t.map(o => o.text).join(' '))) E.push('в названии нет темы «Леопард»'); if (sizeErr(t[0], 40)) E.push('название презентации не 40 пт'); if (sizeErr(t[1], 24)) E.push('подзаголовок титульного слайда не 24 пт'); }
    [[1, 2], [2, 3]].forEach(([i, n]) => { const s = S[i]; if (!s) return; const t = title(s), tx = s.filter(o => o.text && o !== t), im = s.filter(o => o.img);
      if (!t) E.push(`на слайде ${i + 1} нет заголовка`); if (im.length !== n) E.push(`на слайде ${i + 1} должно быть изображений: ${n}, найдено ${im.length}`); if (tx.length !== n) E.push(`на слайде ${i + 1} должно быть текстовых блоков: ${n}, найдено ${tx.length}`);
      if (sizeErr(t, 24)) E.push(`заголовок слайда ${i + 1} не 24 пт`); if (tx.some(o => sizeErr(o, 20))) E.push(`текст на слайде ${i + 1} не 20 пт`);
      const hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 6 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 6; if (im.some((a, k) => s.some(b => b !== a && (!b.img || im.indexOf(b) > k) && hit(a, b)))) E.push(`на слайде ${i + 1} объекты накладываются друг на друга`); });
    if (fonts.size > 1) E.push('использовано несколько шрифтов: ' + [...fonts].join(', '));
    return { score: !E.length ? 2 : E.length === 1 ? 1 : 0, manual: true, notes: [E.length ? 'Замечания: ' + E.join('; ') + '.' : 'Структура, размеры шрифта и расположение – нарушений не найдено.', 'Соответствие текста и картинок теме, единый стиль и пропорции изображений проверяет учитель.'] };
  }
  return { grade14, grade13t, grade13p };
})();
