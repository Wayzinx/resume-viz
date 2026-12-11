/* ============================================================
   Viz —— 这个站点的迷你框架（无依赖、无构建）
   模块通过 Viz.register({...}) 注册；页面生命周期由 Scope 管理：
   离开页面 / 切换步骤时，Scope 上挂的定时器、动画、监听器全部自动清理。
   ============================================================ */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const TONES = ['blue', 'orange', 'aqua', 'yellow', 'magenta', 'green', 'violet', 'red', 'gray', 'good', 'warn', 'serious', 'bad'];

  const GROUPS = [
    { id: 'ai', name: 'AI 测试提效', tone: 'violet' },
    { id: 'eval', name: 'Agent 评测体系', tone: 'orange' },
    { id: 'qa', name: '业务质量保障', tone: 'blue' },
  ];
  // 侧栏顺序（也是「上一个 / 下一个」的顺序）
  const ORDER = [
    'knowledge', 'llmwiki', 'codegraph', 'casegen', 'datacli', 'case2auto', 'caserun', 'ailoop',
    'evalbase', 'skillgate', 'regress',
    'redis', 'jobmanager', 'drill', 'sixsteps',
  ];

  /* ---------------- DOM 小工具 ---------------- */
  function applyAttrs(el, attrs) {
    if (!attrs) return;
    for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.setAttribute('class', v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'data') { for (const d in v) el.dataset[d] = v[d]; }
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  function appendKids(el, kids) {
    for (const k of kids) {
      if (k == null || k === false) continue;
      if (Array.isArray(k)) appendKids(el, k);
      else if (k instanceof Node) el.appendChild(k);
      else el.appendChild(document.createTextNode(String(k)));
    }
  }
  /** h('div', {class:'x', onclick: fn, html:'<b>..</b>'}, child, 'text', [more]) */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    applyAttrs(el, attrs);
    appendKids(el, kids);
    return el;
  }
  /** s('circle', {cx:1, cy:2, r:3}) —— SVG 版 h */
  function s(tag, attrs, ...kids) {
    const el = document.createElementNS(NS, tag);
    applyAttrs(el, attrs);
    appendKids(el, kids);
    return el;
  }
  /** 把一段 HTML 字符串变成节点（只用于我们自己写的静态文案） */
  function html(str) {
    const t = document.createElement('template');
    t.innerHTML = str;
    return t.content;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const isPlain = (o) => o && typeof o === 'object' && !(o instanceof Node) && !Array.isArray(o);

  /* ---------------- Scope：生命周期 ---------------- */
  class Scope {
    constructor(parent) {
      this.dead = false;
      this._timers = new Set();
      this._stops = new Set();
      this._kids = new Set();
      this.parent = parent || null;
      if (parent) parent._kids.add(this);
    }
    /** await scope.sleep(600)；scope 被销毁后永远不会 resolve（后面的代码不再执行） */
    sleep(ms) {
      return new Promise((res) => {
        if (this.dead) return;
        const id = setTimeout(() => { this._timers.delete(id); if (!this.dead) res(); }, ms);
        this._timers.add(id);
      });
    }
    timeout(fn, ms) {
      const id = setTimeout(() => { this._timers.delete(id); if (!this.dead) fn(); }, ms);
      this._timers.add(id);
      return () => { clearTimeout(id); this._timers.delete(id); };
    }
    interval(fn, ms) {
      const id = setInterval(() => { if (!this.dead) fn(); }, ms);
      const stop = () => { clearInterval(id); this._stops.delete(stop); };
      this._stops.add(stop);
      return stop;
    }
    /** 每帧回调 fn(dt 毫秒, t 累计毫秒)；fn 返回 false 则停止。返回 stop 函数 */
    raf(fn) {
      let id = 0, last = 0, total = 0, on = true;
      const tick = (now) => {
        if (!on || this.dead) return;
        const dt = last ? Math.min(64, now - last) : 16;
        last = now; total += dt;
        if (fn(dt, total) === false) { stop(); return; }
        id = requestAnimationFrame(tick);
      };
      const stop = () => { on = false; cancelAnimationFrame(id); this._stops.delete(stop); };
      this._stops.add(stop);
      id = requestAnimationFrame(tick);
      return stop;
    }
    on(target, ev, fn, opts) {
      target.addEventListener(ev, fn, opts);
      const off = () => { target.removeEventListener(ev, fn, opts); this._stops.delete(off); };
      this._stops.add(off);
      return off;
    }
    onDispose(fn) { this._stops.add(fn); }
    child() { return new Scope(this); }
    dispose() {
      if (this.dead) return;
      this.dead = true;
      this._kids.forEach((k) => k.dispose());
      this._timers.forEach((id) => clearTimeout(id));
      Array.from(this._stops).forEach((fn) => { try { fn(); } catch (e) { /* ignore */ } });
      this._timers.clear(); this._stops.clear(); this._kids.clear();
      if (this.parent) this.parent._kids.delete(this);
    }
  }

  /* ---------------- 补间动画 ---------------- */
  const EASE = {
    linear: (t) => t,
    in: (t) => t * t,
    out: (t) => 1 - (1 - t) * (1 - t),
    inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    back: (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  };
  /** tween(scope, {from:0, to:1, dur:600, ease:'inOut', step(v, p){}}) → Promise */
  function tween(scope, o) {
    const from = o.from == null ? 0 : o.from, to = o.to == null ? 1 : o.to;
    const dur = Math.max(1, o.dur || 600), ease = EASE[o.ease || 'inOut'] || EASE.inOut;
    return new Promise((res) => {
      let t = 0;
      o.step && o.step(from, 0);
      scope.raf((dt) => {
        t += dt;
        const p = clamp(t / dur, 0, 1);
        o.step && o.step(lerp(from, to, ease(p)), p);
        if (p >= 1) { res(); return false; }
      });
    });
  }
  /** 数字滚动：countTo(scope, el, 235, {dur:900, fmt: v => v.toFixed(0)}) */
  function countTo(scope, el, to, o) {
    o = o || {};
    const fmt = o.fmt || ((v) => String(Math.round(v)));
    return tween(scope, { from: o.from || 0, to, dur: o.dur || 900, ease: 'out', step: (v) => { el.textContent = fmt(v); } });
  }
  /** 元素第一次进入视口时触发一次 */
  function whenVisible(scope, el, fn, threshold) {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    const io = new IntersectionObserver((ents) => {
      if (ents.some((e) => e.isIntersecting)) { io.disconnect(); if (!scope.dead) fn(); }
    }, { threshold: threshold == null ? 0.25 : threshold });
    io.observe(el);
    scope.onDispose(() => io.disconnect());
  }

  /* ---------------- 通用 UI 组件 ---------------- */
  let secNo = 0;
  /** section('标题', {hint:'副标题'}?, ...children) */
  function section(title, ...kids) {
    let opt = {};
    if (isPlain(kids[0])) opt = kids.shift();
    secNo += 1;
    const el = h('section', { class: 'sec', id: opt.id },
      h('div', { class: 'sec-h' },
        h('span', { class: 'no' }, String(secNo).padStart(2, '0')),
        h('h2', null, title),
        opt.hint ? h('span', { class: 'hint' }, opt.hint) : null));
    appendKids(el, kids);
    return el;
  }
  const CO_ICON = { info: '💡', analogy: '🧩', good: '✅', warn: '⚠️', bad: '⛔', idea: '🎯', say: '🎤', pit: '🕳️' };
  const CO_TONE = { info: 'blue', analogy: 'violet', good: 'good', warn: 'warn', bad: 'bad', idea: 'aqua', say: 'orange', pit: 'serious' };
  /** callout('analogy' | 'info' | 'good' | 'warn' | 'bad' | 'idea' | 'say' | 'pit', 标题, 正文HTML或节点) */
  function callout(kind, title, body) {
    return h('div', { class: 'callout tone-' + (CO_TONE[kind] || 'blue') },
      h('div', { class: 'co-ico' }, CO_ICON[kind] || '💡'),
      h('div', { class: 'grow' },
        title ? h('div', { class: 'co-t' }, title) : null,
        typeof body === 'string' ? h('div', { class: 'co-b', html: body }) : h('div', { class: 'co-b' }, body)));
  }
  function chip(text, tone, plain) { return h('span', { class: 'chip' + (tone ? ' tone-' + tone : '') + (plain ? ' plain' : '') }, text); }
  /** btn('文字', {onClick, kind:'primary'|'tone', tone:'blue', sm:true, title}) */
  function btn(text, o) {
    o = o || {};
    return h('button', { type: 'button', class: 'btn' + (o.kind ? ' ' + o.kind : '') + (o.sm ? ' sm' : '') + (o.tone ? ' tone-' + o.tone : '') + (o.class ? ' ' + o.class : ''), title: o.title, onclick: o.onClick }, text);
  }
  /** seg({options:[{value,label}], value, onChange}) → 分段选择器，返回元素（el.value / el.set(v)） */
  function seg(o) {
    const el = h('div', { class: 'seg', role: 'tablist' });
    const bs = o.options.map((op) => {
      const b = h('button', { type: 'button', onclick: () => { el.set(op.value); o.onChange && o.onChange(op.value); } }, op.label);
      el.appendChild(b);
      return b;
    });
    el.set = (v) => { el.value = v; bs.forEach((b, i) => b.classList.toggle('on', o.options[i].value === v)); };
    el.set(o.value == null ? o.options[0].value : o.value);
    return el;
  }
  /** slider({label, min, max, step, value, fmt, onInput}) */
  function slider(o) {
    const fmt = o.fmt || ((v) => String(v));
    const out = h('output', null, fmt(o.value));
    const input = h('input', { type: 'range', min: o.min, max: o.max, step: o.step || 1, value: o.value });
    input.addEventListener('input', () => { const v = Number(input.value); out.textContent = fmt(v); o.onInput && o.onInput(v); });
    const el = h('label', { class: 'slider' }, o.label ? h('span', null, o.label) : null, input, out);
    el.input = input;
    el.set = (v) => { input.value = v; out.textContent = fmt(v); };
    return el;
  }
  /** metrics([{v:'200/235', u:'条', l:'可自动执行', n:'口径说明', tone:'aqua'}]) */
  function metrics(items) {
    return h('div', { class: 'metrics' }, items.map((m) =>
      h('div', { class: 'metric' + (m.tone ? ' tone-' + m.tone : '') },
        h('div', { class: 'mv' }, m.v, m.u ? h('small', null, m.u) : null),
        h('div', { class: 'ml' }, m.l),
        m.n ? h('div', { class: 'mn', html: m.n }) : null)));
  }
  /** cards([{icon, title, html, tone}], cols=3) */
  function cards(items, cols) {
    return h('div', { class: 'grid c' + (cols || 3) }, items.map((c) =>
      h('div', { class: 'card' + (c.tone ? ' tinted tone-' + c.tone : '') },
        c.icon ? h('span', { class: 'card-ico' }, c.icon) : null,
        c.title ? h('h4', null, c.title) : null,
        typeof c.html === 'string' ? h('div', { class: 'small', html: c.html, style: { color: 'var(--text-2)', fontSize: '14px' } }) : c.html)));
  }
  /** tabs(scope, [{label, render(el, scope)}]) —— 切换时重新渲染，旧 tab 的动画自动清理 */
  function tabs(scope, items) {
    const head = h('div', { class: 'tabs-h' }), body = h('div', { class: 'tabs-b' });
    let cur = null;
    const bs = items.map((it, i) => {
      const b = h('button', { type: 'button', onclick: () => show(i) }, it.label);
      head.appendChild(b);
      return b;
    });
    function show(i) {
      if (cur) cur.dispose();
      cur = scope.child();
      bs.forEach((b, j) => b.classList.toggle('on', i === j));
      body.innerHTML = '';
      const inner = h('div', { class: 'fade-in' });
      body.appendChild(inner);
      items[i].render(inner, cur);
    }
    show(0);
    const el = h('div', { class: 'tabs' }, head, body);
    el.show = show;
    return el;
  }
  /** quiz({q:'问题', opts:[{t:'选项', ok:true, why:'解释'}]}) */
  function quiz(o) {
    const why = h('div', { class: 'qw' });
    const box = h('div', { class: 'qo' });
    o.opts.forEach((op) => {
      const b = h('button', { type: 'button' }, op.t);
      b.addEventListener('click', () => {
        b.classList.add(op.ok ? 'ok' : 'no');
        if (!op.ok) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
        why.innerHTML = (op.ok ? '✅ 对了。' : '❌ 再想想。') + (op.why || '');
        why.classList.add('show');
      });
      box.appendChild(b);
    });
    return h('div', { class: 'quiz' }, h('div', { class: 'qq' }, '🤔 ' + o.q), box, why);
  }
  /** beforeAfter({before:{title, html}, after:{title, html}}) */
  function beforeAfter(o) {
    const mk = (side, tone, tag) => h('div', { class: 'card tinted tone-' + tone },
      h('h4', null, chip(tag, tone), side.title || ''),
      typeof side.html === 'string' ? h('div', { html: side.html, style: { fontSize: '14px', color: 'var(--text-2)' } }) : side.html);
    return h('div', { class: 'ba' }, mk(o.before, 'bad', o.beforeTag || '之前'), h('div', { class: 'ba-arrow' }, '→'), mk(o.after, 'good', o.afterTag || '之后'));
  }
  /** code('纯文本') 或 code({html:'带 <span class="k"> 高亮的 HTML'}) */
  function code(src) {
    return typeof src === 'string' ? h('pre', { class: 'codeblock' }, src) : h('pre', { class: 'codeblock', html: src.html });
  }
  /** legend([{tone:'blue', label:'新消息', shape:'dot'|'line'|'box'}]) */
  function legend(items) {
    return h('div', { class: 'legend' }, items.map((it) => h('span', { class: 'tone-' + it.tone }, h('i', { class: it.shape || '' }), it.label)));
  }
  /** table(['列1','列2'], [[a,b],[c,d]]) —— 单元格可以是字符串(HTML)或节点 */
  function table(head, rows) {
    const cell = (tag, v) => (v instanceof Node ? h(tag, null, v) : h(tag, { html: v == null ? '' : String(v) }));
    return h('table', { class: 'tbl' },
      h('thead', null, h('tr', null, head.map((c) => cell('th', c)))),
      h('tbody', null, rows.map((r) => h('tr', null, r.map((c) => cell('td', c))))));
  }
  /** stage({bar:[...], body:el, foot:[...], flush:true, dotgrid:true}) → {el, bar, body, foot} */
  function stage(o) {
    o = o || {};
    const bar = o.bar ? h('div', { class: 'stage-bar' }, o.bar) : null;
    const body = h('div', { class: 'stage-body' + (o.flush ? ' flush' : '') + (o.dotgrid ? ' dotgrid' : '') }, o.body);
    const foot = o.foot ? h('div', { class: 'stage-foot' }, o.foot) : null;
    const el = h('div', { class: 'stage' + (o.class ? ' ' + o.class : '') }, bar, body, foot);
    return { el, bar, body, foot };
  }
  /** bars(scope, {items:[{label, value, display, note, tone}], max}) —— 横向条形对比（进入视口时生长） */
  function bars(scope, o) {
    const max = o.max || Math.max.apply(null, o.items.map((i) => i.value));
    const fills = [];
    const el = h('div', { class: 'bars' }, o.items.map((it) => {
      const f = h('div', { class: 'bf' });
      fills.push([f, (it.value / max) * 100]);
      return h('div', { class: 'bar-row' + (it.tone ? ' tone-' + it.tone : ''), title: it.label + '：' + (it.display || it.value) + (it.note ? '（' + it.note + '）' : '') },
        h('div', { class: 'bl' }, it.label),
        h('div', { class: 'bt' }, f, h('span', { class: 'bv' }, it.display || String(it.value)), it.note ? h('span', { class: 'bn' }, it.note) : null));
    }));
    el.grow = () => fills.forEach(([f, p]) => { f.style.width = 'calc(' + p + '% - 120px * ' + (p / 100) + ')'; });
    whenVisible(scope, el, () => scope.timeout(el.grow, 80));
    return el;
  }
  /** lineChart(scope, {x:['第1轮',...], series:[{name, tone, values:[..]}], yMax, yMin, yFmt, yTicks, w, h}) */
  function lineChart(scope, o) {
    const W = o.w || 680, H = o.h || 260, pad = { l: 44, r: o.series.length <= 4 ? 96 : 16, t: 14, b: 30 };
    const n = o.x.length, yMin = o.yMin || 0;
    const yMax = o.yMax || Math.max.apply(null, o.series.map((se) => Math.max.apply(null, se.values.filter((v) => v != null))));
    const fmt = o.yFmt || ((v) => String(v));
    const X = (i) => pad.l + (n === 1 ? 0 : (i / (n - 1)) * (W - pad.l - pad.r));
    const Y = (v) => pad.t + (1 - (v - yMin) / (yMax - yMin)) * (H - pad.t - pad.b);
    const svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H });
    const ax = s('g', { class: 'ax' });
    const ticks = o.yTicks || 4;
    for (let i = 0; i <= ticks; i++) {
      const v = yMin + ((yMax - yMin) * i) / ticks, y = Y(v);
      ax.appendChild(s('line', { class: 'gridl', x1: pad.l, x2: W - pad.r, y1: y, y2: y }));
      ax.appendChild(s('text', { x: pad.l - 8, y: y + 4, 'text-anchor': 'end' }, fmt(v)));
    }
    const every = Math.max(1, Math.ceil(n / 9));
    o.x.forEach((lab, i) => { if (i % every === 0 || i === n - 1) ax.appendChild(s('text', { x: X(i), y: H - 8, 'text-anchor': 'middle' }, lab)); });
    svg.appendChild(ax);
    const cross = s('line', { class: 'cross', y1: pad.t, y2: H - pad.b });
    svg.appendChild(cross);
    o.series.forEach((se) => {
      const g = s('g', { class: 'tone-' + se.tone });
      let d = '', lastI = -1;
      se.values.forEach((v, i) => { if (v == null) return; d += (d ? ' L ' : 'M ') + X(i) + ' ' + Y(v); lastI = i; });
      g.appendChild(s('path', { class: 'ser', d }));
      se.values.forEach((v, i) => { if (v != null && (n <= 14 || i === lastI)) g.appendChild(s('circle', { class: 'pt', cx: X(i), cy: Y(v), r: 4 })); });
      if (o.series.length <= 4 && lastI >= 0) g.appendChild(s('text', { class: 'dl', x: X(lastI) + 10, y: Y(se.values[lastI]) + 4 }, se.name));
      svg.appendChild(g);
    });
    const tip = h('div', { class: 'chart-tip' });
    const wrap = h('div', { class: 'chart' }, svg, tip);
    const move = (ev) => {
      const r = svg.getBoundingClientRect();
      const px = ((ev.clientX - r.left) / r.width) * W;
      const i = clamp(Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (n - 1)), 0, n - 1);
      cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.style.opacity = 1;
      tip.innerHTML = '<b>' + o.x[i] + '</b><br>' + o.series.map((se) => se.name + '：' + (se.values[i] == null ? '—' : fmt(se.values[i]))).join('<br>');
      tip.style.left = (X(i) / W) * 100 + '%';
      tip.style.top = (pad.t / H) * 100 + '%';
      tip.style.opacity = 1;
    };
    scope.on(svg, 'mousemove', move);
    scope.on(svg, 'mouseleave', () => { cross.style.opacity = 0; tip.style.opacity = 0; });
    const out = h('div', null, wrap);
    if (o.series.length >= 2) out.appendChild(legend(o.series.map((se) => ({ tone: se.tone, label: se.name, shape: 'line' }))));
    const tbl = h('div', { style: { display: 'none', marginTop: '8px' } }, table([''].concat(o.series.map((se) => se.name)), o.x.map((lab, i) => [lab].concat(o.series.map((se) => (se.values[i] == null ? '—' : fmt(se.values[i])))))));
    out.appendChild(h('div', { style: { marginTop: '6px' } }, btn('看数据表', { sm: true, onClick: () => { tbl.style.display = tbl.style.display === 'none' ? '' : 'none'; } })));
    out.appendChild(tbl);
    return out;
  }

  /* ---------------- 图解引擎：Viz.diagram ---------------- */
  const textW = (str, size) => { let w = 0; for (const ch of String(str)) w += ch.charCodeAt(0) > 255 ? size : size * 0.6; return w; };
  const toneCls = (t) => (t ? ' tone-' + t : '');

  /**
   * const d = Viz.diagram({w:960, h:420});  stageBody.appendChild(d.svg)
   * d.node('gw', {x, y, w, h, label, sub, icon, tone, shape:'box|pill|db|doc|diamond|circle', onClick})   // x,y 是中心点
   * d.edge('e1', 'gw', 'db', {label, tone, dashed, from:'r', to:'l', curve:'line', fromOff, toOff, both, arrow:false})
   * d.group('g1', {x, y, w, h, label, tone})   // x,y 是左上角
   * d.note('n1', {x, y, text:'多行\n文本', tone, anchor:'middle'})   d.text('t1', {x, y, text, class:'strong|muted', anchor})
   * d.set('gw' | ['gw','e1'], 'active' | 'hot' | 'good' | 'bad' | 'warn' | 'off' | 'dim' | 'hidden' | 'flow' | '')  // 可空格组合：'active flow'
   * d.reset()   // 清空所有状态 + 飞行中的 token + temp 备注
   * await d.send(scope, 'e1', {tone, label, r, dur, reverse, keep, ghost, delay})   // 一个小球沿边飞过去
   * await d.route(scope, ['e1','e2'], {...})   // 依次飞过多条边
   * d.badge('gw', '3', 'red')   d.label('gw', '新标题', '新副标题')   d.rm('n1')   d.el('gw')
   */
  function diagram(o) {
    o = o || {};
    const W = o.w || 960, H = o.h || 420;
    const svg = s('svg', { class: 'dg' + (o.class ? ' ' + o.class : ''), viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'xMidYMid meet' });
    if (o.maxWidth) { svg.style.maxWidth = o.maxWidth + 'px'; svg.style.margin = '0 auto'; }
    const L = { groups: s('g'), edges: s('g'), nodes: s('g'), tokens: s('g'), notes: s('g') };
    svg.append(L.groups, L.edges, L.nodes, L.tokens, L.notes);
    const reg = {};

    function node(id, n) {
      const w = n.w || 132, hh = n.h || 52, x = n.x, y = n.y, shape = n.shape || 'box';
      const g = s('g', { class: 'nd' + toneCls(n.tone) + (n.class ? ' ' + n.class : ''), 'data-id': id });
      const l = x - w / 2, t = y - hh / 2;
      let sh;
      if (shape === 'pill') sh = s('rect', { x: l, y: t, width: w, height: hh, rx: hh / 2 });
      else if (shape === 'circle') sh = s('circle', { cx: x, cy: y, r: w / 2 });
      else if (shape === 'diamond') sh = s('polygon', { points: [x, t, l + w, y, x, t + hh, l, y].join(' ') });
      else if (shape === 'db') {
        const ry = 7;
        sh = s('path', { d: 'M ' + l + ' ' + (t + ry) + ' a ' + w / 2 + ' ' + ry + ' 0 0 1 ' + w + ' 0 v ' + (hh - 2 * ry) + ' a ' + w / 2 + ' ' + ry + ' 0 0 1 ' + -w + ' 0 z M ' + l + ' ' + (t + ry) + ' a ' + w / 2 + ' ' + ry + ' 0 0 0 ' + w + ' 0' });
      } else if (shape === 'doc') {
        const c = 12;
        sh = s('path', { d: 'M ' + l + ' ' + t + ' h ' + (w - c) + ' l ' + c + ' ' + c + ' v ' + (hh - c) + ' h ' + -w + ' z M ' + (l + w - c) + ' ' + t + ' v ' + c + ' h ' + c });
      } else sh = s('rect', { x: l, y: t, width: w, height: hh, rx: n.rx == null ? 10 : n.rx });
      sh.classList.add('sh');
      g.appendChild(sh);
      const cx = n.icon ? x + 10 : x;
      if (n.icon) g.appendChild(s('text', { class: 'ic', x: l + 19, y: shape === 'db' ? y + 4 : y }, n.icon));
      const texts = s('g', { class: 'txt' });
      g.appendChild(texts);
      const rec = { type: 'node', el: g, x, y, w, h: shape === 'circle' ? w : hh, shape, cx, texts };
      reg[id] = rec;
      drawLabel(rec, n.label, n.sub);
      if (n.onClick) { g.classList.add('clickable'); g.addEventListener('click', (ev) => n.onClick(id, ev)); }
      if (n.title) g.appendChild(s('title', null, n.title));
      L.nodes.appendChild(g);
      return g;
    }
    function drawLabel(rec, label, sub) {
      rec.texts.textContent = '';
      const ls = label ? String(label).split('\n') : [], ss = sub ? String(sub).split('\n') : [];
      const total = ls.length * 16 + ss.length * 14 + (ls.length && ss.length ? 2 : 0);
      let yy = rec.y - total / 2 + (rec.shape === 'db' ? 4 : 0);
      ls.forEach((t) => { rec.texts.appendChild(s('text', { class: 'lb', x: rec.cx, y: yy + 8 }, t)); yy += 16; });
      if (ls.length && ss.length) yy += 2;
      ss.forEach((t) => { rec.texts.appendChild(s('text', { class: 'sb', x: rec.cx, y: yy + 7 }, t)); yy += 14; });
    }
    function label(id, lab, sub) { const r = reg[id]; if (r && r.type === 'node') drawLabel(r, lab, sub); }

    function anchor(nd, side, off) {
      off = off || 0;
      const hw = (nd.w || 0) / 2, hh = (nd.h || 0) / 2;
      if (side === 'l') return { x: nd.x - hw, y: nd.y + off, dx: -1, dy: 0 };
      if (side === 'r') return { x: nd.x + hw, y: nd.y + off, dx: 1, dy: 0 };
      if (side === 't') return { x: nd.x + off, y: nd.y - hh, dx: 0, dy: -1 };
      return { x: nd.x + off, y: nd.y + hh, dx: 0, dy: 1 };
    }
    function arrowPts(tip, ang, len) {
      const hw = 4.4, bx = tip.x - Math.cos(ang) * len, by = tip.y - Math.sin(ang) * len;
      const nx = -Math.sin(ang) * hw, ny = Math.cos(ang) * hw;
      return [tip.x, tip.y, bx + nx, by + ny, bx - nx, by - ny].map((v) => v.toFixed(1)).join(' ');
    }
    function edge(id, a, b, e) {
      e = e || {};
      const A = typeof a === 'string' ? reg[a] : a, B = typeof b === 'string' ? reg[b] : b;
      if (!A || !B) { console.warn('[Viz.diagram] edge ' + id + ': 找不到节点', a, b); return null; }
      let fs = e.from, ts = e.to;
      const dx = B.x - A.x, dy = B.y - A.y;
      if (Math.abs(dx) >= Math.abs(dy)) { fs = fs || (dx >= 0 ? 'r' : 'l'); ts = ts || (dx >= 0 ? 'l' : 'r'); }
      else { fs = fs || (dy >= 0 ? 'b' : 't'); ts = ts || (dy >= 0 ? 't' : 'b'); }
      const p0 = anchor(A, fs, e.fromOff), p1 = anchor(B, ts, e.toOff);
      const gap = e.gap == null ? 3 : e.gap, al = e.arrow === false ? 0 : 8, al0 = e.both ? 8 : 0;
      const tip0 = { x: p0.x + p0.dx * gap, y: p0.y + p0.dy * gap }, tip1 = { x: p1.x + p1.dx * gap, y: p1.y + p1.dy * gap };
      const g = s('g', { class: 'eg' + toneCls(e.tone) + (e.dashed ? ' dashed' : '') + (e.class ? ' ' + e.class : ''), 'data-id': id });
      let d, mid, ang1, ang0;
      if (e.curve === 'line') {
        ang1 = Math.atan2(tip1.y - tip0.y, tip1.x - tip0.x); ang0 = ang1 + Math.PI;
        const st = { x: tip0.x + Math.cos(ang1) * al0, y: tip0.y + Math.sin(ang1) * al0 };
        const en = { x: tip1.x - Math.cos(ang1) * al, y: tip1.y - Math.sin(ang1) * al };
        d = 'M ' + st.x + ' ' + st.y + ' L ' + en.x + ' ' + en.y;
        mid = { x: (st.x + en.x) / 2, y: (st.y + en.y) / 2 };
      } else {
        const st = { x: tip0.x + p0.dx * al0, y: tip0.y + p0.dy * al0 }, en = { x: tip1.x + p1.dx * al, y: tip1.y + p1.dy * al };
        const dist = Math.hypot(en.x - st.x, en.y - st.y), k = e.bend == null ? Math.max(18, dist * 0.42) : e.bend;
        const c1 = { x: st.x + p0.dx * k, y: st.y + p0.dy * k }, c2 = { x: en.x + p1.dx * k, y: en.y + p1.dy * k };
        d = 'M ' + st.x + ' ' + st.y + ' C ' + c1.x + ' ' + c1.y + ' ' + c2.x + ' ' + c2.y + ' ' + en.x + ' ' + en.y;
        mid = { x: (st.x + 3 * c1.x + 3 * c2.x + en.x) / 8, y: (st.y + 3 * c1.y + 3 * c2.y + en.y) / 8 };
        ang1 = Math.atan2(-p1.dy, -p1.dx); ang0 = Math.atan2(-p0.dy, -p0.dx);
      }
      const path = s('path', { class: 'ln', d });
      g.appendChild(path);
      if (al) g.appendChild(s('polygon', { class: 'ah', points: arrowPts(tip1, ang1, al) }));
      if (al0) g.appendChild(s('polygon', { class: 'ah', points: arrowPts(tip0, ang0, al0) }));
      if (e.label) {
        const lx = mid.x + (e.labelDx || 0), ly = mid.y + (e.labelDy || 0), tw = textW(e.label, 11) + 10;
        g.appendChild(s('rect', { class: 'el-bg', x: lx - tw / 2, y: ly - 9, width: tw, height: 18, rx: 5 }));
        g.appendChild(s('text', { class: 'el', x: lx, y: ly }, e.label));
      }
      reg[id] = { type: 'edge', el: g, path, mid };
      L.edges.appendChild(g);
      return g;
    }
    function group(id, n) {
      const g = s('g', { class: 'gp' + toneCls(n.tone), 'data-id': id },
        s('rect', { x: n.x, y: n.y, width: n.w, height: n.h, rx: 14 }),
        n.label ? s('text', { x: n.x + 14, y: n.y + 20 }, n.label) : null);
      reg[id] = { type: 'group', el: g, x: n.x + n.w / 2, y: n.y + n.h / 2, w: n.w, h: n.h };
      L.groups.appendChild(g);
      return g;
    }
    function rm(id) { const r = reg[id]; if (r) { r.el.remove(); delete reg[id]; } }
    function note(id, n) {
      rm(id);
      const lines = String(n.text).split('\n');
      const w = Math.max.apply(null, lines.map((t) => textW(t, 12))) + 20, hh = lines.length * 17 + 10;
      const anc = n.anchor || 'middle';
      const x0 = anc === 'middle' ? n.x - w / 2 : anc === 'end' ? n.x - w : n.x;
      const g = s('g', { class: 'nt' + toneCls(n.tone), 'data-id': id }, s('rect', { x: x0, y: n.y - hh / 2, width: w, height: hh, rx: 8 }));
      lines.forEach((t, i) => g.appendChild(s('text', { x: x0 + 10, y: n.y - hh / 2 + 18 + i * 17 }, t)));
      reg[id] = { type: 'note', el: g, temp: n.temp !== false };
      L.notes.appendChild(g);
      return g;
    }
    function text(id, n) {
      rm(id);
      const el = s('text', { class: 'tx' + (n.class ? ' ' + n.class : ''), x: n.x, y: n.y, 'text-anchor': n.anchor || 'start', 'data-id': id }, n.text);
      reg[id] = { type: 'text', el, temp: !!n.temp };
      L.notes.appendChild(el);
      return el;
    }
    function badge(id, txt, tone) {
      const r = reg[id];
      if (!r) return;
      const old = r.el.querySelector('.bdg');
      if (old) old.remove();
      if (txt == null || txt === '') return;
      const w = Math.max(18, textW(txt, 10.5) + 10);
      const bx = clamp(r.x + r.w / 2 - 4, w / 2 + 4, W - w / 2 - 4), by = Math.max(11, r.y - r.h / 2 + 2);
      r.el.appendChild(s('g', { class: 'bdg' + toneCls(tone) }, s('rect', { x: bx - w / 2, y: by - 9, width: w, height: 18, rx: 9 }), s('text', { x: bx, y: by }, txt)));
    }
    const STATES = ['active', 'hot', 'good', 'bad', 'warn', 'off', 'dim', 'hidden', 'flow'];
    function set(ids, state) {
      (Array.isArray(ids) ? ids : [ids]).forEach((id) => {
        const r = reg[id];
        if (!r) return;
        STATES.forEach((st) => r.el.classList.remove('is-' + st));
        if (state) String(state).split(/\s+/).forEach((st) => st && r.el.classList.add('is-' + st));
      });
    }
    function setAll(state, filter) { Object.keys(reg).forEach((id) => { if (!filter || filter(id, reg[id])) set(id, state); }); }
    function clearTokens() { L.tokens.textContent = ''; }
    function reset() {
      setAll('');
      clearTokens();
      Object.keys(reg).forEach((id) => { if ((reg[id].type === 'note' || reg[id].type === 'text') && reg[id].temp) rm(id); });
    }
    function makeToken(t) {
      const g = s('g', { class: 'tk' + toneCls(t.tone) + (t.ghost ? ' ghost' : '') });
      const r = t.r || 7;
      if (t.label && textW(t.label, 10) > 11) {
        const w = textW(t.label, 10) + 12;
        g.appendChild(s('rect', { x: -w / 2, y: -9, width: w, height: 18, rx: 9 }));
      } else g.appendChild(s('circle', { r }));
      if (t.label) g.appendChild(s('text', null, t.label));
      return g;
    }
    function send(scope, edgeId, t) {
      t = t || {};
      const E = reg[edgeId];
      if (!E || E.type !== 'edge') { console.warn('[Viz.diagram] send: 没有这条边', edgeId); return Promise.resolve(); }
      const run = () => {
        const len = E.path.getTotalLength();
        const g = makeToken(t);
        L.tokens.appendChild(g);
        return tween(scope, {
          dur: t.dur || 900, ease: t.ease || 'inOut',
          step: (p) => { const pt = E.path.getPointAtLength(len * (t.reverse ? 1 - p : p)); g.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ',' + pt.y.toFixed(1) + ')'); },
        }).then(() => { if (!t.keep) g.remove(); return g; });
      };
      return t.delay ? scope.sleep(t.delay).then(run) : run();
    }
    async function route(scope, edgeIds, t) {
      t = t || {};
      let g;
      for (let i = 0; i < edgeIds.length; i++) g = await send(scope, edgeIds[i], Object.assign({}, t, { delay: i === 0 ? t.delay : 0, keep: i === edgeIds.length - 1 ? t.keep : false }));
      return g;
    }
    /** 在任意坐标放一个静态 token（比如队列里排队的消息），返回元素，自己 remove() */
    function dot(x, y, t) {
      const g = makeToken(t || {});
      g.setAttribute('transform', 'translate(' + x + ',' + y + ')');
      L.tokens.appendChild(g);
      return g;
    }
    return { svg, W, H, layers: L, reg, node, edge, group, note, text, badge, label, set, setAll, reset, clearTokens, send, route, dot, rm, el: (id) => reg[id] && reg[id].el, pos: (id) => reg[id] };
  }

  /* ---------------- 分步播放器：Viz.player ---------------- */
  /**
   * Viz.player(scope, {
   *   stage,                 // 可选：Viz.stage() 的返回值，播放器会挂到舞台底部
   *   autoMs: 4200,          // 自动播放时每步停留
   *   steps: [{ title:'完整标题', short:'chip 上的短标题', desc:'讲解 HTML', dur: 5000, enter(ctx) {...} }]
   * })
   * enter(ctx)：进入该步时调用（往前、往后、点 chip 跳转都会调）。必须「从头把场景摆成这一步的样子」。
   *   ctx.scope  这一步专属的 Scope —— 离开这一步时自动销毁，所以这一步里启动的动画/定时器不用手动清理
   *   ctx.sleep(ms)  等同 ctx.scope.sleep
   *   ctx.index / ctx.from
   * 返回 {el, go(i), next(), prev(), play(), pause(), get index}
   */
  function player(scope, o) {
    const steps = o.steps;
    let idx = -1, playing = false, stepScope = null, cancelTimer = null;
    const barI = h('i');
    const chips = h('div', { class: 'player-steps' });
    const chipEls = steps.map((st, i) => {
      const b = h('button', { type: 'button', title: st.title, onclick: () => { pause(); go(i); } }, h('i', null, String(i + 1)), st.short || st.title);
      chips.appendChild(b);
      return b;
    });
    const pc = h('div', { class: 'pc' }), ti = h('h4'), pdWrap = h('div');
    const bPrev = btn('← 上一步', { sm: true, onClick: () => { pause(); go(idx - 1); } });
    const bPlay = btn('▶ 自动播放', { sm: true, onClick: () => (playing ? pause() : play()) });
    const bNext = btn('下一步 →', { sm: true, kind: 'primary', onClick: () => { pause(); go(idx + 1); } });
    const bRe = btn('↺', { sm: true, title: '重播这一步', onClick: () => go(idx) });
    const el = h('div', { class: 'player', tabindex: '0' },
      h('div', { class: 'player-bar' }, barI), chips,
      h('div', { class: 'player-main' }, h('div', { class: 'player-narr' }, pc, ti, pdWrap), h('div', { class: 'player-ctrl' }, bPrev, bRe, bPlay, bNext)));

    function go(i) {
      i = clamp(i, 0, steps.length - 1);
      if (stepScope) stepScope.dispose();
      if (cancelTimer) { cancelTimer(); cancelTimer = null; }
      stepScope = scope.child();
      const from = idx;
      idx = i;
      const st = steps[i];
      chipEls.forEach((c, j) => { c.classList.toggle('on', j === i); c.classList.toggle('done', j < i); });
      barI.style.width = ((i + 1) / steps.length) * 100 + '%';
      pc.textContent = '步骤 ' + (i + 1) + ' / ' + steps.length;
      ti.textContent = st.title;
      pdWrap.textContent = '';
      pdWrap.appendChild(typeof st.desc === 'string' ? h('div', { class: 'pd', html: st.desc }) : h('div', { class: 'pd' }, st.desc || ''));
      bPrev.disabled = i === 0;
      bNext.disabled = i === steps.length - 1;
      const sc = stepScope;
      try {
        const r = st.enter && st.enter({ scope: sc, index: i, from, sleep: (ms) => sc.sleep(ms), player: api });
        if (r && typeof r.catch === 'function') r.catch((err) => console.error('[Viz.player] step ' + i, err));
      } catch (err) { console.error('[Viz.player] step ' + i, err); }
      o.onChange && o.onChange(i);
      if (playing) schedule();
    }
    function schedule() {
      if (cancelTimer) cancelTimer();
      cancelTimer = scope.timeout(() => { if (idx < steps.length - 1) go(idx + 1); else pause(); }, steps[idx].dur || o.autoMs || 4200);
    }
    function play() {
      playing = true; bPlay.textContent = '⏸ 暂停'; bPlay.classList.add('on');
      if (idx >= steps.length - 1) go(0); else schedule();
    }
    function pause() {
      playing = false; bPlay.textContent = '▶ 自动播放'; bPlay.classList.remove('on');
      if (cancelTimer) { cancelTimer(); cancelTimer = null; }
    }
    scope.on(el, 'keydown', (ev) => {
      if (ev.key === 'ArrowRight') { pause(); go(idx + 1); ev.preventDefault(); }
      else if (ev.key === 'ArrowLeft') { pause(); go(idx - 1); ev.preventDefault(); }
      else if (ev.key === ' ') { playing ? pause() : play(); ev.preventDefault(); }
    });
    const api = { el, go, next: () => go(idx + 1), prev: () => go(idx - 1), play, pause, get index() { return idx; }, get playing() { return playing; } };
    if (o.stage) o.stage.el.appendChild(el);
    // 第一步等播放器滚进视口再开始，免得动画在看不见的时候放完
    scope.timeout(() => whenVisible(scope, o.stage ? o.stage.el : el, () => { if (idx < 0) go(o.start || 0); }, 0.2), 30);
    return api;
  }

  /* ---------------- 注册 / 路由 / 外壳 ---------------- */
  const mods = {};
  function register(def) { mods[def.id] = def; }
  function ordered() {
    const list = ORDER.filter((id) => mods[id]).map((id) => mods[id]);
    Object.keys(mods).forEach((id) => { if (id !== 'home' && ORDER.indexOf(id) < 0) list.push(mods[id]); });
    return list;
  }
  let pageScope = null;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
  };
  function currentId() { const m = location.hash.match(/^#\/?([\w-]*)/); return (m && m[1]) || 'home'; }
  function go(id) { location.hash = '#/' + (id === 'home' ? '' : id); }

  function renderSide() {
    const side = document.getElementById('side');
    if (!side) return;
    const cur = currentId(), seen = store.get('viz-seen', {});
    side.textContent = '';
    side.appendChild(h('div', { class: 'side-group' }, h('a', { href: '#/', class: cur === 'home' ? 'on' : '' }, h('span', { class: 'ico' }, '🗺️'), '总览 · 从这里开始')));
    const list = ordered();
    GROUPS.forEach((g) => {
      const ms = list.filter((m) => m.group === g.id);
      if (!ms.length) return;
      side.appendChild(h('div', { class: 'side-group tone-' + g.tone }, h('h6', null, h('i'), g.name),
        ms.map((m) => h('a', { href: '#/' + m.id, class: (cur === m.id ? 'on' : '') + (seen[m.id] ? ' seen' : '') }, h('span', { class: 'ico' }, m.icon || '•'), m.short || m.title, h('span', { class: 'tick' }, '✓')))));
    });
  }
  function pageHeader(def) {
    const g = GROUPS.find((x) => x.id === def.group) || GROUPS[0];
    return h('header', { class: 'ph' },
      h('div', { class: 'ph-top' }, chip(g.name, g.tone), (def.tags || []).map((t) => chip(t, null, true))),
      h('h1', null, (def.icon ? def.icon + ' ' : '') + def.title),
      def.lead ? h('div', { class: 'lead', html: def.lead }) : null,
      def.resume ? h('div', { class: 'resume-quote' }, h('b', { class: 'tag' }, '简历里是这么写的'), h('span', { html: def.resume })) : null);
  }
  function pager(def) {
    const list = ordered(), i = list.indexOf(def);
    const prev = list[i - 1], next = list[i + 1];
    return h('nav', { class: 'pager' },
      prev ? h('a', { href: '#/' + prev.id }, h('small', null, '← 上一个'), h('b', null, prev.title)) : h('a', { href: '#/' }, h('small', null, '← 回到'), h('b', null, '总览')),
      next ? h('a', { class: 'next', href: '#/' + next.id }, h('small', null, '下一个 →'), h('b', null, next.title)) : h('a', { class: 'next', href: '#/' }, h('small', null, '看完了 →'), h('b', null, '回到总览')));
  }
  function render() {
    const main = document.getElementById('main');
    if (!main) return;
    if (pageScope) pageScope.dispose();
    pageScope = new Scope();
    secNo = 0;
    let id = currentId();
    if (!mods[id]) id = 'home';
    const def = mods[id];
    main.textContent = '';
    document.body.classList.remove('menu-open');
    if (!def) { main.appendChild(h('div', { class: 'page' }, callout('warn', '还没有内容', '没有注册任何模块。'))); return; }
    if (def.css && !document.querySelector('style[data-mod="' + def.id + '"]')) document.head.appendChild(h('style', { 'data-mod': def.id }, def.css));
    const page = h('div', { class: 'page m-' + def.id });
    if (!def.home) page.appendChild(pageHeader(def));
    const body = h('div', { class: 'page-body' });
    page.appendChild(body);
    main.appendChild(page);
    try { def.render(body, pageScope); }
    catch (err) { console.error(err); body.appendChild(callout('bad', '这个模块渲染出错了', String(err && err.stack ? err.stack : err))); }
    if (!def.home) {
      page.appendChild(pager(def));
      const seen = store.get('viz-seen', {});
      seen[id] = 1;
      store.set('viz-seen', seen);
    }
    document.title = (def.home ? '' : def.title + ' · ') + '简历拆解 · 交互动画';
    window.scrollTo(0, 0);
    renderSide();
  }
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    store.set('viz-theme', t);
    const b = document.getElementById('themeBtn');
    if (b) b.textContent = t === 'dark' ? '☀️ 浅色' : '🌙 深色';
  }
  function boot() {
    const saved = store.get('viz-theme', null);
    setTheme(saved || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
    const tb = document.getElementById('themeBtn');
    if (tb) tb.addEventListener('click', () => setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'));
    const mb = document.getElementById('menuBtn');
    if (mb) mb.addEventListener('click', () => document.body.classList.toggle('menu-open'));
    window.addEventListener('hashchange', render);
    render();
  }

  window.Viz = {
    h, s, html, clamp, lerp, rand, TONES, GROUPS,
    Scope, tween, countTo, whenVisible, EASE,
    section, callout, chip, btn, seg, slider, metrics, cards, tabs, quiz, beforeAfter, code, legend, table, stage, bars, lineChart,
    diagram, player,
    register, boot, go, mods, ordered, store,
  };
})();
