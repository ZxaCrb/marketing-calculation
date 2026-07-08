import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bot,
  BrainCircuit,
  Building2,
  Calculator,
  Check,
  CircleDollarSign,
  ClipboardCheck,
  Code2,
  Database,
  FileCode2,
  FileSpreadsheet,
  Filter,
  Fullscreen,
  Gauge,
  GitBranch,
  Layers3,
  LockKeyhole,
  MapPinned,
  MessageSquareText,
  Network,
  PackagePlus,
  Plug,
  Puzzle,
  Route,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Store,
  Table2,
  Target,
  TestTube2,
  TimerReset,
  TrendingUp,
  Users,
  Workflow,
  Wrench,
  X,
  Zap
} from 'lucide-react';
import coverImage from '../../../assets/presentation/qxh-cover-ai-data.png';
import transformImage from '../../../assets/presentation/qxh-sales-ops-transform.png';
import './ProjectPresentation.css';

const sections = [
  { id: 'cover', number: '00', label: '项目总览' },
  { id: 'background', number: '01', label: '业务场景' },
  { id: 'pain', number: '02', label: '现状痛点' },
  { id: 'solution', number: '03', label: '方案探索' },
  { id: 'final-solution', number: '04', label: '最终方案' },
  { id: 'architecture-turn', number: '05', label: '架构转折' },
  { id: 'platform', number: '06', label: '中台架构' },
  { id: 'dispatch', number: '07', label: '语义调度' },
  { id: 'branches', number: '08', label: '能力分支' },
  { id: 'installation', number: '09', label: '能力加装' },
  { id: 'coding', number: '10', label: 'AI Coding' },
  { id: 'quality', number: '11', label: '交付能力' },
  { id: 'finance-value', number: '12', label: '销财价值' },
  { id: 'sales-value', number: '13', label: '销管价值' }
];

const capabilities = [
  {
    code: '01',
    icon: MessageSquareText,
    title: '通用对话',
    type: '基础分支',
    description: '承接问候、能力介绍及非业务问题，让中台始终有自然的回应。',
    examples: ['你能做什么？', '介绍一下当前能力']
  },
  {
    code: '02',
    icon: SearchCheck,
    title: '产品数据查询',
    type: '数据查询分支',
    description: '在当前人员权限范围内查询产品、价格、费用、毛利等标准数据。',
    examples: ['勇闯 500ml 开票价', '纯生的 Z / S / W']
  },
  {
    code: '03',
    icon: Calculator,
    title: '营销政策测算',
    type: '计算执行分支',
    description: '理解政策描述，生成可编辑明细，再由确定性规则完成核算。',
    examples: ['10 件搭赠 3 件', '固定投入 3000 元']
  },
  {
    code: '04',
    icon: BrainCircuit,
    title: '业务政策问答',
    type: '知识服务分支',
    description: '连接业务知识工作流，回答政策、渠道、费用、核销与审批问题。',
    examples: ['终端费用如何核销？', '经销商政策怎么理解？']
  }
];

function SlideHeader({ chapter, eyebrow, title, description, light = false }) {
  return (
    <header className={`slide-header ${light ? 'light-text' : ''}`}>
      <div className="slide-kicker"><span>{chapter}</span>{eyebrow}</div>
      <h2>{title}</h2>
      {description ? <p>{description}</p> : null}
    </header>
  );
}

function FlowArrow() {
  return <span className="flow-arrow" aria-hidden="true"><ArrowRight size={18} /></span>;
}

function Metric({ value, unit, label, tone = 'blue' }) {
  return (
    <article className={`metric metric-${tone}`}>
      <strong>{value}<small>{unit}</small></strong>
      <span>{label}</span>
    </article>
  );
}

function CapabilityHub() {
  return (
    <div className="hub-diagram">
      <div className="hub-user">
        <Users size={27} />
        <b>所有业务用户</b>
        <span>只看见一个入口</span>
      </div>
      <div className="hub-link"><ArrowRight /></div>
      <div className="hub-core">
        <div className="hub-orbit orbit-one" />
        <div className="hub-orbit orbit-two" />
        <div className="hub-core-icon"><BrainCircuit size={34} /></div>
        <strong>中台调度智能体</strong>
        <span>理解问题 · 选择能力 · 组织结果</span>
        <i>唯一用户感知</i>
      </div>
      <div className="hub-branches">
        {capabilities.slice(1).map((capability) => (
          <article key={capability.code}>
            <span className="branch-plug"><Plug size={13} /></span>
            <capability.icon size={21} />
            <div><b>{capability.title}</b><small>{capability.type}</small></div>
          </article>
        ))}
        <article className="future-branch">
          <span className="branch-plug"><PackagePlus size={13} /></span>
          <Puzzle size={21} />
          <div><b>未来新能力</b><small>即插即用，持续扩展</small></div>
        </article>
      </div>
    </div>
  );
}

export function ProjectPresentation() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeCapability, setActiveCapability] = useState(2);
  const [valueMode, setValueMode] = useState('year');
  const deckRef = useRef(null);
  const slideRefs = useRef([]);

  const valueMetrics = useMemo(() => valueMode === 'year'
    ? { cost: '26.9', uses: '48.5', hours: '1.06' }
    : { cost: '2.24', uses: '4.04', hours: '0.09' }, [valueMode]);

  function goToSlide(index) {
    const boundedIndex = Math.max(0, Math.min(sections.length - 1, index));
    slideRefs.current[boundedIndex]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setMenuOpen(false);
  }

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActiveIndex(Number(visible.target.dataset.index));
    }, { root: deckRef.current, threshold: [0.45, 0.7] });
    slideRefs.current.forEach((slide) => slide && observer.observe(slide));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    function handleKeyDown(event) {
      if (['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(event.key)) {
        event.preventDefault();
        goToSlide(activeIndex + 1);
      }
      if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(event.key)) {
        event.preventDefault();
        goToSlide(activeIndex - 1);
      }
      if (event.key === 'Home') goToSlide(0);
      if (event.key === 'End') goToSlide(sections.length - 1);
      if (event.key === 'Escape') setMenuOpen(false);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex]);

  async function toggleFullscreen() {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.();
    else await document.exitFullscreen?.();
  }

  return (
    <div className="project-deck">
      <div className="deck-progress" style={{ '--progress': `${((activeIndex + 1) / sections.length) * 100}%` }} />
      <nav className="deck-nav" aria-label="章节导航">
        <a className="deck-brand" href="#cover" onClick={(event) => { event.preventDefault(); goToSlide(0); }}>
          <span className="brand-mark"><Sparkles size={18} /></span>
          <span><b>ONE AGENT · MANY CAPABILITIES</b><small>陕西事业部智能业务中台</small></span>
        </a>
        <div className="deck-nav-actions">
          <span className="page-indicator"><b>{String(activeIndex + 1).padStart(2, '0')}</b> / {String(sections.length).padStart(2, '0')}</span>
          <button type="button" className="icon-button" onClick={toggleFullscreen} aria-label="全屏演示"><Fullscreen size={18} /></button>
          <button type="button" className="menu-button" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen}>
            {menuOpen ? <X size={18} /> : <span className="menu-lines"><i /><i /></span>}目录
          </button>
        </div>
      </nav>

      <aside className={`chapter-menu ${menuOpen ? 'is-open' : ''}`}>
        <div className="chapter-menu-head"><span>CONTENTS</span><b>项目汇报目录</b></div>
        {sections.map((section, index) => (
          <button key={section.id} type="button" className={activeIndex === index ? 'active' : ''} onClick={() => goToSlide(index)}>
            <span>{section.number}</span>{section.label}<ArrowUpRight size={16} />
          </button>
        ))}
      </aside>

      <div className="side-dots" aria-label="快速翻页">
        {sections.map((section, index) => (
          <button key={section.id} type="button" className={activeIndex === index ? 'active' : ''} onClick={() => goToSlide(index)} aria-label={section.label}>
            <span>{section.label}</span>
          </button>
        ))}
      </div>

      <main className="deck-scroll" ref={deckRef}>
        <section className="deck-slide cover-slide" id="cover" data-index="0" ref={(node) => { slideRefs.current[0] = node; }} style={{ order: 0 }}>
          <img className="cover-image" src={coverImage} alt="智能数据分析中心" />
          <div className="cover-overlay" /><div className="cover-grid" />
          <div className="cover-content">
            <div className="cover-badge"><span>BUSINESS FIRST</span><i />销财 × 销管数字化升级实践</div>
            <p className="cover-overline">SNOW BEER · SHAANXI BUSINESS UNIT</p>
            <h1>秦小皇<br /><span>企业内部助手</span></h1>
            <p className="cover-summary">面向政策测算、业务问答、销售分析与终端核查的智能化探索</p>
            <div className="cover-tags">
              <span><Calculator size={16} />政策测算</span>
              <span><MessageSquareText size={16} />业务问答</span>
              <span><TrendingUp size={16} />销售分析</span>
              <span><Store size={16} />终端核查</span>
            </div>
          </div>
          <div className="cover-side-card">
            <span>BUSINESS SCENARIOS</span>
            <b>从真实业务场景出发</b>
            <p>把依赖人工 Excel 的数据处理工作，逐步沉淀为可复用的智能业务能力。</p>
            <div><strong>销财</strong><small>政策测算 · 业务政策问答</small></div>
            <div><strong>销管</strong><small>销售分析 · 终端门店核查</small></div>
          </div>
          <button className="scroll-hint" type="button" onClick={() => goToSlide(1)}><span>开始汇报</span><ArrowDown size={18} /></button>
        </section>

        <section className="deck-slide light-slide" id="background" data-index="1" ref={(node) => { slideRefs.current[1] = node; }} style={{ order: 1 }}>
          <div className="slide-inner">
            <SlideHeader chapter="01" eyebrow="BUSINESS SCENARIOS" title="从四类高频业务场景切入，核心都在处理数据" description="政策测算、政策问答、销售分析、终端核查，是销财与销管日常运营的共同基础，也是秦小皇首先要解决的业务场景。" />
            <div className="business-foundation">
              <div className="foundation-center">
                <Database size={34} /><b>业务数据处理能力</b><span>销财 + 销管的共同底座</span>
              </div>
              {[
                [Calculator, '政策测算', '快速判断政策投入与收益'],
                [MessageSquareText, '业务政策问答', '把专业口径交付给一线'],
                [TrendingUp, '销售统计分析', '多源数据联合查询与分析'],
                [Store, '终端门店核查', '从海量门店中识别异常']
              ].map(([Icon, title, text], index) => (
                <article key={title} className={`foundation-card foundation-${index + 1}`}>
                  <span>0{index + 1}</span><Icon size={25} /><b>{title}</b><p>{text}</p>
                </article>
              ))}
              <div className="foundation-line line-a" /><div className="foundation-line line-b" />
              <div className="foundation-line line-c" /><div className="foundation-line line-d" />
            </div>
            <div className="background-statement">
              <span>业务现实</span>
              <strong>数据需求越来越即时、碎片、临时、高频</strong>
              <p>但数据处理方式仍停留在人工下载、人工匹配、人工核算、人工反馈。</p>
            </div>
          </div>
        </section>

        <section className="deck-slide soft-slide" id="pain" data-index="2" ref={(node) => { slideRefs.current[2] = node; }} style={{ order: 2 }}>
          <div className="slide-inner">
            <SlideHeader chapter="02" eyebrow="CURRENT PAIN" title="人工 Excel 已成为业务响应与精细化管理的瓶颈" description="现有 TPM、CRM 无法覆盖临时、碎片和定制化的数据需求，每个问题仍要重新找人、找表、匹配、核算和反馈。" />
            <div className="pain-split">
              <article className="pain-panel">
                <div className="pain-panel-title"><CircleDollarSign /><span>销财场景</span><b>政策测算靠人接单</b></div>
                <div className="manual-chain"><span>业务咨询</span><FlowArrow /><span>销财找数</span><FlowArrow /><span>Excel 核算</span><FlowArrow /><span>人工反馈</span></div>
                <ul>
                  <li><TimerReset />同类问题高频重复，响应取决于人员是否在线</li>
                  <li><Gauge />核算口径和手工操作影响结果稳定性</li>
                  <li><Users />专业人员被大量低价值重复工作占用</li>
                </ul>
              </article>
              <article className="pain-panel">
                <div className="pain-panel-title"><MapPinned /><span>销管场景</span><b>多表查询靠人拼接</b></div>
                <div className="excel-stack"><FileSpreadsheet /><FileSpreadsheet /><FileSpreadsheet /><GitBranch /><strong>人工联合匹配</strong></div>
                <ul>
                  <li><TimerReset />临时需求多，查数与核数无法形成复用</li>
                  <li><Store />人均管理 400+ 终端，仍采用无差别跑店</li>
                  <li><Target />缺少量化核查目标，管理动作容易流于形式</li>
                </ul>
              </article>
              <aside className="pain-result">
                <b>最终表现</b>
                <div><span>慢</span><p>业务等数据</p></div>
                <div><span>贵</span><p>重复耗人力</p></div>
                <div><span>险</span><p>准确率波动</p></div>
                <div><span>弱</span><p>难形成管控</p></div>
              </aside>
            </div>
          </div>
        </section>

        <section className="deck-slide light-slide" id="solution" data-index="3" ref={(node) => { slideRefs.current[3] = node; }} style={{ order: 3 }}>
          <div className="slide-inner">
            <SlideHeader chapter="03" eyebrow="SOLUTION EXPLORATION" title="围绕准确、效率、安全，对三种方案逐一验证" description="项目没有直接套用 AI，而是从真实数据体量、计算准确率、建设成本和数据安全出发，逐步收敛可落地方案。" />
            <div className="solution-cards">
              <article><span>01 · 否决</span><FileSpreadsheet /><b>AI 直接处理 Excel</b><p>大文件超限、速度慢、准确率无法稳定，无法商用。</p></article>
              <FlowArrow />
              <article><span>02 · 搁置</span><Network /><b>对接数据中台接口</b><p>开发联调成本高，敏感业务数据还存在安全顾虑。</p></article>
              <FlowArrow />
              <article className="chosen"><span>03 · 验证可行</span><BrainCircuit /><b>数据库 + AI + 规则</b><p>数据先标准化，AI 理解问题，代码和规则稳定执行。</p></article>
            </div>
          </div>
        </section>

        <section className="deck-slide final-solution-slide" id="final-solution" data-index="4" ref={(node) => { slideRefs.current[4] = node; }} style={{ order: 4 }}>
          <div className="slide-inner">
            <SlideHeader chapter="04" eyebrow="FINAL SOLUTION" title="最终确定：数据库 + AI 语义理解 + 稳定业务规则" description="把“理解问题”和“执行任务”分开：AI 负责听懂业务语言，中台负责调度，数据库与规则负责给出可信结果。" />
            <div className="final-solution-flow">
              <article><FileSpreadsheet /><span>01</span><b>原始业务数据</b><p>Excel 数据清洗、规整</p></article>
              <FlowArrow />
              <article><Database /><span>02</span><b>标准化数据库</b><p>统一存储、权限访问</p></article>
              <FlowArrow />
              <article className="ai-step"><BrainCircuit /><span>03</span><b>AI 理解问题</b><p>识别意图、整理信息</p></article>
              <FlowArrow />
              <article><Route /><span>04</span><b>中台调度能力</b><p>选择对应业务分支</p></article>
              <FlowArrow />
              <article><ClipboardCheck /><span>05</span><b>输出业务结果</b><p>查询、测算、任务与留痕</p></article>
            </div>
            <div className="final-solution-principle">
              <div><BrainCircuit /><span>AI 的职责</span><b>理解用户要做什么</b><small>自然语言、上下文、意图判断</small></div>
              <strong>职责分离</strong>
              <div><Calculator /><span>系统的职责</span><b>稳定完成查询与计算</b><small>数据权限、业务规则、标准结果</small></div>
            </div>
            <div className="solution-outcomes">
              <span><Gauge /><b>更准确</b>数字由规则计算</span>
              <span><Zap /><b>更快速</b>无需重复人工处理</span>
              <span><ShieldCheck /><b>更安全</b>数据在权限内使用</span>
              <span><Puzzle /><b>可扩展</b>业务能力持续加装</span>
            </div>
          </div>
        </section>

        <section className="deck-slide architecture-turn-slide" id="architecture-turn" data-index="5" ref={(node) => { slideRefs.current[5] = node; }} style={{ order: 5 }}>
          <div className="slide-inner">
            <SlideHeader chapter="05" eyebrow="ARCHITECTURE TURN" title="方案可行之后，新的问题是：业务需求会越来越多" description="不同政策、规则和数据场景都可能形成一个独立 AI 应用。如果继续按需求复制应用，能力越多，入口、权限和维护就越复杂。" />
            <div className="architecture-turn-grid">
              <article className="demand-growth">
                <div className="turn-card-title"><TrendingUp /><span>业务需求持续增长</span></div>
                <div className="demand-items">
                  <span>政策规则 A 测算</span><span>政策规则 B 测算</span>
                  <span>产品数据查询</span><span>业务政策问答</span>
                  <span>终端异常筛查</span><span>销售数据分析</span>
                </div>
                <p>每一种需求都有自己的数据、规则和处理流程。</p>
              </article>
              <FlowArrow />
              <article className="app-sprawl">
                <div className="turn-card-title"><GitBranch /><span>如果每项需求都是一个 AI 应用</span></div>
                <div className="app-islands">
                  <span><Bot />AI 应用 01</span><span><Bot />AI 应用 02</span>
                  <span><Bot />AI 应用 03</span><span><Bot />AI 应用 04</span>
                </div>
                <ul><li>用户需要记住多个入口</li><li>身份、权限和会话重复建设</li><li>修改一项公共能力需要多处维护</li></ul>
              </article>
              <FlowArrow />
              <article className="architecture-insight">
                <div className="turn-card-title"><BrainCircuit /><span>架构必须转向</span></div>
                <div className="brain-and-tools">
                  <div><BrainCircuit /><b>一个大脑</b><small>统一理解与调度</small></div>
                  <strong>+</strong>
                  <div><Puzzle /><b>N 个能力</b><small>独立加装与替换</small></div>
                </div>
                <p>用户入口保持不变，业务能力在后台持续扩展。</p>
              </article>
            </div>
            <div className="mcp-inspiration">
              <span><Plug />参考 MCP 的连接理念</span>
              <p>大脑不需要内置所有能力，而是通过统一方式发现、调用和组合外部能力。</p>
              <strong>不再复制 AI 应用，转而沉淀可热插拔的业务能力</strong>
            </div>
          </div>
        </section>

        <section className="deck-slide platform-slide" id="platform" data-index="6" ref={(node) => { slideRefs.current[6] = node; }} style={{ order: 6 }}>
          <div className="slide-inner">
            <SlideHeader chapter="06" eyebrow="CORE ARCHITECTURE" title="秦小皇：一个中台调度大脑，连接所有可热插拔能力" description="架构转折最终形成秦小皇：用户始终只面对一个企业内部助手，业务能力可以独立增加、升级或替换。" />
            <CapabilityHub />
            <div className="hub-principles">
              <span><Bot /><b>一个人格</b>统一对话体验与业务入口</span>
              <span><Route /><b>一次判断</b>中台理解语义后自动选路</span>
              <span><Puzzle /><b>无限分支</b>每项能力可独立加装、升级、拆卸</span>
              <span><ShieldCheck /><b>统一治理</b>权限、日志、会话由中台集中管理</span>
            </div>
          </div>
        </section>

        <section className="deck-slide light-slide" id="branches" data-index="8" ref={(node) => { slideRefs.current[8] = node; }} style={{ order: 8 }}>
          <div className="slide-inner">
            <SlideHeader chapter="08" eyebrow="CURRENT CAPABILITY BRANCHES" title="秦小皇当前已具备四类能力分支" description="分支负责完成具体业务，中台负责决定何时调用。用户不需要选择功能，只需直接描述业务问题。" />
            <div className="branch-layout">
              <div className="branch-list">
                {capabilities.map((capability, index) => (
                  <button type="button" key={capability.code} className={activeCapability === index ? 'active' : ''} onClick={() => setActiveCapability(index)}>
                    <span>{capability.code}</span><capability.icon /><div><b>{capability.title}</b><small>{capability.type}</small></div><ArrowRight />
                  </button>
                ))}
              </div>
              <article className="branch-detail">
                <div className="branch-detail-head">
                  {(() => { const Icon = capabilities[activeCapability].icon; return <Icon size={30} />; })()}
                  <div><span>{capabilities[activeCapability].type}</span><h3>{capabilities[activeCapability].title}</h3></div>
                  <i><Plug size={13} />已接入中台</i>
                </div>
                <p>{capabilities[activeCapability].description}</p>
                <div className="branch-boundary">
                  <span><Check />适合处理</span>
                  {capabilities[activeCapability].examples.map((example) => <b key={example}>“{example}”</b>)}
                </div>
                <div className="branch-output"><Table2 /><div><b>标准化输出</b><small>答案、查询结果、可编辑表格或交互任务</small></div></div>
              </article>
              <aside className="branch-future">
                <Puzzle size={30} /><span>NEXT</span><h3>同一种架构<br />继续长出新能力</h3>
                <p>终端异常筛查、销售分析、费用核查，都可以作为新的独立分支加装。</p>
              </aside>
            </div>
          </div>
        </section>

        <section className="deck-slide soft-slide" id="installation" data-index="9" ref={(node) => { slideRefs.current[9] = node; }} style={{ order: 9 }}>
          <div className="slide-inner">
            <SlideHeader chapter="09" eyebrow="HOW TO INSTALL A CAPABILITY" title="新增业务场景，只需为秦小皇加装一项能力" description="每项能力由“能力说明文件 + 独立执行模块”组成。中台读懂说明后，就知道何时调用、如何使用、返回什么。" />
            <div className="install-layout">
              <article className="capability-file">
                <div className="file-title"><FileCode2 /><b>能力介绍文件</b><span>capability definition</span></div>
                <div className="file-row"><span>能力名称</span><b>营销政策测算</b></div>
                <div className="file-row"><span>能力描述</span><p>把营销政策文字转成可编辑测算，并输出稳定结果。</p></div>
                <div className="file-row"><span>何时使用</span><p>出现产品、数量、搭赠、固定投入、ROI 等测算诉求。</p></div>
                <div className="file-row"><span>何时不用</span><p>仅查询产品资料，或只询问政策知识时不调用。</p></div>
                <div className="file-row"><span>典型示例</span><p>“勇闯 10 件，搭赠纯生 3 件，测一下投入。”</p></div>
                <div className="file-row"><span>输出形式</span><p>可编辑测算表 + 计算结果 + 风险提示。</p></div>
              </article>
              <div className="install-steps">
                {[
                  [FileCode2, '写清能力说明', '让中台知道它是什么、什么时候用'],
                  [Wrench, '封装执行模块', '把查询、计算或工作流放进独立分支'],
                  [Plug, '注册到中台', '加入能力清单，不修改用户入口'],
                  [TestTube2, '用真实问题验证', '确认能选对分支、给出正确结果']
                ].map(([Icon, title, text], index) => (
                  <article key={title}><span>0{index + 1}</span><Icon /><div><b>{title}</b><p>{text}</p></div>{index < 3 ? <ArrowDown /> : <Check />}</article>
                ))}
              </div>
            </div>
            <div className="install-result"><PackagePlus /><b>加装完成后</b><span>用户不需要知道多了一个系统，只会发现原来的智能体“又学会了一件事”。</span></div>
          </div>
        </section>

        <section className="deck-slide dispatch-slide" id="dispatch" data-index="7" ref={(node) => { slideRefs.current[7] = node; }} style={{ order: 7 }}>
          <div className="slide-inner">
            <SlideHeader chapter="07" eyebrow="SEMANTIC DISPATCH" title="秦小皇通过语义理解，自动判断该调用哪项能力" description="能力说明文件提供判断依据，中台结合用户问题和会话上下文完成选择，再把任务交给最合适的业务分支。" />
            <div className="dispatch-demo">
              <div className="dispatch-question"><Users /><span>用户只管说业务话</span><strong>“勇闯 500ml 10 件，搭赠纯生 3 件，再固定投入 3000 元。”</strong></div>
              <div className="dispatch-brain">
                <div className="brain-pulse"><BrainCircuit size={40} /></div>
                <b>中台语义理解</b>
                <span>识别：产品 + 数量 + 搭赠 + 固定投入</span>
                <div className="decision-tags"><i>不是产品查询</i><i>不是政策问答</i><i className="selected">选择营销测算</i></div>
              </div>
              <div className="dispatch-execution"><Calculator /><span>能力分支执行</span><strong>查询产品数据 → 生成草稿 → 规则计算 → 返回结果</strong></div>
            </div>
            <div className="dispatch-rules">
              <article><MessageSquareText /><b>理解自然表达</b><p>不用记命令，不用选功能菜单。</p></article>
              <article><Route /><b>综合判断意图</b><p>能力描述、适用场景、反例共同参与判断。</p></article>
              <article><Workflow /><b>上下文连续调度</b><p>同一会话可继续补信息、修改和确认。</p></article>
              <article><ShieldCheck /><b>不确定时有兜底</b><p>规则与关键词保证核心业务不会随意选错。</p></article>
            </div>
          </div>
        </section>

        <section className="deck-slide light-slide" id="coding" data-index="10" ref={(node) => { slideRefs.current[10] = node; }} style={{ order: 10 }}>
          <div className="slide-inner">
            <SlideHeader chapter="10" eyebrow="AI CODING" title="AI Coding 可以让我把复杂业务构想快速转化为真实系统" description="从业务需求梳理、方案验证到功能开发，我可以更快完成完整闭环，并在真实使用中持续校准。" />
            <div className="coding-story">
              <div className="coding-path">
                {[
                  ['01', '先跑通真实问题', '用 FastGPT 工作流快速验证自然语言测算是否可行。'],
                  ['02', '深入业务再重做', '发现 AI 不能直接负责大文件和精确计算，重新划分人机边界。'],
                  ['03', '把经验固化进系统', '产品、权限、公式、会话、日志不再依赖某个人记住。'],
                  ['04', '把单点工具做成中台', '能力变成可插拔分支，为销管等新场景留下扩展空间。']
                ].map(([no, title, text], index) => (
                  <article key={no} className={index === 3 ? 'current' : ''}><span>{no}</span><i /><div><b>{title}</b><p>{text}</p></div></article>
                ))}
              </div>
              <div className="coding-achievement">
                <div className="achievement-title"><Sparkles /><span>个人交付能力提升</span></div>
                <h3>我完成的不只是一个 Demo<br />而是一套可以继续演进的业务系统</h3>
                <div className="achievement-grid">
                  <span><Check />能登录</span><span><Check />能按权限查数</span>
                  <span><Check />能稳定测算</span><span><Check />能编辑确认</span>
                  <span><Check />能保存会话</span><span><Check />能审计追溯</span>
                </div>
                <p>AI Coding 帮助我把业务理解、产品设计和系统实现连续起来，让一个人也能推动过去需要多个角色协作的完整交付。</p>
              </div>
            </div>
          </div>
        </section>

        <section className="deck-slide quality-slide" id="quality" data-index="11" ref={(node) => { slideRefs.current[11] = node; }} style={{ order: 11 }}>
          <div className="slide-inner">
            <SlideHeader chapter="11" eyebrow="DELIVERY CAPABILITY" title="AI Coding 可以让我在快速推进的同时，兼顾质量与后续扩展" description="我将业务规则、权限、测试和审计同步沉淀到系统中，使项目不仅能够演示，也具备持续投入实际业务的基础。" />
            <div className="quality-grid">
              {[
                [Layers3, '结构清楚', '入口、调度、能力、数据各自负责一件事，未来修改不会牵一发动全身。'],
                [TestTube2, '持续验证', '36 项自动化测试覆盖能力选择、政策问答、产品查询与权限边界。'],
                [LockKeyhole, '数据安全', '查询权限进入每一次请求，用户只能看到自己业务范围内的数据。'],
                [ClipboardCheck, '全过程留痕', '会话、AI 调用、能力运行、结果确认均可回看和审计。'],
                [Puzzle, '扩展不打扰用户', '新能力独立加装，中台统一调度，不增加新的入口和培训成本。'],
                [Gauge, '计算保持确定', 'AI 负责理解，公式和业务规则负责数字，避免“看起来合理”的错误。']
              ].map(([Icon, title, text], index) => (
                <article key={title}><span>0{index + 1}</span><Icon /><b>{title}</b><p>{text}</p></article>
              ))}
            </div>
            <div className="quality-proof">
              <Metric value="36" unit="项" label="自动化测试全部通过" />
              <Metric value="4" unit="类" label="当前业务能力分支" tone="cyan" />
              <Metric value="1" unit="个" label="统一中台智能入口" tone="violet" />
              <Metric value="0" unit="次" label="新增能力需要改变用户习惯" tone="navy" />
            </div>
          </div>
        </section>

        <section className="deck-slide value-slide" id="finance-value" data-index="12" ref={(node) => { slideRefs.current[12] = node; }} style={{ order: 12 }}>
          <div className="slide-inner">
            <SlideHeader chapter="12" eyebrow="FINANCE VALUE" title="销财测算：把重复核算变成即时自助服务" description="当前 Demo 已跑通核心流程，价值可以直接用人员、频次和节约时长进行量化。" />
            <div className="value-toolbar">
              <div className="segmented-control compact">
                <button className={valueMode === 'year' ? 'active' : ''} onClick={() => setValueMode('year')} type="button">年度口径</button>
                <button className={valueMode === 'month' ? 'active' : ''} onClick={() => setValueMode('month')} type="button">月度口径</button>
              </div>
              <p>266 人 × 5 次/日 × 3 分钟/次 × 初级岗位月薪 8,000 元</p>
            </div>
            <div className="finance-value-layout">
              <div className="value-hero">
                <span>可量化人工成本节约</span>
                <strong>{valueMetrics.cost}<small>万元</small></strong>
                <p>{valueMode === 'year' ? '预计全年节约人工成本' : '折算月均节约人工成本'}</p>
                <div className="value-bars"><i style={{ '--bar': '88%' }} /><i style={{ '--bar': '63%' }} /><i style={{ '--bar': '76%' }} /><i style={{ '--bar': '96%' }} /><i style={{ '--bar': '83%' }} /></div>
              </div>
              <div className="value-stats">
                <Metric value={valueMetrics.uses} unit="万次" label={valueMode === 'year' ? '年度业务调用量' : '月均业务调用量'} />
                <Metric value={valueMetrics.hours} unit="万小时" label={valueMode === 'year' ? '年度节约时长' : '月均节约时长'} tone="cyan" />
                <Metric value="3" unit="分钟" label="单次节约时长" tone="violet" />
                <Metric value="266" unit="人" label="陕西销售中心样本" tone="navy" />
              </div>
              <div className="value-transformation">
                <div><span>过去</span><b>业务问人</b><p>排队、找数、核算、反馈</p></div><ArrowRight />
                <div className="future"><span>现在</span><b>业务问中台</b><p>即时理解、自动查询、稳定计算</p></div>
              </div>
            </div>
            <div className="value-bottom-notes">
              <span><Zap /><b>响应提速</b>从等待人工转为即时自助</span>
              <span><ShieldCheck /><b>口径统一</b>同一规则输出同一结果</span>
              <span><Users /><b>人力升级</b>销财聚焦政策研判与业务优化</span>
            </div>
          </div>
        </section>

        <section className="deck-slide terminal-slide" id="sales-value" data-index="13" ref={(node) => { slideRefs.current[13] = node; }} style={{ order: 13 }}>
          <img className="terminal-image" src={transformImage} alt="从 Excel 人工处理到终端智能管控" />
          <div className="terminal-overlay" />
          <div className="slide-inner terminal-content">
            <SlideHeader chapter="13" eyebrow="SALES MANAGEMENT VALUE" title="销管场景：复用同一方案，把数据处理升级为经营动作" description="同样采用“数据库 + AI 理解 + 稳定规则”，只需为秦小皇加装终端异常筛查能力，不需要重新建设一套系统。" light />
            <div className="sales-value-flow">
              <article><Database /><span>数据进入数据库</span><b>销量、档案、运营等多表数据统一沉淀</b></article><FlowArrow />
              <article><BrainCircuit /><span>中台理解任务</span><b>知道业务要筛什么异常、为什么要查</b></article><FlowArrow />
              <article><Filter /><span>规则自动扫描</span><b>识别数据异常、运营异常与重点终端</b></article><FlowArrow />
              <article className="active"><Target /><span>转成经营动作</span><b>自动生成有明确目标的拜访任务</b></article>
            </div>
            <div className="sales-value-comparison">
              <article>
                <span>传统模式</span><h3>400+ 家门店<br />无差别定期维护</h3>
                <p>大量 2–3 秒形式化跑店，没有明确核查目标，人力被存量维护锁死。</p>
              </article>
              <div className="shift-arrow"><ArrowRight /><b>数据替人先判断</b></div>
              <article className="future">
                <span>目标模式</span><h3>异常门店精准管<br />稳定门店降频次</h3>
                <p>把人力释放给新终端开拓与市场增量，实现从被动维护到主动经营。</p>
              </article>
            </div>
            <div className="sales-value-summary">
              <span><Gauge /><b>管理提质</b>每次拜访都有量化审查目标</span>
              <span><Users /><b>释放人力</b>减少稳定门店的无效维护</span>
              <span><TrendingUp /><b>支持增长</b>把精力转向新终端与增量挖掘</span>
              <a href="/" className="back-to-app">进入业务系统<ArrowUpRight size={17} /></a>
            </div>
          </div>
        </section>
      </main>

      <div className="deck-controls">
        <button type="button" onClick={() => goToSlide(activeIndex - 1)} disabled={activeIndex === 0} aria-label="上一页"><ArrowLeft size={17} /></button>
        <button type="button" onClick={() => goToSlide(activeIndex + 1)} disabled={activeIndex === sections.length - 1} aria-label="下一页"><ArrowRight size={17} /></button>
      </div>
    </div>
  );
}
