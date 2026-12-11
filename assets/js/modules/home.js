/* 总览页：全景地图 + 模块入口 */
(function () {
  'use strict';
  const { h, section, callout, chip, metrics, cards, stage, diagram, legend } = Viz;

  const GROUP_DESC = {
    ai: '把「写用例 → 造数 → 转脚本 → 执行」这条链路交给 Agent，再把开发和测试串成一个自动循环。',
    eval: 'Agent 自己也是软件。它变好了还是变差了，要有一套能复现、能拦截的评测。',
    qa: '大改造上线，怎么保证不出事：事前把判据写死，事中有闸门，事后有对账。',
  };
  const strip = (s) => String(s || '').replace(/<[^>]+>/g, '');

  function loop(sc, fn, gap) {
    (async () => { while (!sc.dead) { await fn(); await sc.sleep(gap == null ? 400 : gap); } })();
  }

  /* 全景地图：所有模块在一张图上，点节点进入 */
  function atlas(scope) {
    const d = diagram({ w: 960, h: 486 });
    const go = (id) => Viz.go(id);
    const has = (id) => !!Viz.mods[id];
    const N = (id, o) => d.node(id, Object.assign({ onClick: has(id) ? go : null, title: has(id) ? '点击进入：' + Viz.mods[id].title : '' }, o));

    d.group('gAi', { x: 14, y: 14, w: 932, h: 226, label: 'AI 测试提效', tone: 'violet' });
    d.group('gEval', { x: 14, y: 254, w: 932, h: 100, label: 'Agent 评测体系', tone: 'orange' });
    d.group('gQa', { x: 14, y: 368, w: 932, h: 104, label: '业务质量保障', tone: 'blue' });

    N('llmwiki', { x: 112, y: 64, w: 156, h: 40, label: 'LLM-Wiki', sub: '业务知识', tone: 'violet' });
    N('knowledge', { x: 112, y: 114, w: 156, h: 44, label: '知识库总览', sub: '三层知识 · 三条通道', tone: 'violet' });
    N('codegraph', { x: 112, y: 166, w: 156, h: 40, label: 'CodeGraph', sub: '代码关系', tone: 'violet' });
    N('casegen', { x: 318, y: 114, w: 136, h: 56, label: '用例生成', sub: '需求 → 用例', tone: 'violet' });
    N('datacli', { x: 484, y: 114, w: 136, h: 56, label: '造数', sub: '前置数据与任务', tone: 'violet' });
    N('case2auto', { x: 650, y: 114, w: 136, h: 56, label: '转自动化', sub: '用例 → 脚本', tone: 'violet' });
    N('caserun', { x: 826, y: 114, w: 156, h: 56, label: '执行与回流', sub: '跑 · 归因 · 修', tone: 'violet' });
    N('ailoop', { x: 572, y: 204, w: 664, h: 36, shape: 'pill', label: 'AI 闭环交付：人只审三份文档，剩下的循环到收敛', tone: 'violet' });

    N('evalbase', { x: 200, y: 312, w: 250, h: 50, label: '评测底座', sub: '输入 → 模型 → 解析 → 评分 → 复核', tone: 'orange' });
    N('skillgate', { x: 486, y: 312, w: 250, h: 50, label: 'Skill 发布门禁', sub: '96 分也不让过', tone: 'orange' });
    N('regress', { x: 772, y: 312, w: 250, h: 50, label: '接口回归与失败归因', sub: '不依赖模型的确定性链路', tone: 'orange' });

    N('redis', { x: 138, y: 428, w: 200, h: 50, label: 'Redis 跨区迁移', sub: '告警一条都不能丢', tone: 'blue' });
    N('jobmanager', { x: 372, y: 428, w: 200, h: 50, label: 'JobManager 2.0', sub: '推改拉', tone: 'blue' });
    N('drill', { x: 606, y: 428, w: 200, h: 50, label: '故障演练与压测', sub: '主动把系统搞坏', tone: 'blue' });
    N('sixsteps', { x: 832, y: 428, w: 196, h: 50, label: '六步法', sub: '怎么才算保障住了', tone: 'blue' });

    d.edge('k1', 'llmwiki', 'knowledge', { arrow: false });
    d.edge('k2', 'codegraph', 'knowledge', { arrow: false });
    d.edge('e0', 'knowledge', 'casegen', { label: '给知识' });
    d.edge('e1', 'casegen', 'datacli');
    d.edge('e2', 'datacli', 'case2auto');
    d.edge('e3', 'case2auto', 'caserun');
    d.edge('back', 'caserun', 'case2auto', { from: 't', to: 't', bend: 34, dashed: true, label: '失败回流', tone: 'red' });

    // 主链路上跑一个循环的小球，失败时绕回去再来一遍
    scope.timeout(() => loop(scope, async () => {
      d.set(['e0', 'e1', 'e2', 'e3', 'back'], '');
      await d.route(scope, ['e0', 'e1', 'e2', 'e3'], { tone: 'violet', dur: 620 });
      d.set('caserun', 'bad');
      await scope.sleep(420);
      await d.send(scope, 'back', { tone: 'red', label: '败', dur: 760 });
      d.set('caserun', '');
      d.set('case2auto', 'active');
      await scope.sleep(360);
      await d.send(scope, 'e3', { tone: 'good', label: '过', dur: 620 });
      d.set('case2auto', '');
      d.set('caserun', 'good');
      await scope.sleep(1100);
      d.set('caserun', '');
    }, 700), 600);

    const st = stage({
      bar: [h('b', null, '全景地图'), h('span', { class: 'muted' }, '每个方块都是一页，点它进去'), h('span', { class: 'grow' }),
        legend([{ tone: 'violet', label: 'AI 测试提效' }, { tone: 'orange', label: 'Agent 评测' }, { tone: 'blue', label: '业务质量保障' }])],
      body: d.svg,
    });
    return st.el;
  }

  Viz.register({
    id: 'home', home: true, title: '总览',
    css: `
.m-home .hm-hero { padding: 6px 0 4px; }
.m-home .hm-hero h1 { font-size: 38px; font-weight: 780; letter-spacing: -0.02em; line-height: 1.22; }
.m-home .hm-hero h1 em { font-style: normal; background: linear-gradient(transparent 62%, color-mix(in srgb, var(--c-yellow) 55%, transparent) 62%); }
.m-home .hm-hero p { font-size: 17px; color: var(--text-2); max-width: 760px; margin-top: 12px; }
.m-home .hm-prog { display: flex; align-items: center; gap: 12px; margin-top: 16px; font-size: 13px; color: var(--text-2); }
.m-home .hm-prog-bar { flex: none; width: 220px; height: 8px; border-radius: 8px; background: var(--surface-3); overflow: hidden; }
.m-home .hm-prog-bar i { display: block; height: 100%; width: 0; background: var(--good); border-radius: 8px; transition: width 0.9s var(--ease); }
.m-home .hm-group-h { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin: 22px 0 10px; }
.m-home .hm-group-h span.d { color: var(--text-2); font-size: 14px; }
.m-home a.hm-card { display: flex; flex-direction: column; gap: 4px; color: var(--text); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 16px 18px; box-shadow: var(--shadow-sm); transition: transform 0.15s, border-color 0.15s, box-shadow 0.15s; position: relative; }
.m-home a.hm-card:hover { text-decoration: none; transform: translateY(-2px); border-color: color-mix(in srgb, var(--tone) 60%, var(--border)); box-shadow: var(--shadow); }
.m-home a.hm-card .ic { font-size: 24px; line-height: 1.2; }
.m-home a.hm-card b { font-size: 15.5px; line-height: 1.4; }
.m-home a.hm-card .ld { font-size: 13px; color: var(--text-2); line-height: 1.6; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.m-home a.hm-card .go { margin-top: auto; padding-top: 6px; font-size: 12.5px; font-weight: 600; color: var(--tone); }
.m-home a.hm-card .seen { position: absolute; top: 14px; right: 14px; font-size: 11.5px; font-weight: 650; color: var(--good); }
.m-home .hm-how .card h4 { display: flex; align-items: center; gap: 8px; }
.m-home .hm-route { counter-reset: r; display: grid; gap: 10px; }
.m-home .hm-route > div { display: flex; gap: 12px; align-items: baseline; }
.m-home .hm-route > div > b { flex: none; min-width: 7.5em; }
.m-home .hm-route a { white-space: nowrap; }
@media (max-width: 720px) { .m-home .hm-hero h1 { font-size: 29px; } .m-home .hm-route > div { flex-direction: column; gap: 2px; } }
`,
    render(body, scope) {
      const list = Viz.ordered();
      const seen = Viz.store.get('viz-seen', {});
      const done = list.filter((m) => seen[m.id]).length;
      const bar = h('i');
      const link = (id, text) => (Viz.mods[id] ? h('a', { href: '#/' + id }, text || Viz.mods[id].short || Viz.mods[id].title) : null);
      const chain = (ids) => {
        const out = [];
        ids.forEach((id) => { const a = link(id); if (a) { if (out.length) out.push(' → '); out.push(a); } });
        return h('span', null, out);
      };

      body.append(
        h('div', { class: 'hm-hero' },
          h('h1', { html: '简历上的每一行，<br><em>到底是怎么做出来的</em>' }),
          h('p', { html: '简历只有一句话，背后是一整套做法。这里把每一行拆成<b>能动手玩的动画</b>：先用大白话讲它是什么，再一步步演示流程，然后让你亲手试一试「换一种做法会怎样」。不需要任何背景知识。' }),
          h('div', { class: 'hm-prog' }, h('div', { class: 'hm-prog-bar' }, bar), h('span', null, '已看 ', h('b', null, String(done)), ' / ' + list.length + ' 页'))),

        section('先看全貌', { hint: '三块工作 · ' + list.length + ' 个动画' },
          atlas(scope),
          h('p', { class: 'small muted', style: { marginTop: '10px' }, html: '图上那个循环的小球，就是 AI 提效的核心：用例跑失败了不是丢给人，而是<b>归因 → 修复 → 再跑</b>，直到通过。' })),

        section('几个真实的数', { hint: '每个数在对应页面里都有口径说明' },
          metrics([
            { v: '200/235', l: 'AI 生成的脚本可自动执行', n: 'AI 闭环试点需求，85.1%；首跑一次可用 45/235', tone: 'violet' },
            { v: '96', u: '分', l: '也被门禁拦下', n: '模型打了高分，但轨迹里没有调用目标 Skill 的证据', tone: 'orange' },
            { v: '0', u: '个', l: 'P0 / P1', n: 'Redis 跨区迁移四阶段；事后对账找回 5 条漏发', tone: 'blue' },
            { v: '52', u: '次', l: '接口回归真实运行', n: '38 次失败，其中 22 次自动产出归因卡片', tone: 'aqua' },
          ])),

        section('每一页怎么看',
          h('div', { class: 'grid c3 hm-how' },
            h('div', { class: 'card' }, h('h4', null, '▶ 分步动画'), h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: '点「下一步」或「自动播放」。点上方的步骤圆点可以直接跳。键盘 <code>←</code> <code>→</code> 切步，<code>空格</code> 播放 / 暂停。' })),
            h('div', { class: 'card' }, h('h4', null, '🧪 动手试试'), h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: '每页都有能点、能拖的小实验。故意选一次「错的做法」，看看会出什么事，比读结论记得牢。' })),
            h('div', { class: 'card' }, h('h4', null, '🤔 考考你'), h('p', { class: 'small', style: { color: 'var(--text-2)' }, html: '页尾有几道选择题。选错没关系，每个选项都会告诉你为什么对、为什么错。' })))),

        section('全部内容', { hint: '看过的会打勾' },
          Viz.GROUPS.map((g) => {
            const ms = list.filter((m) => m.group === g.id);
            if (!ms.length) return null;
            return h('div', { class: 'tone-' + g.tone },
              h('div', { class: 'hm-group-h' }, chip(g.name, g.tone), h('span', { class: 'd' }, GROUP_DESC[g.id] || '')),
              h('div', { class: 'grid c3' }, ms.map((m) =>
                h('a', { class: 'hm-card', href: '#/' + m.id },
                  seen[m.id] ? h('span', { class: 'seen' }, '✓ 看过') : null,
                  h('span', { class: 'ic' }, m.icon || '•'),
                  h('b', null, m.title),
                  h('span', { class: 'ld' }, strip(m.lead)),
                  h('span', { class: 'go' }, '进去看看 →')))));
          })),

        section('不知道从哪开始？',
          h('div', { class: 'card' },
            h('div', { class: 'hm-route' },
              h('div', null, h('b', null, '完全没基础'), chain(['redis', 'jobmanager', 'drill', 'sixsteps'])),
              h('div', null, h('b', null, '想看 AI 怎么测试'), chain(['knowledge', 'llmwiki', 'codegraph', 'casegen', 'datacli', 'case2auto', 'caserun', 'ailoop'])),
              h('div', null, h('b', null, '想看怎么评测 Agent'), chain(['evalbase', 'skillgate', 'regress'])))),
          callout('info', '关于页面里的数字', '真实数字都来自项目文档，并写明了口径（分子、分母、范围）。动画和模拟器里为了演示而编的数据，会标注「演示数据」或「示意」，不要当成真实结果。')));

      scope.timeout(() => { bar.style.width = (list.length ? (done / list.length) * 100 : 0) + '%'; }, 200);
    },
  });
})();
