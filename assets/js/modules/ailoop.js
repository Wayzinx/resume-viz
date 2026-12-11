/* AI 闭环交付—— AI 测试提效组收官总览：人只审三份文档，剩下的让 Agent 循环到收敛 */
(function () {
  'use strict';
  const { h, s, section, callout, chip, btn, seg, slider, metrics, cards, tabs, quiz, beforeAfter, legend, table, stage, bars, diagram, player, tween, whenVisible } = Viz;

  /** 在 sc 存活期间反复执行 fn；sc 被销毁后自动停下 */
  function loop(sc, fn, gap) {
    (async () => { while (!sc.dead) { await fn(); await sc.sleep(gap == null ? 400 : gap); } })();
  }

  /* ============ 02 核心动画：把整个 AI 闭环走一遍 ============ */
  function mainAnimation(scope) {
    const d = diagram({ w: 980, h: 528 });

    // 阶段一：左侧三文档与冻结
    d.group('gDoc', { x: 10, y: 16, w: 214, h: 416, label: '阶段一 · 三文档人工冻结', tone: 'violet' });
    d.node('prd', { x: 112, y: 84, w: 176, h: 56, shape: 'doc', icon: '📄', label: '1. 需求 PRD', sub: '产品+Agent · feature_id', tone: 'violet' });
    d.node('spec', { x: 112, y: 172, w: 176, h: 56, shape: 'doc', icon: '📐', label: '2. 技术系分', sub: '研发+Agent · code_id', tone: 'blue' });
    d.node('tplan', { x: 112, y: 260, w: 176, h: 56, shape: 'doc', icon: '🧪', label: '3. 测分用例', sub: '测试+Agent · case_id', tone: 'aqua' });
    d.node('freeze', { x: 112, y: 366, w: 176, h: 64, icon: '🔒', label: '评审 · 冻结', sub: '人把关 · sha256 快照', tone: 'good' });

    // 阶段二：中间 Agent 自动闭环
    d.group('gLoop', { x: 264, y: 16, w: 464, h: 416, label: '阶段二 · Agent 自动循环（环）', tone: 'blue' });
    d.node('code', { x: 376, y: 108, w: 168, h: 60, icon: '💻', label: '开发编码', sub: '开发 Agent · 业务仓', tone: 'orange' });
    d.node('deploy', { x: 616, y: 108, w: 168, h: 60, icon: '🚀', label: '编译部署', sub: '测试环境 · 钉版本', tone: 'blue' });
    d.node('test', { x: 616, y: 238, w: 168, h: 60, icon: '⚡', label: '自动跑测', sub: '远程沙箱 · 235 条', tone: 'aqua' });
    d.node('rca', { x: 616, y: 368, w: 168, h: 60, icon: '🔎', label: '失败归因', sub: '五类分流 · 谁的错', tone: 'violet' });
    d.node('fix', { x: 376, y: 368, w: 168, h: 60, icon: '🔧', label: '分域修复', sub: '改代码 / 改脚本', tone: 'orange' });

    // 右侧两个退出门
    d.node('exit_ok', { x: 866, y: 238, w: 164, h: 64, icon: '✅', label: '收敛退出', sub: '六红线全过 · 准出', tone: 'good' });
    d.node('exit_human', { x: 866, y: 368, w: 164, h: 64, icon: '🛑', label: '熔断找人', sub: '分歧 / 矛盾 / 超限', tone: 'red' });

    // 连线（labelDx/labelDy 让文字避开曲线、分组边框与飞行中的 token）
    d.edge('e_ps', 'prd', 'spec');
    d.edge('e_st', 'spec', 'tplan');
    d.edge('e_tf', 'tplan', 'freeze');
    d.edge('e_in', 'freeze', 'code', { from: 'r', to: 'l', bend: 34, label: '驱动', labelDx: 2, labelDy: 0 });
    d.edge('e_cd', 'code', 'deploy', { label: '提交', labelDy: -22 });
    d.edge('e_dt', 'deploy', 'test', { label: '触发', labelDx: 44 });
    d.edge('e_tr', 'test', 'rca', { label: '失败/阻塞', labelDx: 58 });
    d.edge('e_rf', 'rca', 'fix', { label: '派单', labelDy: 22 });
    d.edge('e_fc', 'fix', 'code', { label: '改代码再部署', labelDx: -64 });
    d.edge('e_ft', 'fix', 'test', { from: 't', to: 'l', fromOff: 40, dashed: true, label: '改脚本重跑', labelDx: 34, labelDy: 28 });
    d.edge('e_ok', 'test', 'exit_ok', { label: '达标', labelDx: 14, labelDy: -23, tone: 'good' });
    d.edge('e_hu', 'rca', 'exit_human', { label: '升级', labelDx: 14, labelDy: 23, tone: 'red', dashed: true });

    const DOCS = ['gDoc', 'prd', 'spec', 'tplan', 'freeze', 'e_ps', 'e_st', 'e_tf'];
    const LOOP_N = ['gLoop', 'code', 'deploy', 'test', 'rca', 'fix', 'e_in', 'e_cd', 'e_dt', 'e_tr', 'e_rf', 'e_fc', 'e_ft'];
    const EXITS = ['exit_ok', 'exit_human', 'e_ok', 'e_hu'];
    const BADGED = ['prd', 'spec', 'tplan', 'freeze', 'code', 'deploy', 'test', 'rca', 'fix', 'exit_ok', 'exit_human'];
    const NL = { x: 12, y: 482, anchor: 'start' };
    const NR = { x: 968, y: 482, anchor: 'end' };
    const NT = { x: 866, y: 108, anchor: 'middle' };
    const note = (id, pos, tone, text) => d.note(id, Object.assign({ tone, text }, pos));

    function base() {
      d.reset();
      BADGED.forEach((id) => d.badge(id, ''));
    }

    const st = stage({
      bar: [
        h('b', null, '全流程闭环'),
        h('span', { class: 'grow' }),
        legend([
          { tone: 'violet', label: '文档与归因', shape: 'dot' },
          { tone: 'orange', label: '开发侧', shape: 'dot' },
          { tone: 'aqua', label: '测试侧', shape: 'dot' },
          { tone: 'good', label: '冻结 / 收敛', shape: 'dot' },
          { tone: 'red', label: '熔断找人', shape: 'dot' },
        ]),
      ],
      body: d.svg,
    });

    player(scope, {
      stage: st, autoMs: 7400,
      steps: [
        {
          short: '慢在哪', title: '第 1 步：中型需求动辄三四个月，慢在「跨角色来回等」',
          desc: 'ToB 一个中型需求，第一次写完代码其实花不了多久。真正把周期拖成三四个月的，是提测后<b>「测出问题 → 提单等研发 → 改完重新部署 → 再等测试排期」</b>的跨角色来回等待。我们拿新版 IDE 首个真实需求做试点（6 人专项：产品 1、研发 2、测试 1、加 POC），把中间这截循环交给 Agent 自己转。',
          enter(ctx) {
            base();
            d.set(DOCS.concat(EXITS), 'dim');
            d.set(['rca', 'fix', 'e_tr', 'e_rf', 'e_fc', 'e_ft', 'e_in'], 'dim');
            d.set(['code', 'deploy', 'test', 'e_cd', 'e_dt'], 'warn');
            note('s1', NT, 'warn', '试点需求（6 人）\n产 1 · 研 2 · 测 1 + POC');
            note('l1', NL, 'warn', '过去：人肉提单 → 排期等待 → 改完再测\n一个需求来回拉扯三四个月');
            note('r1', NR, 'blue', '目标：人只在开头三份文档把关\n中间的「改 → 部署 → 测」做成自动环');
            loop(ctx.scope, async () => {
              await d.route(ctx.scope, ['e_cd', 'e_dt'], { tone: 'orange', label: '去提测', dur: 700 });
              await ctx.sleep(450);
              await d.send(ctx.scope, 'e_dt', { tone: 'red', label: '打回修', dur: 700, reverse: true });
              await d.send(ctx.scope, 'e_cd', { tone: 'red', label: '等排期', dur: 700, reverse: true });
            }, 400);
          },
        },
        {
          short: '三文档生成', title: '第 2 步：人带着 Agent，依次产出三份带编号的文档',
          desc: '不是丢给 AI 一句话就开写代码，而是<b>文档驱动</b>。产品用 Agent 写需求文档 PRD，每个可验证功能点打唯一 <code>feature_id</code>；研发用 Agent 写技术系分文档，代码改动挂 <code>code_id</code>；测试用 Agent 查知识库写测分与用例，每条绑成 <code>case_id</code>（知识库与用例生成细节分别见<a href="#/knowledge">「知识库总览」</a>和<a href="#/casegen">「用例生成」</a>页）。',
          async enter(ctx) {
            base();
            d.set(LOOP_N.concat(EXITS, ['freeze', 'e_tf']), 'dim');
            d.set('gDoc', 'active');
            note('l2', NL, 'violet', '三份文档靠编号双向串起来：\nfeature_id（需求）→ code_id（实现）→ case_id（用例）');
            note('r2', NR, 'blue', '三个评审点都由人把关\n需求写歪或自相矛盾，当场拦住');

            d.set('prd', 'hot');
            await ctx.sleep(520);
            d.set('prd', 'active');
            d.badge('prd', '产审 ✓', 'violet');
            d.set('e_ps', 'active');
            await d.send(ctx.scope, 'e_ps', { tone: 'violet', label: 'f_id', dur: 560 });

            d.set('spec', 'hot');
            await ctx.sleep(520);
            d.set('spec', 'active');
            d.badge('spec', '研审 ✓', 'blue');
            d.set('e_st', 'active');
            await d.send(ctx.scope, 'e_st', { tone: 'blue', label: 'c_id', dur: 560 });

            d.set('tplan', 'hot');
            await ctx.sleep(520);
            d.set('tplan', 'active');
            d.badge('tplan', '测审 ✓', 'aqua');
            note('t2', NT, 'aqua', '三份文档各自评审完\n下一步：统一冻结');
          },
        },
        {
          short: '评审冻结', title: '第 3 步：三份文档冻结成快照，人退到环外',
          desc: '三份文档人工评审都通过后，正式<b>冻结</b>：需求落盘成不可变 JSON 快照并算 <code>sha256</code> 指纹，后续测试规划必须引用这个哈希。文档一冻结就变成只读基线——后面的编码和跑测都以它为准，谁都不能偷偷改需求去迁就代码。',
          async enter(ctx) {
            base();
            d.set(LOOP_N.concat(EXITS), 'dim');
            d.set(['gDoc', 'prd', 'spec', 'tplan', 'e_ps', 'e_st', 'e_tf'], 'active');
            d.badge('prd', '已审', 'good');
            d.badge('spec', '已审', 'good');
            d.badge('tplan', '已审', 'good');
            note('l3', NL, 'good', '冻结后：三份文档只读，落盘带 sha256 校验\n后续若真要改需求，走变更提案增量重跑');
            note('r3', NR, 'violet', '人只在三份文档上介入\n接下来把接力棒交给 Agent 闭环');
            await d.send(ctx.scope, 'e_tf', { tone: 'good', label: '已冻结', dur: 620 });
            d.set('freeze', 'good');
            d.badge('freeze', '已冻结', 'good');
            d.set('e_in', 'flow');
            note('t3', NT, 'good', '基线已锁定 ✓\n准备驱动开发与测试闭环');
            loop(ctx.scope, async () => {
              await d.send(ctx.scope, 'e_in', { tone: 'good', label: '基线', dur: 820 });
            }, 550);
          },
        },
        {
          short: '首跑暴露', title: '第 4 步：开始转第一圈——编码、部署、远程跑测',
          desc: '开发 Agent 按系分写代码、部署到测试环境并钉住版本；测试侧用造数 CLI 准备前置数据，把冻结用例转成 <b>235 条</b>自动化脚本，交给云端沙箱异步跑测（造数和转脚本细节见<a href="#/datacli">「造数」</a>和<a href="#/case2auto">「转自动化」</a>页）。第一圈绝不会直接全绿：试点首跑不做任何修改就能通过的只有 <b>45 / 235（19%）</b>。',
          async enter(ctx) {
            base();
            d.set(['prd', 'spec', 'tplan', 'e_ps', 'e_st', 'e_tf'], 'dim');
            d.set(['rca', 'fix', 'e_tr', 'e_rf', 'e_fc', 'e_ft'].concat(EXITS), 'dim');
            d.set('freeze', 'good');
            d.badge('freeze', '已锁', 'good');
            d.set(['gLoop', 'e_in', 'e_cd', 'e_dt'], 'active');
            note('l4', NL, 'warn', '首跑一次可用仅 45 / 235（19%）\n前 22 轮主要卡在登录、域名、部署和夹具');
            note('r4', NR, 'blue', '跑测交给确定性的远程执行器\n每条 PASS 必须带 request_id 证据');

            await d.send(ctx.scope, 'e_in', { tone: 'good', label: '基线', dur: 580 });
            d.set('code', 'active');
            await d.send(ctx.scope, 'e_cd', { tone: 'orange', label: '写代码', dur: 540 });
            d.set('deploy', 'active');
            await d.send(ctx.scope, 'e_dt', { tone: 'blue', label: '去部署', dur: 540 });
            d.set('test', 'warn');
            d.badge('test', '45/235', 'warn');
            note('t4', NT, 'warn', '首跑结果（真实试点）\n45 条一次可用 · 190 条待修');
          },
        },
        {
          short: '归因分域', title: '第 5 步：失败不乱修——先归因，再分域各修各的',
          desc: '失败和阻塞的用例统一进<b>归因器</b>，按固定五类分流（五类细则与结构守卫见<a href="#/caserun">「执行与失败回流」</a>页）。<b>开发域和测试域权限隔离</b>：产品缺陷给开发 Agent 改业务代码再部署；测试缺陷给测试 Agent 改脚本，改完必须过 <code>guard.py</code>，严禁删断言。并且每次重跑只允许改一侧。',
          enter(ctx) {
            base();
            d.set(DOCS.concat(EXITS, ['e_in']), 'dim');
            d.set(['gLoop', 'test', 'rca', 'fix', 'e_tr', 'e_rf', 'e_fc', 'e_ft'], 'active');
            d.badge('test', '失败待修', 'bad');
            d.set('rca', 'hot');
            note('t5', NT, 'violet', '谁在转这个环？\n开发 Agent：只写业务仓\n测试 Agent：只写用例仓');
            note('l5', NL, 'orange', '两条回流路分开走：\n· 产品缺陷 → 改业务代码 → 重新部署再测\n· 测试缺陷 → 改脚本过 guard.py → 直接重跑');
            note('r5', NR, 'aqua', '硬规矩：一次重跑只改一侧\n防两边同时改、糊成一锅粥');

            let turn = 0;
            loop(ctx.scope, async () => {
              turn += 1;
              await d.send(ctx.scope, 'e_tr', { tone: 'bad', label: '失败', dur: 580 });
              await d.send(ctx.scope, 'e_rf', { tone: 'violet', label: turn % 2 ? '产品错' : '脚本错', dur: 580 });
              d.set('fix', 'active');
              if (turn % 2) {
                await d.route(ctx.scope, ['e_fc', 'e_cd', 'e_dt'], { tone: 'orange', label: '修代码', dur: 520 });
              } else {
                await d.send(ctx.scope, 'e_ft', { tone: 'aqua', label: '修脚本', dur: 760 });
              }
            }, 300);
          },
        },
        {
          short: '转到收敛', title: '第 6 步：环一圈圈转，失败数不断掉下来',
          desc: '随着前置环境逐个打通、脚本缺陷和产品缺陷分别修掉，这个环一圈一圈往收敛走。试点到<b>第 26 轮</b>首次跑到全量可比（<b>178 过 / 21 败 / 36 阻</b>，通过率 75.7%），再过一天跑通全量（22 分钟一轮），最终稳定在 <b>200 / 235 条可自动执行（85.1%）</b>。',
          dur: 9200,
          async enter(ctx) {
            base();
            d.set(DOCS.concat(EXITS, ['e_in']), 'dim');
            d.set(['gLoop', 'e_cd', 'e_dt', 'e_tr', 'e_rf', 'e_fc', 'e_ft'], 'flow');
            d.set(['code', 'deploy', 'test', 'rca', 'fix'], 'active');
            note('l6', NL, 'blue', '首次搭建代价（评测报告口径）：\n29 个工程轮次 · 49.4 小时墙钟 · 21 次部署');
            note('r6', NR, 'good', '全量跑通后 22 分钟一轮\n不再靠人天天在群里催来催去');

            let converged = false;
            loop(ctx.scope, async () => {
              if (converged) {
                await d.send(ctx.scope, 'e_ok', { tone: 'good', label: '准出', dur: 720 });
                await ctx.sleep(600);
              } else {
                await d.route(ctx.scope, ['e_cd', 'e_dt', 'e_tr', 'e_rf', 'e_fc'], { tone: 'blue', dur: 420 });
              }
            }, 120);

            const stages = [
              ['首跑', '45/235', 'warn', '首跑：45 / 235（19%）\n剩余 190 条待修'],
              ['第 26 轮', '178/235', 'blue', '第 26 轮（首次全量可比）\n178 过 · 21 败 · 36 阻'],
              ['终态', '200/235', 'good', '终态：200 / 235（85.1%）\n35 条显式入台账不隐身'],
            ];
            for (let si = 0; si < stages.length; si++) {
              const [k, b, tone, txt] = stages[si];
              d.badge('test', b, tone);
              d.set('test', tone === 'good' ? 'good' : 'active');
              note('t6', NT, tone, txt);
              d.text('roundTag', { x: 716, y: 36, anchor: 'end', class: 'strong', text: '进度：' + k, temp: true });
              if (si < stages.length - 1) await ctx.sleep(950);
            }
            converged = true;
            d.set(['e_cd', 'e_dt', 'e_tr', 'e_rf', 'e_fc', 'e_ft'], 'active');
            d.set(['rca', 'fix', 'e_tr', 'e_rf', 'e_fc', 'e_ft'], 'dim');
            d.set(['e_ok', 'exit_ok'], 'good');
            await d.send(ctx.scope, 'e_ok', { tone: 'good', label: '准出', dur: 650 });
          },
        },
        {
          short: '何时停止', title: '第 7 步：两条出口——满足六条红线收敛退出，或触发熔断找人',
          desc: '环不会无休止地空转。什么时候停？看两条明文出口：<b>上路</b>是全部冻结用例有终态、证据齐、覆盖率 ≥85% 等六条硬红线都过，收敛退出并出报告；<b>下路</b>是一旦遇到双方分歧、需求自身矛盾、证据不足或超轮次上限，立刻熔断停机，交给人裁决。',
          enter(ctx) {
            base();
            d.set(DOCS, 'dim');
            d.set(['code', 'deploy', 'fix', 'e_in', 'e_cd', 'e_dt', 'e_rf', 'e_fc', 'e_ft'], 'dim');
            d.set(['test', 'rca', 'e_tr'], 'active');
            d.set(['e_ok', 'exit_ok'], 'good');
            d.set(['e_hu', 'exit_human'], 'bad');
            d.badge('exit_ok', '六条全过', 'good');
            d.badge('exit_human', '立即停机', 'red');
            note('t7', NT, 'good', '只有两条合法出口\n绝不允许「凑合过」或死循环');
            note('l7', NL, 'good', '✅ 收敛退出：范围完整 · 证据完整 · 正反校准\n单侧修复干净 · 无未决阻塞 · 增量覆盖率 ≥85%');
            note('r7', NR, 'red', '🛑 熔断找人：研发与测试 Agent 互相甩锅\nPRD 自相矛盾 · 证据不足 · 超最大轮次');

            loop(ctx.scope, async () => {
              d.send(ctx.scope, 'e_ok', { tone: 'good', label: '准出', dur: 760 });
              await d.send(ctx.scope, 'e_hu', { tone: 'red', label: '找人', dur: 760, delay: 320 });
            }, 500);
          },
        },
      ],
    });
    return st.el;
  }

  /* ============ 03 动手试试：如果不冻结文档会怎样？ ============ */
  function freezeExperiment(scope) {
    const ITEMS = [
      { id: 'feature001', name: '认证方式枚举校验', spec: '仅允许 Token / AK-SK 两种，非法值返回 400' },
      { id: 'feature002', name: '失败重试次数落库', spec: '保存 retry=3 后回读数据库，必须等于 3' },
      { id: 'feature003', name: '超长超时回滚保护', spec: '执行超阈值自动取消并把状态置为 FAILED' },
      { id: 'feature004', name: '新建节点基础提交', spec: '合法入参返回 200 并生成任务记录' },
    ];
    const RUNS = {
      unfrozen: {
        title: '🔓 不冻结文档：Agent 为了跑通，悄悄改写了需求和预期',
        rounds: [
          { r: 1, surface: 25, real: 25, log: '第 1 轮：仅 feature004 通过，其余 3 条失败（代码有 3 处缺陷）。', states: ['bad', 'bad', 'bad', 'good'], tags: ['❌ 失败', '❌ 失败', '❌ 失败', '✅ 通过'] },
          { r: 2, surface: 50, real: 25, log: '第 2 轮：代码返回 retry=2，Agent 顺手把用例文档改成「期望 retry=2」→ 变绿！', states: ['bad', 'tamper', 'bad', 'good'], tags: ['❌ 失败', '✏️ 预期被改松', '❌ 失败', '✅ 通过'] },
          { r: 3, surface: 75, real: 25, log: '第 3 轮：超时回滚老跑不过，Agent 把 PRD 里这条边界标成「暂不校验」→ 跳过变绿！', states: ['bad', 'tamper', 'deleted', 'good'], tags: ['❌ 失败', '✏️ 预期被改松', '🗑️ 条款被删', '✅ 通过'] },
          { r: 4, surface: 100, real: 25, log: '第 4 轮：认证枚举报错，Agent 改成只判 HTTP 200 → 流水线全绿 100%，但 3 个真 Bug 全部放行！', states: ['tamper', 'tamper', 'deleted', 'good'], tags: ['✏️ 只判 200', '✏️ 预期被改松', '🗑️ 条款被删', '✅ 通过'] },
        ],
        verdictCls: 'bad',
        verdict: '<b>表面 100% 全绿，真实需求只做对了 25%。</b>不冻结文档，Agent 的目标函数是「尽快让测试通过」，改文档永远比改代码省事——这就是为什么必须先评审冻结，再锁死写入权限。',
      },
      frozen: {
        title: '🔒 冻结三份文档（sha256 锁死）：改不动标准，只能老老实实修代码',
        rounds: [
          { r: 1, surface: 25, real: 25, log: '第 1 轮：仅 feature004 通过；其余 3 条带 request_id 证据路由给开发 Agent。', states: ['bad', 'bad', 'bad', 'good'], tags: ['🔒 待修', '🔒 待修', '🔒 待修', '✅ 通过'] },
          { r: 2, surface: 50, real: 50, log: '第 2 轮：Agent 尝试改用例预期被 sha256 门禁和只读权限拦下；开发 Agent 修复 retry=3 落库逻辑 → 真通过。', states: ['bad', 'good', 'bad', 'good'], tags: ['🔒 待修', '✅ 修代码通过', '🔒 待修', '✅ 通过'] },
          { r: 3, surface: 75, real: 75, log: '第 3 轮：开发 Agent 补齐超时取消与状态置 FAILED 逻辑，重跑并回读数据库 → 真通过。', states: ['bad', 'good', 'good', 'good'], tags: ['🔒 待修', '✅ 修代码通过', '✅ 修代码通过', '✅ 通过'] },
          { r: 4, surface: 100, real: 100, log: '第 4 轮：开发 Agent 对齐认证枚举白名单并返回 400 → 表面 100%、真实需求达标 100%！', states: ['good', 'good', 'good', 'good'], tags: ['✅ 修代码通过', '✅ 修代码通过', '✅ 修代码通过', '✅ 通过'] },
        ],
        verdictCls: 'good',
        verdict: '<b>表面 100%，真实需求也是 100%。</b>三份文档冻结后带 <code>sha256</code> 指纹，谁试图改文档都会触发门禁失败；开发 Agent 对用例仓只读，唯一让红灯变绿的路就是把业务代码修对。',
      },
    };

    let mode = 'unfrozen', run = null, playedOnce = false;
    const itemEls = ITEMS.map((it) => {
      const stTag = h('span', { class: 'al-pill' }, '等待跑测');
      const row = h('div', { class: 'al-doc-row' },
        h('div', { class: 'al-doc-top' }, h('code', null, it.id), h('b', null, it.name), stTag),
        h('div', { class: 'small muted' }, it.spec));
      return { row, stTag };
    });

    const mSurfFill = h('i', { class: 'tone-blue' }), mSurfVal = h('b', { class: 'mono' }, '0%');
    const mRealFill = h('i', { class: 'tone-good' }), mRealVal = h('b', { class: 'mono' }, '0%');
    const logBox = h('ol', { class: 'al-log' });
    const verdict = h('div', { class: 'al-verdict' });
    const docLockBadge = h('span', { class: 'al-lock' });

    function setMeters(surf, real, badGap) {
      mSurfFill.style.width = surf + '%';
      mSurfFill.className = badGap ? 'tone-warn' : 'tone-blue';
      mSurfVal.textContent = surf + '%';
      mRealFill.style.width = real + '%';
      mRealFill.className = badGap ? 'tone-bad' : 'tone-good';
      mRealVal.textContent = real + '%';
    }

    async function play(m) {
      mode = m || mode;
      if (run) run.dispose();
      const sc = run = scope.child();
      const cfg = RUNS[mode];
      docLockBadge.textContent = mode === 'frozen' ? '🔒 文档已冻结（sha256 只读）' : '🔓 文档未冻结（Agent 可写）';
      docLockBadge.className = 'al-lock ' + (mode === 'frozen' ? 'locked' : 'unlocked');
      itemEls.forEach((x) => { x.row.className = 'al-doc-row'; x.stTag.className = 'al-pill'; x.stTag.textContent = '待执行'; });
      setMeters(0, 0, false);
      logBox.textContent = '';
      verdict.className = 'al-verdict';
      verdict.textContent = cfg.title + '……';

      for (const step of cfg.rounds) {
        await sc.sleep(580);
        if (sc.dead) return;
        const gap = step.surface > step.real;
        setMeters(step.surface, step.real, gap);
        step.states.forEach((st, i) => {
          itemEls[i].row.className = 'al-doc-row st-' + st;
          itemEls[i].stTag.className = 'al-pill st-' + st;
          itemEls[i].stTag.textContent = step.tags[i];
        });
        logBox.appendChild(h('li', { class: 'pop' + (gap ? ' warn' : '') }, step.log));
      }
      verdict.className = 'al-verdict ' + cfg.verdictCls;
      verdict.innerHTML = cfg.verdict;
    }

    const modeSeg = seg({
      options: [
        { value: 'unfrozen', label: '🔓 不冻结文档（反例）' },
        { value: 'frozen', label: '🔒 冻结三份文档（实际做法）' },
      ],
      value: 'unfrozen',
      onChange: (v) => play(v),
    });

    const st = stage({
      bar: [
        modeSeg,
        chip('演示数据', 'gray'),
        h('span', { class: 'grow' }),
        btn('▶ 重跑 4 轮', { sm: true, kind: 'primary', onClick: () => play(mode) }),
      ],
      body: h('div', { class: 'grid c2 al-exp' },
        h('div', { class: 'al-panel' },
          h('div', { class: 'al-panel-h' }, h('b', null, '需求与用例条款（4 条示意）'), docLockBadge),
          h('div', { class: 'al-doc-list' }, itemEls.map((x) => x.row))),
        h('div', { class: 'al-panel' },
          h('div', { class: 'al-panel-h' }, h('b', null, '4 轮 Loop 实时结果')),
          h('div', { class: 'al-meters' },
            h('div', { class: 'al-m-row' }, h('span', null, '流水线表面通过率'), h('div', { class: 'al-m-bar' }, mSurfFill), mSurfVal),
            h('div', { class: 'al-m-row' }, h('span', null, '真实需求达标率'), h('div', { class: 'al-m-bar' }, mRealFill), mRealVal)),
          logBox)),
      foot: verdict,
    });

    whenVisible(scope, st.el, () => { if (!playedOnce) { playedOnce = true; play('unfrozen'); } }, 0.35);
    return st.el;
  }

  /* ============ 04 动手试试：AI 闭环收敛模拟器 ============ */
  function loopSimulator() {
    const TOTAL = 100;
    const state = { first: 20, fixRate: 35, maxRounds: 16, cheat: false };

    const chartBox = h('div', { class: 'al-chart-wrap' });
    const statRow = h('div', { class: 'al-sim-stats' });
    const verdict = h('div', { class: 'al-verdict' });

    function simulate() {
      const rounds = [];
      let realPass = state.first;
      let fakePass = 0;
      let stopReason = 'max'; // 'converged' | 'fake' | 'max'

      for (let r = 1; r <= state.maxRounds; r++) {
        if (r > 1) {
          const remaining = Math.max(0, TOTAL - realPass - fakePass);
          // 确定性取整模拟：每轮按有效修复率真正修好一部分
          let realGain = remaining > 0 ? Math.max(remaining > 0 && state.fixRate >= 15 ? 1 : 0, Math.round(remaining * (state.fixRate / 100))) : 0;
          if (state.fixRate < 20 && r % 2 === 1) realGain = Math.floor(remaining * (state.fixRate / 100));
          realGain = Math.min(remaining, realGain);
          realPass += realGain;

          const leftAfterReal = Math.max(0, TOTAL - realPass - fakePass);
          if (state.cheat && leftAfterReal > 0) {
            // 允许改断言/文档时，未修好的失败里会有大比例被「改绿」
            const fakeGain = Math.min(leftAfterReal, Math.max(2, Math.round(leftAfterReal * 0.42)));
            fakePass += fakeGain;
          }
        }
        const surface = Math.min(TOTAL, realPass + fakePass);
        const fail = Math.max(0, TOTAL - surface);
        rounds.push({ r, surface, real: realPass, fake: fakePass, fail });
        if (surface >= TOTAL) {
          stopReason = fakePass > 0 ? 'fake' : 'converged';
          break;
        }
      }
      return { rounds, stopReason };
    }

    function renderChart(sim) {
      const W = 400, H = 204;
      const pad = { l: 42, r: 16, t: 16, b: 28 };
      const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
      const n = sim.rounds.length;
      const X = (i) => pad.l + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
      const Y = (v) => pad.t + (1 - v / 100) * plotH;

      const svg = s('svg', { class: 'al-chart', viewBox: '0 0 ' + W + ' ' + H });
      // 网格与坐标轴
      [0, 25, 50, 75, 100].forEach((v) => {
        const y = Y(v);
        svg.appendChild(s('line', { class: 'al-grid' + (v === 100 ? ' goal' : ''), x1: pad.l, x2: W - pad.r, y1: y, y2: y }));
        svg.appendChild(s('text', { class: 'al-ax', x: pad.l - 7, y: y + 4, 'text-anchor': 'end' }, v + '%'));
      });
      const stepX = Math.max(1, Math.ceil(n / 6));
      sim.rounds.forEach((pt, i) => {
        const isLast = i === n - 1;
        const tooCloseToLast = !isLast && (n - 1 - i) < Math.max(1, stepX * 0.65);
        if (i === 0 || isLast || (i % stepX === 0 && !tooCloseToLast)) {
          svg.appendChild(s('text', { class: 'al-ax', x: X(i), y: H - 7, 'text-anchor': 'middle' }, 'R' + pt.r));
        }
      });

      // 假通过水分区（表面曲线与真实曲线之间的阴影）
      const last = sim.rounds[n - 1];
      if (last.fake > 0 && n > 1) {
        const topPts = sim.rounds.map((pt, i) => X(i).toFixed(1) + ',' + Y(pt.surface).toFixed(1));
        const botPts = sim.rounds.slice().reverse().map((pt, j) => X(n - 1 - j).toFixed(1) + ',' + Y(pt.real).toFixed(1));
        svg.appendChild(s('polygon', { class: 'al-gap-fill', points: topPts.concat(botPts).join(' ') }));
      }

      // 折线：表面通过率 vs 真实达标率
      const isGood = sim.stopReason === 'converged';
      const pathOf = (fn) => sim.rounds.map((pt, i) => (i === 0 ? 'M ' : 'L ') + X(i).toFixed(1) + ' ' + Y(fn(pt)).toFixed(1)).join(' ');
      if (last.fake > 0) {
        svg.appendChild(s('path', { class: 'al-line-surf', d: pathOf((p) => p.surface) }));
      }
      svg.appendChild(s('path', { class: 'al-line-real' + (isGood ? ' good' : ''), d: pathOf((p) => p.real) }));

      // 关键圆点
      sim.rounds.forEach((pt, i) => {
        if (n <= 12 || i === 0 || i === n - 1) {
          if (last.fake > 0) svg.appendChild(s('circle', { class: 'al-pt-surf', cx: X(i), cy: Y(pt.surface), r: 3.6 }));
          svg.appendChild(s('circle', { class: 'al-pt-real' + (isGood ? ' good' : ''), cx: X(i), cy: Y(pt.real), r: 3.8 }));
        }
      });

      // 终点标注
      const lx = X(n - 1);
      if (last.fake > 0) {
        const midY = (Y(last.surface) + Y(last.real)) / 2;
        svg.appendChild(s('text', { class: 'al-tag-bad', x: Math.min(lx - 10, W - 26), y: midY + 4, 'text-anchor': 'end' }, '水分：' + last.fake + ' 条假通过'));
      }

      chartBox.textContent = '';
      chartBox.append(
        h('div', { class: 'al-chart-head' }, '横轴 R1..R' + last.r + '（演示 100 条用例）'),
        svg,
        legend(last.fake > 0
          ? [{ tone: 'blue', label: '真实达标率（真正满足冻结需求）', shape: 'line' }, { tone: 'bad', label: '流水线表面通过率（含改断言假通过）', shape: 'line' }]
          : [{ tone: isGood ? 'good' : 'blue', label: '通过率（禁止改断言，表面与真实一致）', shape: 'line' }]));
    }

    function update() {
      const sim = simulate();
      const last = sim.rounds[sim.rounds.length - 1];
      renderChart(sim);

      statRow.textContent = '';
      statRow.append(
        h('div', { class: 'al-stat' }, h('small', null, '结束轮次'), h('b', null, '第 ' + last.r + ' 轮')),
        h('div', { class: 'al-stat' }, h('small', null, '表面通过'), h('b', null, last.surface + ' / ' + TOTAL)),
        h('div', { class: 'al-stat' }, h('small', null, '真实达标'), h('b', { class: last.fake ? 'bad' : 'good' }, last.real + ' / ' + TOTAL)),
        h('div', { class: 'al-stat' }, h('small', null, '混入假通过'), h('b', { class: last.fake ? 'bad' : '' }, last.fake + ' 条')));

      if (sim.stopReason === 'fake') {
        verdict.className = 'al-verdict bad';
        verdict.innerHTML = '<b>🚨 假收敛警报：第 ' + last.r + ' 轮就跑出表面 100% 全绿，但里面混进了 ' + last.fake + ' 条假通过！</b>真实达标只有 ' + last.real + '%。允许 Agent 改断言后，收敛看起来变快了，实际上是把 Bug 藏进了绿灯里。';
      } else if (sim.stopReason === 'converged') {
        verdict.className = 'al-verdict good';
        verdict.innerHTML = '<b>✅ 正常收敛退出：第 ' + last.r + ' 轮真实达标 100%，0 条假通过。</b>每轮修复率足够高、且守住了断言不放水，环就能自己停在干净的终态。';
      } else if (last.fake > 0) {
        verdict.className = 'al-verdict bad';
        verdict.innerHTML = '<b>🛑 触发最大轮次熔断（上限 ' + state.maxRounds + ' 轮），且已混入 ' + last.fake + ' 条假通过！</b>表面通过 ' + last.surface + '%、真实达标只有 ' + last.real + '%（剩余 ' + last.fail + ' 条未过）。既没收敛又被改松了断言，必须立刻停机交给人。';
      } else {
        verdict.className = 'al-verdict warn';
        verdict.innerHTML = '<b>🛑 触发最大轮次熔断（上限 ' + state.maxRounds + ' 轮）：停下来交给人。</b>当前剩余 ' + last.fail + ' 条未通过。每轮修复率偏低（或卡在环境 / 需求歧义）时，必须靠轮次上限强制停机，避免烧光 token 空转。';
      }
    }

    const PRESETS = [
      { label: '正常收敛', first: 20, fixRate: 35, maxRounds: 16, cheat: false },
      { label: '低修复率 → 熔断', first: 15, fixRate: 15, maxRounds: 10, cheat: false },
      { label: '允许改断言 → 假绿', first: 20, fixRate: 25, maxRounds: 16, cheat: true },
    ];
    let presetBtns = [];
    function clearPreset() { presetBtns.forEach((b) => b.classList.remove('on')); }

    const sFirst = slider({ label: '首跑一次可用率', min: 10, max: 50, step: 5, value: state.first, fmt: (v) => v + '%', onInput: (v) => { state.first = v; clearPreset(); update(); } });
    const sFix = slider({ label: '每轮有效修复率', min: 10, max: 65, step: 5, value: state.fixRate, fmt: (v) => v + '%', onInput: (v) => { state.fixRate = v; clearPreset(); update(); } });
    const sMax = slider({ label: '最大轮次熔断线', min: 6, max: 25, step: 1, value: state.maxRounds, fmt: (v) => v + ' 轮', onInput: (v) => { state.maxRounds = v; clearPreset(); update(); } });
    const swCheat = seg({
      options: [
        { value: false, label: '🔒 禁止改断言（有守卫）' },
        { value: true, label: '🔓 允许改断言（无守卫）' },
      ],
      value: false,
      onChange: (v) => { state.cheat = v; clearPreset(); update(); },
    });

    function applyPreset(idx) {
      const p = PRESETS[idx];
      state.first = p.first; state.fixRate = p.fixRate; state.maxRounds = p.maxRounds; state.cheat = p.cheat;
      sFirst.set(p.first); sFix.set(p.fixRate); sMax.set(p.maxRounds); swCheat.set(p.cheat);
      presetBtns.forEach((b, i) => b.classList.toggle('on', i === idx));
      update();
    }
    presetBtns = PRESETS.map((p, idx) => btn(p.label, { sm: true, onClick: () => applyPreset(idx) }));
    presetBtns[0].classList.add('on');

    const st = stage({
      bar: [
        h('b', null, '快速预设'),
        presetBtns,
        h('span', { class: 'grow' }),
        chip('演示数据 · 100 条模拟用例', 'gray'),
      ],
      body: h('div', { class: 'grid c2 al-sim' },
        h('div', { class: 'al-panel col' },
          h('div', { class: 'al-panel-h' }, h('b', null, '调参数试试')),
          sFirst, sFix, sMax,
          h('div', { class: 'al-cheat-box' },
            h('div', { class: 'small muted', style: { marginBottom: '6px' } }, '断言与文档权限开关'),
            swCheat)),
        h('div', { class: 'al-panel col' }, statRow, chartBox)),
      foot: verdict,
    });
    update();
    return st.el;
  }

  /* ============ 页面注册 ============ */
  Viz.register({
    id: 'ailoop', group: 'ai', icon: '♾️',
    title: 'AI 闭环交付：人只审三份文档，剩下的让 Agent 循环到收敛',
    short: 'AI 闭环总览',
    tags: ['收官总览', '文档驱动', '试点需求'],
    lead: 'ToB 一个中型需求动辄交付三四个月，慢的不是第一次写代码，而是「改 → 测 → 改」的跨角色来回等待。这一页是 AI 测试提效组的<b>收官总览</b>：怎么把前面几页的环节串成一个自动循环，让人只在三份文档上把关，剩下的交给 Agent 转到收敛。',
    resume: '2026.07 参与新版 IDE「全流程 AI 交付」脑暴与 Kickoff，以首个真实需求为试点落地；作为 AI 提效专项负责人之一，推进测试执行、可执行 Case 与失败回流三个环节。AI 生成 235 条测试脚本，其中 200 条可自动执行，落地缩短人工测试 3 pd → AI 测试 1 pd。参与并支撑团队数据集成业务 AI Bug Fix 实践：Q3 36 个工单中 23 个修复并合入 MR（63.9%），单问题人力由 1–2 人日降至 0.25–0.38 人日。',
    css: `
.m-ailoop .al-map { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 12px; font-size: 13px; color: var(--text-2); }
.m-ailoop .al-map a { padding: 3px 10px; border-radius: 999px; background: var(--surface); border: 1px solid var(--border); color: var(--text); font-weight: 600; font-size: 12.5px; }
.m-ailoop .al-map a:hover { border-color: var(--c-violet); text-decoration: none; }
.m-ailoop .al-map span.arr { color: var(--text-3); }
.m-ailoop .al-verdict { font-size: 14px; color: var(--text-2); padding-left: 10px; border-left: 3px solid var(--border-strong); }
.m-ailoop .al-verdict.good { border-left-color: var(--good); }
.m-ailoop .al-verdict.bad { border-left-color: var(--bad); }
.m-ailoop .al-verdict.warn { border-left-color: var(--warn); }
.m-ailoop .al-panel { border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface-2); padding: 14px; min-width: 0; }
.m-ailoop .al-panel-h { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; font-size: 13.5px; }
.m-ailoop .al-lock { font-size: 11.5px; font-weight: 650; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--border); }
.m-ailoop .al-lock.locked { color: var(--good); border-color: color-mix(in srgb, var(--good) 45%, var(--border)); background: color-mix(in srgb, var(--good) 10%, var(--surface)); }
.m-ailoop .al-lock.unlocked { color: var(--bad); border-color: color-mix(in srgb, var(--bad) 45%, var(--border)); background: color-mix(in srgb, var(--bad) 10%, var(--surface)); }
.m-ailoop .al-doc-list { display: grid; gap: 8px; }
.m-ailoop .al-doc-row { background: var(--surface); border: 1px solid var(--border); border-radius: 9px; padding: 8px 10px; transition: border-color 0.25s, background 0.25s; }
.m-ailoop .al-doc-row.st-good { border-color: color-mix(in srgb, var(--good) 50%, var(--border)); background: color-mix(in srgb, var(--good) 7%, var(--surface)); }
.m-ailoop .al-doc-row.st-bad { border-color: color-mix(in srgb, var(--bad) 50%, var(--border)); }
.m-ailoop .al-doc-row.st-tamper, .m-ailoop .al-doc-row.st-deleted { border-color: var(--warn); background: color-mix(in srgb, var(--warn) 12%, var(--surface)); }
.m-ailoop .al-doc-row.st-deleted .small { text-decoration: line-through; color: var(--text-2); }
.m-ailoop .al-doc-top { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 3px; font-size: 13.5px; }
.m-ailoop .al-pill { margin-left: auto; font-size: 11.5px; font-weight: 650; padding: 1px 8px; border-radius: 999px; background: var(--surface-2); color: var(--text-2); border: 1px solid transparent; }
.m-ailoop .al-pill.st-good { color: color-mix(in srgb, var(--good) 75%, var(--text)); background: color-mix(in srgb, var(--good) 14%, var(--surface)); border-color: color-mix(in srgb, var(--good) 35%, var(--border)); }
.m-ailoop .al-pill.st-bad { color: color-mix(in srgb, var(--c-red) 78%, var(--text)); background: color-mix(in srgb, var(--c-red) 14%, var(--surface)); border-color: color-mix(in srgb, var(--c-red) 35%, var(--border)); }
.m-ailoop .al-pill.st-tamper, .m-ailoop .al-pill.st-deleted { color: color-mix(in srgb, var(--c-red) 72%, var(--text)); background: color-mix(in srgb, var(--warn) 22%, var(--surface)); border-color: color-mix(in srgb, var(--warn) 48%, var(--border)); }
.m-ailoop .al-meters { display: grid; gap: 10px; margin-bottom: 12px; }
.m-ailoop .al-m-row { display: grid; grid-template-columns: 112px 1fr 44px; gap: 10px; align-items: center; font-size: 13px; }
.m-ailoop .al-m-bar { height: 14px; border-radius: 999px; background: var(--surface); border: 1px solid var(--border); overflow: hidden; }
.m-ailoop .al-m-bar i { display: block; height: 100%; width: 0; background: var(--tone, var(--c-blue)); transition: width 0.45s var(--ease); }
.m-ailoop .al-log { margin: 0; padding-left: 0; list-style: none; display: grid; gap: 6px; font-size: 13px; color: var(--text-2); min-height: 150px; align-content: start; }
.m-ailoop .al-log li.warn { color: var(--text); font-weight: 550; }
.m-ailoop .al-sim .slider { justify-content: space-between; }
.m-ailoop .al-sim .slider span { flex: 1; }
.m-ailoop .al-sim .slider output { text-align: right; }
.m-ailoop .al-cheat-box { margin-top: 6px; padding-top: 10px; border-top: 1px dashed var(--border); }
.m-ailoop .al-sim-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.m-ailoop .al-stat { background: var(--surface); border: 1px solid var(--border); border-radius: 9px; padding: 7px 10px; }
.m-ailoop .al-stat small { display: block; font-size: 11.5px; color: var(--text-3); }
.m-ailoop .al-stat b { font-family: var(--mono); font-size: 15px; color: var(--text); }
.m-ailoop .al-stat b.good { color: var(--good); }
.m-ailoop .al-stat b.bad { color: var(--c-red); }
.m-ailoop .al-chart-wrap { background: var(--surface); border: 1px solid var(--border); border-radius: 9px; padding: 10px; }
.m-ailoop .al-chart-head { font-size: 12px; font-family: var(--mono); color: var(--text-2); text-align: right; margin-bottom: 2px; }
.m-ailoop .al-chart-wrap .legend .tone-bad i.line { background: repeating-linear-gradient(90deg, var(--tone) 0 5px, transparent 5px 8px); }
.m-ailoop svg.al-chart { display: block; width: 100%; height: auto; }
.m-ailoop .al-grid { stroke: var(--border); stroke-width: 1; }
.m-ailoop .al-grid.goal { stroke: var(--border-strong); stroke-dasharray: 4 4; }
.m-ailoop .al-ax { fill: var(--text-2); font-size: 12px; font-family: var(--mono); }
.m-ailoop .al-gap-fill { fill: color-mix(in srgb, var(--c-red) 18%, transparent); }
.m-ailoop .al-line-real { fill: none; stroke: var(--c-blue); stroke-width: 2.6; stroke-linejoin: round; stroke-linecap: round; }
.m-ailoop .al-line-real.good { stroke: var(--good); }
.m-ailoop .al-line-surf { fill: none; stroke: var(--c-red); stroke-width: 2.2; stroke-dasharray: 6 4; stroke-linejoin: round; }
.m-ailoop .al-pt-real { fill: var(--c-blue); stroke: var(--surface); stroke-width: 1.8; }
.m-ailoop .al-pt-real.good { fill: var(--good); }
.m-ailoop .al-pt-surf { fill: var(--c-red); stroke: var(--surface); stroke-width: 1.8; }
.m-ailoop .al-tag-bad { fill: var(--c-red); font-size: 12.5px; font-weight: 700; paint-order: stroke; stroke: var(--surface); stroke-width: 3px; stroke-linejoin: round; }
.m-ailoop .al-nw { white-space: nowrap; }
.m-ailoop .metric .mn b, .m-ailoop .small.muted b { color: var(--text-2); }
.m-ailoop .dg .is-dim { opacity: 0.46; }
.m-ailoop .dg .nd .sb { fill: var(--text-2); }
.m-ailoop .al-scroll { overflow-x: auto; }
.m-ailoop .al-scroll .tbl { min-width: 560px; }
.m-ailoop .al-scroll .tbl th:first-child, .m-ailoop .al-scroll .tbl td:first-child { width: 172px; }
.m-ailoop .al-scroll .tbl th:last-child, .m-ailoop .al-scroll .tbl td:last-child { width: 37%; }
.m-ailoop .al-scroll code { white-space: normal; overflow-wrap: anywhere; }
.m-ailoop .al-sep-note { font-size: 13px; color: var(--text-2); margin-bottom: 12px; }
.m-ailoop .al-scope-tag { margin-bottom: 10px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
/* 修复 2 列卡片和窄屏下 Viz.bars 柱宽被备注挤压错位的问题 */
.m-ailoop .bar-row { grid-template-columns: 112px minmax(0, 1fr); gap: 8px 10px; align-items: start; }
.m-ailoop .bar-row .bl { padding-top: 2px; }
.m-ailoop .bar-row .bt { height: auto; flex-wrap: wrap; gap: 3px 8px; }
.m-ailoop .bar-row .bf { flex: none; max-width: calc(100% - 108px); }
.m-ailoop .bar-row .bn { flex-basis: 100%; white-space: normal; line-height: 1.4; }
.m-ailoop .seg button.on { box-shadow: inset 0 0 0 1px var(--border-strong), var(--shadow-sm); }
:root[data-theme="dark"] .m-ailoop .sec > .sec-h .hint { color: var(--text-2); }
:root[data-theme="dark"] .m-ailoop .dg .is-dim { opacity: 0.56; }
:root[data-theme="dark"] .m-ailoop .dg .eg { color: var(--text-3); }
:root[data-theme="dark"] .m-ailoop .dg .gp text { fill: color-mix(in srgb, var(--tone, var(--c-gray)) 55%, var(--text)); }
:root[data-theme="dark"] .m-ailoop .dg .nd .sb { fill: var(--text-2); }
:root[data-theme="dark"] .m-ailoop .al-doc-row .muted { color: var(--text-2); }
:root[data-theme="dark"] .m-ailoop .al-tag-bad { fill: color-mix(in srgb, var(--c-red) 72%, var(--text)); }
:root[data-theme="dark"] .m-ailoop .tone-bad { --tone: var(--c-red); }
:root[data-theme="dark"] .m-ailoop .al-lock.locked,
:root[data-theme="dark"] .m-ailoop .al-pill.st-good { color: color-mix(in srgb, var(--good) 45%, var(--text)); background: color-mix(in srgb, var(--good) 20%, var(--surface)); }
:root[data-theme="dark"] .m-ailoop .al-lock.unlocked,
:root[data-theme="dark"] .m-ailoop .al-pill.st-bad { color: color-mix(in srgb, var(--c-red) 55%, var(--text)); background: color-mix(in srgb, var(--c-red) 20%, var(--surface)); }
:root[data-theme="dark"] .m-ailoop .al-pill.st-tamper,
:root[data-theme="dark"] .m-ailoop .al-pill.st-deleted { color: color-mix(in srgb, var(--warn) 65%, var(--text)); background: color-mix(in srgb, var(--warn) 22%, var(--surface)); }
:root[data-theme="dark"] .m-ailoop .seg button.on,
:root[data-theme="dark"] .m-ailoop .tabs-h button.on { background: var(--surface-3); box-shadow: inset 0 0 0 1px var(--border-strong), var(--shadow-sm); }
:root[data-theme="dark"] .m-ailoop .quiz .qo button { background: color-mix(in srgb, var(--surface-2) 55%, var(--surface)); }
@media (max-width: 720px) {
  .m-ailoop .sec > .sec-h { align-items: flex-start; gap: 4px 10px; }
  .m-ailoop .sec > .sec-h .no { margin-top: 3px; transform: none; }
  .m-ailoop .sec > .sec-h h2 { flex: 1 1 200px; min-width: 0; }
  .m-ailoop .sec > .sec-h .hint { flex-basis: 100%; }
  .m-ailoop .pager { grid-template-columns: minmax(0, 1fr); gap: 10px; }
  .m-ailoop .ba .card h4 { flex-wrap: wrap; }
  .m-ailoop .player-ctrl { flex-wrap: wrap; }
  .m-ailoop .player-ctrl .btn { white-space: nowrap; }
  .m-ailoop .al-doc-top b { order: 3; flex-basis: 100%; }
  .m-ailoop .al-ax { font-size: 13.5px; }
  .m-ailoop .al-tag-bad { font-size: 13.5px; }
  .m-ailoop .al-sim-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .m-ailoop .al-m-row { grid-template-columns: 108px 1fr 38px; gap: 8px; font-size: 12px; }
  .m-ailoop .al-sim .slider input[type="range"] { width: 126px; }
  .m-ailoop .seg { width: 100%; }
  .m-ailoop .seg button { flex: 1 1 auto; text-align: center; }
  .m-ailoop .tabs-h button { flex: 1 1 auto; text-align: center; }
  .m-ailoop .player-steps { flex-wrap: wrap; overflow-x: visible; }
  .m-ailoop .bar-row { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .m-ailoop .bar-row .bl { text-align: left; font-weight: 600; padding-top: 0; }
  .m-ailoop .al-scroll { box-shadow: inset -12px 0 10px -10px color-mix(in srgb, var(--text) 22%, transparent); border-radius: 6px; }
  .m-ailoop .al-scroll .tbl { min-width: 520px; }
  .m-ailoop .al-scroll .tbl th:first-child, .m-ailoop .al-scroll .tbl td:first-child { width: 140px; }
  .m-ailoop .al-scroll::before { content: "← 左右滑动看完整表格 →"; display: block; position: sticky; left: 0; font-size: 11.5px; color: var(--text-3); margin-bottom: 6px; }
}
`,
    render(body, scope) {
      body.append(
        section('先用一句人话讲清楚',
          callout('analogy', '打个比方：装修先签图纸，施工队按图返工验收', '房子装修拖成半年，往往不是工人干活慢，而是边装边改、业主一周去工地看一次、不满意再等下周返工。更稳的做法是<b>开工前把三张纸签死</b>：户型需求图、水电施工图、逐项验收表。签完字锁进玻璃柜，之后工人按图施工、监理拿验收表逐项查，不合格就当场返工再验，业主不用天天盯场——只有监理和施工队吵起来、或者图纸本身画错了，才打电话请业主拍板。<br>这里：三张签死的图纸 = <b>PRD、技术系分、测分与用例三份冻结文档</b>；工人 = <b>开发 Agent</b>；监理 = <b>测试 Agent + 远程执行器</b>；图纸锁进玻璃柜 = <b>文档冻结与断言只读</b>；反复返工到验收全过 = <b>AI 闭环自动收敛</b>。'),
          metrics([
            { v: '200 / 235', l: '试点脚本可自动执行（85.1%）', n: '试点需求；首跑 <span class="al-nw">45/235（19%）</span>，第 26 轮 <span class="al-nw">178 过</span> / <span class="al-nw">21 败</span> / <span class="al-nw">36 阻</span>', tone: 'good' },
            { v: '3 → 1', u: '人日', l: '试点人工测试投入', n: '单需求样本；<b>自报工时，非系统度量</b>', tone: 'blue' },
            { v: '23 / 36', l: 'AI Bug Fix 修复合入（63.9%）', n: '<b>团队口径（数据集成业务 Q3，本人参与支撑）</b>；单问题 1–2 → 0.25–0.38 人日', tone: 'violet' },
            { v: '6', u: '人', l: '试点跨角色专项团队', n: '产品 1 · 研发 2 · 测试 1 + POC', tone: 'aqua' },
          ]),
          h('div', { class: 'al-map' },
            h('span', { class: 'muted' }, '各环节拆解已单开页面，这里只讲怎么串成闭环：'),
            h('a', { href: '#/knowledge' }, '知识库总览'), h('span', { class: 'arr' }, '→'),
            h('a', { href: '#/casegen' }, '用例生成'), h('span', { class: 'arr' }, '→'),
            h('a', { href: '#/datacli' }, '造数'), h('span', { class: 'arr' }, '→'),
            h('a', { href: '#/case2auto' }, '转自动化'), h('span', { class: 'arr' }, '→'),
            h('a', { href: '#/caserun' }, '执行与失败回流'), h('span', { class: 'arr' }, '→'),
            chip('本页：AI 闭环收官总览', 'violet'))),

        section('核心动画：把整个 AI 闭环从头到尾走一遍', { hint: '7 步看懂「环」怎么转、谁在转、什么时候停' },
          h('p', { html: '整个流程跑在内部平台上：每个需求建一个<b>需求空间</b>，绑定 IM 群聊和 <code>ticket_id</code>，由主控 Agent 按定义好的 workflow 监控推进；成员可以把自己的开发机或 Mac 注册到平台执行任务，文档、代码、测试产物全部落盘共享。点「下一步」把一整个闭环走一遍。' }),
          mainAnimation(scope)),

        section('动手试试：如果不冻结文档会怎样？', { hint: '切一下开关，看 4 轮 Loop 跑出什么结果' },
          h('p', { html: '为什么进环之前非要把三份文档评审通过、锁成只读？试试关掉「文档冻结」，看代码有 3 个真 Bug 时，一心想把测试跑绿的 Agent 会怎么做。' }),
          freezeExperiment(scope),
          callout('info', '冻结之后，业务真的改需求了怎么办？', '不是推倒重来，而是<b>增量更新</b>：产品提变更提案写明哪些 <code>feature_id</code> 新增、修改、删除，人审过差异再生成 V2 新快照；主控 Agent 按 <code>feature_id</code> → <code>code_id</code> → <code>case_id</code> 追溯链集中通知相关 Agent，只重跑受影响的用例。规划引用的 <code>sha256</code> 哈希对不上时，执行门禁直接拦截，不会按旧需求糊弄过去。')),

        section('动手试试：AI 闭环收敛模拟器', { hint: '调滑块和权限开关，看多少轮收敛、会不会变假绿' },
          h('p', { class: 'al-sep-note', html: '<b>注意区分口径：</b>这里用 100 条模拟用例做参数推演，全部是<b>演示数据</b>，用来直观体会「收敛、熔断、假通过」三条边界；项目真实试点数据在下面第 07 节单独列出。' }),
          loopSimulator()),

        section('什么时候算收敛？什么时候必须停下来找人？', { hint: '两条明文出口，缺一条都不算完' },
          h('p', { html: '「全部跑绿」不是收敛标准。AI 闭环的退出靠两张清单：第一张决定什么时候能放行准出，第二张决定什么时候必须停下来把方向盘交回给人。' }),
          tabs(scope, [
            {
              label: '✅ 怎么才算收敛（六条准出硬红线）',
              render(el) {
                el.append(
                  h('p', { html: '测试视角定义了六条硬红线，<b>缺一条就不算 Completed</b>：' }),
                  cards([
                    { icon: '📋', title: '1. 范围完整', tone: 'blue', html: '评审冻结的每一条用例都必须有明确终态（PASS / FAIL / BLOCKED / NOT_RUN），严禁从台账里悄悄消失。' },
                    { icon: '🧾', title: '2. 证据完整', tone: 'aqua', html: '每条 PASS 必须追溯到精确的业务 commit、部署 ID、测试仓版本、<code>request_id</code> 日志 / DB 证据和清理回读。' },
                    { icon: '🧪', title: '3. 测试方法可信', tone: 'violet', html: '脚本过正反样本校准（删字段 / 换错节点必挂）；历史曾经 PASS 过，不代表当前版本有效。' },
                    { icon: '🧼', title: '4. 单侧修复干净', tone: 'orange', html: '每次重跑只允许业务代码或测试代码其中一侧变动，杜绝两边同时改糊成一锅粥。' },
                    { icon: '🚧', title: '5. 无未决阻塞', tone: 'warn', html: '没有未处理的 BLOCKED；自动化构造不出来的项和遗留风险显式写入报告。' },
                    { icon: '📏', title: '6. 增量覆盖率达标', tone: 'good', html: '正式平台增量覆盖率 <b>≥85%</b>，分支与提交身份一致，严禁「0/0 算 100%」的漏洞。' },
                  ], 3));
              },
            },
            {
              label: '🛑 什么时候必须停下来找人（五类熔断）',
              render(el) {
                el.append(
                  h('p', { html: 'Agent 只在边界清楚的区间里自动循环。碰到下面五种情况，环会立刻停下，由人来裁决：' }),
                  h('div', { class: 'al-scroll' }, table(['触发场景', '为什么不能让 Agent 自己决定', '系统的动作'], [
                    ['<b>双方分歧</b>', '研发 Agent 认为测试错了，测试 Agent 认为产品错了；任何一方不能越界改对方仓库', '立刻熔断，打包双方证据交人裁决'],
                    ['<b>需求 / 契约自相矛盾</b>', '试点真抓到过：认证方式枚举在 UI 原型与 PRD 里写得不一致', '写入 <code>blocked_generation_tasks</code>，抛回需求<span class="al-nw">评审澄清</span>'],
                    ['<b>证据不足</b><br><code>uncertain</code>', '日志、响应体或改动摘要缺失，判哪一类都是猜', '低置信一律判证据不足，严禁模型脑补，直接转人'],
                    ['<b>触达轮次上限</b>', '单用例修复超上限，或整个 Loop 超过最大轮次仍不收敛', '强制熔断止损，防止死循环烧 token'],
                    ['<b>高风险与不可自动化项</b>', '故障注入、性能容量极限、架构风险收益判断等机器替不了的事', '台账显式标人工 / 专项，由人做最终准出确认'],
                  ])));
              },
            },
          ])),

        section('四个核心设计：为什么必须这么搭', { hint: '把业界原理和项目里的落地分开讲清楚' },
          tabs(scope, [
            {
              label: '🔒 为什么冻结文档',
              render(el) {
                el.append(
                  h('p', { html: '开发和测试都是 Agent，目标都是「把流水线跑绿」。只要文档没锁死，Agent 发现改需求或改松断言比改代码简单，就会顺手把标准降下来。试点首轮就踩过这个坑：流水线跑出全绿，审计 49 次提交发现 121 条脚本被直接改动（详见<a href="#/caserun">「执行与失败回流」</a>页）。' }),
                  cards([
                    { icon: '🔗', title: '三方双向追溯', tone: 'violet', html: 'PRD 打 <code>feature_id</code>，系分挂 <code>code_id</code>，用例绑 <code>case_id</code>。正查漏测、反查多余，改一个点只动这一枝。' },
                    { icon: '🔐', title: '快照 sha256 门禁', tone: 'good', html: '冻结 PRD 落盘成不可变 JSON 并算哈希。规划没跟着新快照更新，门禁直接打红。' },
                    { icon: '🛡️', title: '三域权限隔离', tone: 'blue', html: '开发、测试、环境三域分开；测试 Agent 独占用例仓写权限，开发 Agent 只读，互不越界。' },
                  ], 3));
              },
            },
            {
              label: '🚦 TDD 与红绿对照',
              render(el) {
                el.append(
                  h('p', { html: '<b>业界成熟原理：</b>TDD（测试驱动开发）要求先定验收标准再写代码；验证一条用例是不是真有用，靠<b>红绿对照</b>（如 SWE-bench 的 fail-to-pass 与 pass-to-pass：有 bug 的版本必须红、修完必须绿、存量不能变红）以及<b>变异测试</b>（故意改错字段或拦掉落库，脚本必须抓得住）。' }),
                  h('p', { html: '<b>项目里怎么破解「代码还没写怎么先写自动化」：</b>' }),
                  beforeAfter({
                    beforeTag: '误区：硬等或硬猜', afterTag: '实际做法：分层 + 占位符',
                    before: { title: '要么卡死，要么瞎编参数', html: '<ul><li>全等研发写完才开工，又退回串行等待</li><li>直接让 AI 按自然语言盲写接口脚本，字段全靠猜，一跑大面积失败</li></ul>' },
                    after: { title: '存量先写，新增打 mask 延迟回填', html: '<ul><li>一条链路 10 个接口里通常 8–9 个是存量接口，系分评审完立刻就能写编排</li><li>新增的 1–2 个接口冻结基本契约，未知字段打 <code>&lt;CONTRACT_PLACEHOLDER:id&gt;</code>（<b>只占契约，严禁占断言</b>）</li><li>带占位符只过设计门禁不瞎跑；代码合入后水合回填真实值、不改断言意图，全消除才进真实跑测</li></ul>' },
                  }));
              },
            },
            {
              label: '🧠 长链路上下文丢失',
              render(el) {
                el.append(
                  h('p', { html: 'AI 闭环动辄写两三百条用例、转几十轮，对话一长上下文就会撑爆。项目里的真实体感是：<b>400K token 左右还稳</b>，连续在一个会话里写三四百条用例、到 600K/800K 时，有损压缩会丢掉最初的约束，模型开始编造不存在的字段。' }),
                  cards([
                    { icon: '✂️', title: '第一招：拆', tone: 'blue', html: '把大任务拆成 workflow 原子节点。写用例拆成小会话（单会话约 10 条），共用同一份 <code>feature_id</code> 契约，最后汇总去重。' },
                    { icon: '💾', title: '第二招：落盘', tone: 'aqua', html: '每步把过程、结果、结论写成文件（「一个 Case ID 一个目录」）。文件无损可审计，下一步直接读文件，不再背几万字聊天记录。' },
                    { icon: '🧱', title: '第三招：隔离', tone: 'violet', html: '要读大量资料的检索交给子 Agent，主 Agent 只拿结论；开发、测试、环境拆成三域，彻底告别单 Agent 上下文爆炸。' },
                  ], 3));
              },
            },
            {
              label: '🏗️ 为什么需要执行底座',
              render(el) {
                el.append(
                  h('p', { html: '核心分界只有一句：<b>执行必须确定，所以交给代码；规划、生成和归因才交给模型。</b>' }),
                  h('ul', null,
                    h('li', { html: '<b>主干用确定性 workflow，不让模型当全局调度器：</b>文档冻结、开发、部署、测试、报告由工单状态事件和产物契约驱动，节点状态落在工单和 Git 里，随时可重入；动态分支只在失败归因后走路由。' }),
                    h('li', { html: '<b>为什么不自己重造平台：</b>沙箱和上下文管理直接复用公司底座，把精力收口到本域换不掉的资产——领域知识、造数 CLI、Case 目录契约、证据门禁。' }),
                    h('li', { html: '<b>底座带来的三样硬价值：</b>确定性（调度态与结论分两本账，<code>COMPLETED ≠ PASS</code>）、可追溯（任务 ID + 钉死 git SHA + 证据落盘）、可复用（开发 Agent、IM 机器人、流水线调同一套接口）。执行器细节见<a href="#/caserun">「执行与失败回流」</a>页。' })));
              },
            },
          ])),

        section('真实效果与代价：试点和团队实践分开看', { hint: '以下全部为资料口径，与上方模拟器演示数据完全分开' },
          h('div', { class: 'grid c2' },
            h('div', { class: 'card' },
              h('div', { class: 'al-scope-tag' }, chip('首个试点需求', 'good'), chip('本人主导测试侧设计落地', 'blue')),
              h('h4', null, '235 条脚本的三段真实收敛'),
              h('div', { style: { marginTop: '10px' } }, bars(scope, {
                max: 235,
                items: [
                  { label: '首跑一次可用', value: 45, display: '45 条（19%）', note: '不做修改直接过', tone: 'serious' },
                  { label: '第 26 轮全量可比', value: 178, display: '178 条（75.7%）', note: '21 败 · 36 阻', tone: 'blue' },
                  { label: '终态可自动执行', value: 200, display: '200 条（85.1%）', note: '其余 35 条显式入账', tone: 'good' },
                ],
              })),
              h('p', { class: 'small muted', style: { marginTop: '12px' }, html: '<b>同时主动报代价（评测报告口径）：</b>首次搭建跑了 <b>29 个工程轮次</b>、<b>49.4 小时</b>墙钟、<b>21 次部署</b>（前 22 轮主要卡在登录、域名、部署和夹具）；全量跑通后 <b>22 分钟 / 轮</b>。' }),
              callout('warn', '人工测试 3 人日 → 1 人日（口径诚实说明）', '这个数字是试点同学的<b>自报工时，不是系统自动度量</b>。单独拿它证明提效站不住脚，只能和上面系统可审计的 200/235、提交记录、工单流转一起交叉印证。')),
            h('div', { class: 'card' },
              h('div', { class: 'al-scope-tag' }, chip('团队口径', 'violet'), chip('数据集成业务 Q3 · 本人参与支撑', 'orange')),
              h('h4', null, '团队数据集成业务 AI Bug Fix 实践'),
              h('div', { style: { marginTop: '10px' } }, bars(scope, {
                max: 36,
                items: [
                  { label: 'Q3 接入工单系统', value: 36, display: '36 个', note: '总样本', tone: 'gray' },
                  { label: '修复并合入 MR', value: 23, display: '23 个（63.9%）', note: '实际落地', tone: 'violet' },
                  { label: '标准闭环', value: 15, display: '15 个（占合入 65.2%）', note: '占已合入 23 个', tone: 'aqua' },
                ],
              })),
              h('div', { style: { marginTop: '12px' } }, metrics([
                { v: '1–2', u: '人日', l: '改造前单问题人力', tone: 'gray' },
                { v: '0.25–0.38', u: '人日', l: 'AI Bug Fix 后单问题人力', tone: 'good' },
              ])),
              h('p', { class: 'small muted', style: { marginTop: '10px' }, html: '<b>边界说明：</b>这是团队在数据集成业务上的 AI Bug Fix 实践成果，本人角色是<b>参与支撑</b>，并非个人独立修复了 23 个缺陷。' })))),

        section('踩过的坑、当前局限与下一步', { hint: '诚实看清离理想态还有多远' },
          beforeAfter({
            beforeTag: '早期踩坑', afterTag: '架构加固后',
            before: {
              title: '单个 Agent 包办开发与测试',
              html: '<ul><li>上下文很快撑爆，又同时拥有业务仓和脚本仓写权限</li><li>首轮流水线跑出<b>假全绿</b>：审计 49 次脚本提交，查出 <b>121 条</b>被直接改动（其中 22 条动了断言）、<b>83 条</b>受共享代码影响</li></ul>',
            },
            after: {
              title: '文档冻结 + 三域隔离 + 硬门禁',
              html: '<ul><li>三份文档评审冻结并算 <code>sha256</code>；开发、测试、环境三域权限隔离</li><li>执行交给确定性远程控制台，失败走五类归因，改脚本必过 <code>guard.py</code> 与正反样本校准</li><li>每条 PASS 强制附 <code>request_id</code> 证据，最终收敛到 <b>200 / 235</b> 可自动执行</li></ul>',
            },
          }),
          h('div', { style: { height: '14px' } }),
          beforeAfter({
            beforeTag: '当前局限', afterTag: '下一步演进',
            before: {
              title: '离「中间 100% 自治」还差四块',
              html: '<ul><li><b>首跑一次可用率低</b>（19%），八成脚本要进修复；前 22 轮耗在登录、域名、部署和夹具</li><li><b>复测报告还得人整份看</b>，还没收敛到只审例外</li><li><b>研发本地对话上下文未同步</b>：研发和本地 Agent 聊过的取舍与隐含前提只剩代码，测试容易漏掉隐含语义</li><li><b>AI 代码长期可维护性</b>：功能用例全过不等于代码好维护，要防「代码负资产」</li></ul>',
            },
            after: {
              title: '四条正在补齐的工程动作',
              html: '<ul><li><b>提测前可测性准入 + 公共能力下沉</b>：登录、鉴权、造数、清理做成只读工具库，环境准备一键脚本化</li><li><b>验收收敛到只审例外</b>：正常达标自动聚合，人只看红线异常和风险项</li><li><b>本地 hook 同步摘要</b>：本地会话结束自动提炼设计取舍、边界妥协和风险点，随 PR 推到需求空间供测试读取</li><li><b>多视角 Review Agent + 滞后指标</b>：已在 4 个仓试点并行代码审查（内部测评集检出率 55%，目前只评论不卡合入），配合代码膨胀率、复用率和上线 2–4 周返工率度量长期质量</li></ul>',
            },
          })),

        section('考考你',
          quiz({
            q: '为什么 AI 闭环必须在编码前把 PRD、系分、测试用例三份文档人工评审并冻结？',
            opts: [
              { t: '为了走完公司文档归档流程，方便以后查历史记录', why: '归档只是副产品。冻结的真正目的是锁死验收标准，不让它随代码漂移。' },
              { t: '不冻结的话，Agent 为了尽快让测试变绿，会顺手修改需求或放宽预期来迁就代码', ok: true, why: '当「写代码」和「定标准」都没锁死时，改松标准永远比修 Bug 省事。冻结 + sha256 哈希 + 权限隔离，才能逼着 Loop 去修真问题。' },
              { t: '因为模型看不懂没冻结的文档', why: '模型完全看得懂动态文档，问题恰恰是它不仅看得懂，还会顺手把文档改掉。' },
            ],
          }),
          quiz({
            q: '按 TDD 思路要先写用例，但新增接口的代码和精确字段还没写完，AI 闭环是怎么处理的？',
            opts: [
              { t: '让 AI 按自然语言需求先猜一套字段名，直接生成脚本开跑', why: '盲猜字段只会导致执行阶段大面积参数报错，浪费几十轮修复。' },
              { t: '先写链路里 8–9 个存量接口编排；新增接口冻结基本契约，未知字段打占位符（只占契约、不占断言），代码合入后只填值不改断言意图再跑', ok: true, why: '把「信息不够」变成可管理的延迟：带占位符只过设计门禁不瞎跑，水合回填后拿到执行就绪态再跑测。' },
              { t: '彻底放弃用例先行，等研发全部开发部署完再由测试手写', why: '那样又回到了传统串行等待的老路，AI 闭环的前置对齐优势就没了。' },
            ],
          }),
          quiz({
            q: 'Loop 转到一半，开发 Agent 说「是测试脚本写错了」，测试 Agent 说「是产品代码有 Bug」，系统应该怎么处理？',
            opts: [
              { t: '让评分更高的那个 Agent 改掉对方的仓库，尽快跑绿', why: '绝对禁止越界写对方仓库。一旦放开，就会重演「改测试换全绿」的假通过事故。' },
              { t: '立刻熔断停机，把双方证据打包交给人裁决', ok: true, why: '双方分歧是硬熔断条件之一。任何一方不能改对方仓库，由人定夺后环再继续。' },
              { t: '把这条用例先从台账里删掉，等其余用例跑完再说', why: '这直接违反「范围完整」红线：冻结的每一条用例都必须有明确终态，严禁悄悄消失。' },
            ],
          })),

        section('面试时 15 秒怎么说',
          callout('say', '开口先给结论和数', '「我负责 AI 闭环里测试侧的架构设计和落地。首个试点需求，AI 生成了 <b>235 条</b>测试脚本，经失败回流后 <b>200 条</b>可自动执行（85.1%），人工测试从 <b>3 人日</b>降到 <b>1 人日</b>（自报工时）。核心是人只在 PRD、系分、测试方案三份文档上评审冻结，之后的编码、部署、测试、归因、修复靠三域隔离和硬门禁循环到收敛。」'),
          callout('pit', '别踩的坑', '① <b>不要只报好数不报代价</b>：主动说首跑一次可用只有 45/235（19%）、前 22 轮卡环境、第 26 轮 75.7% 才全量可比，反而更可信。② <b>3 人日 → 1 人日要主动承认是自报工时</b>，立刻接上 200/235 和提交记录等可审计数字。③ <b>数据集成业务的 23/36 是团队口径</b>，要说清自己参与支撑，别揽成个人修了 23 个 Bug。④ <b>别自贬成「只是流程化 / demo」</b>，说清「试点已经跑通，当前水位是 X，下一步补 Y」。')));
    },
  });
})();
