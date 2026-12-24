import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import Lenis from 'lenis'
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, CircleHelp, Clock3, Layers3, Menu, Plus, RotateCcw, Sparkles, Target, Trash2, Upload, X } from 'lucide-react'
import { fetchData, readProgress, saveProgress, supabase, type Progress, type Question, type Subject, type Topic } from './db'

const Orbit = lazy(() => import('./Orbit'))

type Screen = 'home' | 'subject' | 'quiz' | 'result' | 'library'
type Mode = 'all' | 'topic' | 'mistakes' | 'never'
const colors = ['#b2e3cc', '#c4b8ff', '#f4cbaa', '#a8d7f0', '#f2b9c9']
const shuffle = <T,>(items: T[]) => { const result = [...items]; for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]] } return result }

export default function App() {
  const [data, setData] = useState<{ subjects: Subject[]; topics: Topic[]; questions: Question[] }>({ subjects: [], topics: [], questions: [] })
  const [progress, setProgress] = useState<Progress>(readProgress)
  const [screen, setScreen] = useState<Screen>('home')
  const [subjectId, setSubjectId] = useState<string | null>(null)
  const [mode, setMode] = useState<Mode>('all')
  const [topicId, setTopicId] = useState<string>('')
  const [exam, setExam] = useState<Question[]>([])
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [index, setIndex] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const mainRef = useRef<HTMLElement>(null)

  const refresh = async () => { const result = await fetchData(); setData(result) }
  useEffect(() => { refresh().catch(e => setError(e.message)) }, [])
  useEffect(() => {
    const lenis = new Lenis({ duration: 1.15, smoothWheel: true })
    let frame = 0
    const raf = (time: number) => { lenis.raf(time); frame = requestAnimationFrame(raf) }
    frame = requestAnimationFrame(raf)
    return () => { cancelAnimationFrame(frame); lenis.destroy() }
  }, [])
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !mainRef.current) return
    gsap.fromTo(mainRef.current.querySelectorAll('[data-reveal]'), { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: .7, ease: 'power3.out', stagger: .08, clearProps: 'all' })
  }, [screen, subjectId, index])

  const subject = data.subjects.find(s => s.id === subjectId)
  const subjectTopics = data.topics.filter(t => t.subject_id === subjectId)
  const subjectQuestions = data.questions.filter(q => q.subject_id === subjectId)
  const totalAnswers = Object.values(progress).reduce((sum, p) => sum + p.correct + p.wrong, 0)
  const totalCorrect = Object.values(progress).reduce((sum, p) => sum + p.correct, 0)
  const subjectStats = (id: string) => {
    const qs = data.questions.filter(q => q.subject_id === id)
    return { questions: qs.length, topics: data.topics.filter(t => t.subject_id === id).length, practiced: qs.filter(q => progress[q.id]).length }
  }
  const counts = useMemo(() => ({
    all: subjectQuestions.length,
    topic: subjectQuestions.filter(q => q.topic_id === topicId).length,
    mistakes: subjectQuestions.filter(q => (progress[q.id]?.wrong || 0) > 0).length,
    never: subjectQuestions.filter(q => (progress[q.id]?.wrong || 0) > 0 && (progress[q.id]?.correct || 0) === 0).length,
  }), [subjectQuestions, topicId, progress])

  const go = (next: Screen, id?: string) => { if (id) setSubjectId(id); setError(''); setScreen(next); setMobileMenu(false); window.scrollTo({ top: 0, behavior: 'instant' }) }
  const startExam = () => {
    let pool = subjectQuestions
    if (mode === 'topic') pool = pool.filter(q => q.topic_id === topicId)
    if (mode === 'mistakes') pool = pool.filter(q => (progress[q.id]?.wrong || 0) > 0).sort((a, b) => (progress[b.id]?.wrong || 0) - (progress[a.id]?.wrong || 0))
    if (mode === 'never') pool = pool.filter(q => (progress[q.id]?.wrong || 0) > 0 && (progress[q.id]?.correct || 0) === 0)
    if (pool.length < 10) { setError(`Precisas de pelo menos 10 perguntas neste conjunto. Existem ${pool.length}.`); return }
    setExam(shuffle(mode === 'mistakes' ? pool.slice(0, Math.max(10, Math.min(pool.length, 20))) : pool).slice(0, 10))
    setAnswers({}); setIndex(0); go('quiz')
  }
  const finish = (finalAnswers: Record<string, number>) => {
    const next = { ...progress }
    exam.forEach(q => { const p = next[q.id] || { correct: 0, wrong: 0 }; next[q.id] = finalAnswers[q.id] === q.correct_index ? { ...p, correct: p.correct + 1 } : { ...p, wrong: p.wrong + 1 } })
    setProgress(next); saveProgress(next); setAnswers(finalAnswers); go('result')
  }
  const answer = (choice: number) => {
    const next = { ...answers, [exam[index].id]: choice }
    setAnswers(next)
  }
  const nextQuestion = () => { if (answers[exam[index].id] === undefined) return; if (index === 9) finish(answers); else setIndex(index + 1) }
  const correctCount = exam.filter(q => answers[q.id] === q.correct_index).length
  const run = async (action: () => Promise<unknown>, message = 'Alterações guardadas.') => {
    setBusy(true); setError('')
    try { await action(); await refresh(); setError(message) } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível guardar.') } finally { setBusy(false) }
  }

  return <div className="app-shell">
    <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
      <button className="brand" onClick={() => go('home')} aria-label="Voltar ao início"><span className="brand-mark"><Layers3 size={23} strokeWidth={2.2} /></span><span>atlas<span className="brand-dot">.</span></span></button>
      <div className="side-group"><span className="side-label">O teu espaço</span>
        <button className={`nav-item ${screen === 'home' ? 'active' : ''}`} onClick={() => go('home')}><BookOpen size={18} /> Visão geral</button>
        <button className={`nav-item ${screen === 'library' ? 'active' : ''}`} onClick={() => go('library')}><Layers3 size={18} /> Biblioteca</button>
      </div>
      <div className="side-group courses"><div className="side-heading"><span className="side-label">Cadeiras</span><button aria-label="Adicionar cadeira" onClick={() => go('library')}><Plus size={16} /></button></div>
        {data.subjects.map(s => <button key={s.id} className={`nav-item ${subjectId === s.id && screen === 'subject' ? 'active' : ''}`} onClick={() => go('subject', s.id)}><span className="subject-dot" style={{ background: s.color }} />{s.name}</button>)}
        {data.subjects.length === 0 && <p className="side-empty">A tua primeira cadeira começa aqui.</p>}
      </div>
      <div className="side-bottom"><div className="side-note"><Sparkles size={18} /><p>Um pouco todos os dias faz a diferença.</p></div><div className="side-footer">Feito para aprender melhor.</div></div>
    </aside>
    <div className="mobile-top"><button className="brand" onClick={() => go('home')}><span className="brand-mark"><Layers3 size={20} /></span>atlas<span className="brand-dot">.</span></button><button className="icon-btn" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Abrir menu">{mobileMenu ? <X /> : <Menu />}</button></div>
    <main ref={mainRef} className="main">
      {screen === 'home' && <>
        <header className="topbar"><div className="breadcrumb">O teu espaço <span>/</span> Visão geral</div><div className="top-status"><span className="status-pulse" /> Pronto para estudar</div></header>
        <section className="hero" data-reveal><div className="hero-copy"><span className="hero-kicker"><span className="kicker-line" /> O TEU ESPAÇO DE ESTUDO</span><h1>Aprender é<br /><em>ir mais longe.</em></h1><p>Escolhe uma cadeira, põe os teus conhecimentos à prova e descobre onde podes melhorar.</p><button className="primary-btn" onClick={() => data.subjects.length ? go('subject', data.subjects[0].id) : go('library')}>{data.subjects.length ? 'Começar a estudar' : 'Criar primeira cadeira'}<ArrowRight size={18} /></button></div><Suspense fallback={null}><Orbit /></Suspense><div className="hero-index">ATLAS / 01</div></section>
        <section className="overview-section" data-reveal><div className="section-title"><div><span className="eyebrow">A tua evolução</span><h2>O caminho até aqui</h2></div><span className="section-aside">Cada resposta conta.</span></div><div className="stats-row"><div className="stat"><span>Respostas dadas</span><strong>{totalAnswers.toString().padStart(2, '0')}</strong><small>em todas as cadeiras</small></div><div className="stat"><span>Taxa de acerto</span><strong>{totalAnswers ? Math.round(totalCorrect / totalAnswers * 100) : 0}<i>%</i></strong><small>das respostas dadas</small></div><div className="stat"><span>Cadeiras</span><strong>{data.subjects.length.toString().padStart(2, '0')}</strong><small>na tua biblioteca</small></div></div></section>
        <section className="subjects-section" data-reveal><div className="section-title"><div><span className="eyebrow">A tua biblioteca</span><h2>Escolhe uma cadeira</h2></div><button className="text-link" onClick={() => go('library')}>Gerir biblioteca <ArrowRight size={17} /></button></div><div className="subject-grid">{data.subjects.map((s, i) => { const st = subjectStats(s.id); return <button className="subject-card" key={s.id} onClick={() => go('subject', s.id)} style={{ '--subject-color': s.color } as React.CSSProperties}><span className="card-top"><span className="card-icon"><BookOpen size={25} /></span><ArrowRight className="card-arrow" size={21} /></span><span className="card-copy"><small>{s.code || `CADEIRA ${String(i + 1).padStart(2, '0')}`}</small><strong>{s.name}</strong><span>{st.topics} temas <b>·</b> {st.questions} perguntas</span></span><span className="card-bottom"><span className="progress-track"><span style={{ width: `${st.questions ? st.practiced / st.questions * 100 : 0}%` }} /></span><small>{st.questions ? Math.round(st.practiced / st.questions * 100) : 0}% explorado</small></span></button> })}<button className="add-subject-card" onClick={() => go('library')}><span><Plus size={24} /></span><strong>Nova cadeira</strong><small>Expande o teu conhecimento</small></button></div></section>
      </>}

      {screen === 'subject' && subject && <>
        <header className="topbar"><button className="breadcrumb crumb-btn" onClick={() => go('home')}>Visão geral <span>/</span> {subject.name}</button><div className="top-status"><span className="status-pulse" /> Modo de estudo</div></header>
        <section className="subject-hero" data-reveal style={{ '--subject-color': subject.color } as React.CSSProperties}><div><button className="back-link" onClick={() => go('home')}><ArrowLeft size={17} /> Todas as cadeiras</button><div className="subject-hero-icon"><BookOpen size={30} /></div><p>{subject.code || 'A TUA CADEIRA'}</p><h1>{subject.name}</h1><span>{subjectTopics.length} temas <b>·</b> {subjectQuestions.length} perguntas disponíveis</span></div><div className="subject-hero-decor"><span /><span /><span /></div></section>
        <section className="exam-builder" data-reveal><div className="section-title"><div><span className="eyebrow">Prepara o teu exame</span><h2>Como queres praticar?</h2></div><span className="section-aside">10 perguntas. Até 1 erro para aprovar.</span></div><div className="mode-grid">
          {([['all', 'Exame completo', 'Perguntas aleatórias de toda a cadeira', <Layers3 size={23} />], ['topic', 'Por tema', 'Concentra-te num assunto específico', <Target size={23} />], ['mistakes', 'Mais erradas', 'Reforça onde tens mais dificuldade', <RotateCcw size={23} />], ['never', 'Nunca acertadas', 'Volta às perguntas ainda por dominar', <CircleHelp size={23} />]] as const).map(([m, title, description, icon]) => <button key={m} className={`mode-card ${mode === m ? 'selected' : ''}`} onClick={() => { setMode(m); setError('') }}><span className="mode-radio">{mode === m && <Check size={13} />}</span><span className="mode-icon">{icon}</span><strong>{title}</strong><small>{description}</small><span className="mode-count">{m === 'topic' && !topicId ? 'Escolhe um tema' : `${counts[m]} perguntas`}</span></button>)}
        </div>{mode === 'topic' && <div className="topic-picker"><label htmlFor="topic-select">Escolhe o tema</label><div className="select-wrap"><select id="topic-select" value={topicId} onChange={e => setTopicId(e.target.value)}><option value="">Seleciona um tema</option>{subjectTopics.map(t => <option value={t.id} key={t.id}>{t.name}</option>)}</select><ChevronDown size={18} /></div></div>}
        <div className="exam-action"><div><Clock3 size={18} /><span>Sem limite de tempo. Ao teu ritmo.</span></div><button className="primary-btn" disabled={mode === 'topic' && !topicId} onClick={startExam}>Começar exame <ArrowRight size={18} /></button></div></section>
        <section className="topics-section" data-reveal><div className="section-title"><div><span className="eyebrow">Explora o conteúdo</span><h2>Temas desta cadeira</h2></div><button className="text-link" onClick={() => go('library')}>Gerir perguntas <ArrowRight size={17} /></button></div><div className="topic-list">{subjectTopics.length ? subjectTopics.map((t, i) => <button key={t.id} onClick={() => { setMode('topic'); setTopicId(t.id); document.querySelector('.exam-builder')?.scrollIntoView({ behavior: 'smooth' }) }}><span className="topic-number">{String(i + 1).padStart(2, '0')}</span><strong>{t.name}</strong><span>{subjectQuestions.filter(q => q.topic_id === t.id).length} perguntas</span><ArrowRight size={18} /></button>) : <div className="empty-inline">Ainda não há temas nesta cadeira. Adiciona o primeiro na biblioteca.</div>}</div></section>
      </>}

      {screen === 'quiz' && exam.length === 10 && <><header className="topbar"><button className="breadcrumb crumb-btn" onClick={() => go('subject')}>{subject?.name} <span>/</span> Exame</button><div className="top-status"><Clock3 size={15} /> Sem limite de tempo</div></header><section className="quiz-wrap" data-reveal><div className="quiz-head"><span>Exame em curso</span><button onClick={() => go('subject')}><X size={16} /> Sair do exame</button></div><div className="quiz-progress"><div><span>Pergunta {index + 1} de 10</span><span>{Math.round(index / 10 * 100)}% concluído</span></div><span className="progress-track"><span style={{ width: `${index / 10 * 100}%` }} /></span></div><div className="question-panel"><span className="question-tag">{data.topics.find(t => t.id === exam[index].topic_id)?.name || subject?.name}</span><h1>{exam[index].prompt}</h1><div className="options">{exam[index].options.map((option, i) => <button key={i} className={answers[exam[index].id] === i ? 'chosen' : ''} onClick={() => answer(i)}><span>{String.fromCharCode(65 + i)}</span><strong>{option}</strong><span className="option-check">{answers[exam[index].id] === i && <Check size={15} />}</span></button>)}</div></div><div className="quiz-bottom"><button className="secondary-btn" disabled={index === 0} onClick={() => setIndex(index - 1)}><ArrowLeft size={17} /> Anterior</button><span>Escolhe uma resposta para continuar</span><button className="primary-btn" disabled={answers[exam[index].id] === undefined} onClick={nextQuestion}>{index === 9 ? 'Ver resultado' : 'Próxima pergunta'} <ArrowRight size={17} /></button></div></section></>}

      {screen === 'result' && <><header className="topbar"><div className="breadcrumb">{subject?.name} <span>/</span> Resultado</div><div className="top-status"><Check size={16} /> Exame concluído</div></header><section className="result-hero" data-reveal><div className={`result-emblem ${correctCount >= 9 ? 'passed' : 'failed'}`}>{correctCount >= 9 ? <Check size={37} /> : <RotateCcw size={37} />}</div><span className="eyebrow">O teu resultado</span><h1>{correctCount >= 9 ? 'Exame aprovado!' : 'Continua a praticar.'}</h1><p>{correctCount >= 9 ? 'Conseguiste acertar pelo menos 9 de 10 perguntas.' : 'Precisas de acertar pelo menos 9 de 10 perguntas para aprovar.'}</p><div className="score"><strong>{correctCount}<span>/10</span></strong><span>respostas certas</span></div><div className="result-buttons"><button className="secondary-btn" onClick={() => go('subject')}>Voltar à cadeira</button><button className="primary-btn" onClick={startExam}>Novo exame <ArrowRight size={17} /></button></div></section><section className="review" data-reveal><div className="section-title"><div><span className="eyebrow">Revisão</span><h2>Revê as respostas</h2></div></div>{exam.map((q, i) => <details className="review-item" key={q.id}><summary><span className={answers[q.id] === q.correct_index ? 'review-icon right' : 'review-icon wrong'}>{answers[q.id] === q.correct_index ? <Check size={17} /> : <X size={17} />}</span><span><small>Pergunta {String(i + 1).padStart(2, '0')}</small><strong>{q.prompt}</strong></span><ChevronDown size={18} /></summary><div className="review-content"><p>A tua resposta: <strong>{q.options[answers[q.id]]}</strong></p><p>Resposta certa: <strong>{q.options[q.correct_index]}</strong></p>{q.explanation && <p className="explanation">{q.explanation}</p>}</div></details>)}</section></>}

      {screen === 'library' && <Library data={data} busy={busy} run={run} />}
      {error && <div className="toast" role="status"><span>{error}</span><button aria-label="Fechar aviso" onClick={() => setError('')}><X size={16} /></button></div>}
    </main>
  </div>
}

function Library({ data, busy, run }: { data: { subjects: Subject[]; topics: Topic[]; questions: Question[] }; busy: boolean; run: (action: () => Promise<unknown>, message?: string) => Promise<void> }) {
  const [subjectName, setSubjectName] = useState('')
  const [subjectCode, setSubjectCode] = useState('')
  const [color, setColor] = useState(colors[0])
  const [selected, setSelected] = useState('')
  const [topicName, setTopicName] = useState('')
  const [questionTopic, setQuestionTopic] = useState('')
  const [prompt, setPrompt] = useState('')
  const [options, setOptions] = useState(['', '', '', ''])
  const [correct, setCorrect] = useState(0)
  const [explanation, setExplanation] = useState('')
  const [tab, setTab] = useState<'subjects' | 'questions'>('subjects')
  const fileRef = useRef<HTMLInputElement>(null)
  useEffect(() => { if (!selected && data.subjects.length) setSelected(data.subjects[0].id) }, [selected, data.subjects])
  useEffect(() => { setQuestionTopic('') }, [selected])
  const topics = data.topics.filter(t => t.subject_id === selected)
  const questions = data.questions.filter(q => q.subject_id === selected)
  const addSubject = () => run(async () => { if (!supabase) throw Error('Sem ligação ao Supabase'); const { error } = await supabase.from('subjects').insert({ name: subjectName.trim(), code: subjectCode.trim(), color }); if (error) throw error; setSubjectName(''); setSubjectCode('') }, 'Cadeira criada.')
  const addTopic = () => run(async () => { if (!supabase) throw Error('Sem ligação ao Supabase'); const { error } = await supabase.from('topics').insert({ subject_id: selected, name: topicName.trim() }); if (error) throw error; setTopicName('') }, 'Tema criado.')
  const addQuestion = () => run(async () => { if (!supabase) throw Error('Sem ligação ao Supabase'); const { error } = await supabase.from('questions').insert({ subject_id: selected, topic_id: questionTopic || null, prompt: prompt.trim(), options: options.map(o => o.trim()), correct_index: correct, explanation: explanation.trim() }); if (error) throw error; setPrompt(''); setOptions(['', '', '', '']); setExplanation('') }, 'Pergunta guardada.')
  const importJson = async (file: File) => run(async () => {
    if (!supabase) throw Error('Sem ligação ao Supabase')
    const parsed: unknown = JSON.parse(await file.text())
    if (!Array.isArray(parsed)) throw Error('O ficheiro deve conter uma lista de perguntas.')
    const rows = parsed.map((item, i) => {
      if (!item || typeof item !== 'object') throw Error(`Pergunta ${i + 1} inválida.`)
      const q = item as Record<string, unknown>
      if (typeof q.prompt !== 'string' || q.prompt.trim().length < 5 || !Array.isArray(q.options) || q.options.length !== 4 || q.options.some(o => typeof o !== 'string' || !o.trim()) || !Number.isInteger(q.correct_index) || Number(q.correct_index) < 0 || Number(q.correct_index) > 3) throw Error(`Pergunta ${i + 1} inválida. Verifica prompt, options e correct_index.`)
      const topic = typeof q.topic === 'string' ? topics.find(t => t.name.toLowerCase() === String(q.topic).toLowerCase()) : undefined
      return { subject_id: selected, topic_id: topic?.id || null, prompt: q.prompt.trim(), options: q.options.map((o: string) => o.trim()), correct_index: q.correct_index, explanation: typeof q.explanation === 'string' ? q.explanation : '' }
    })
    const { error } = await supabase.from('questions').insert(rows)
    if (error) throw error
  }, 'Perguntas importadas.')
  const removeQuestion = (id: string) => run(async () => { if (!supabase) return; const { error } = await supabase.from('questions').delete().eq('id', id); if (error) throw error }, 'Pergunta apagada.')
  return <><header className="topbar"><div className="breadcrumb">O teu espaço <span>/</span> Biblioteca</div><div className="top-status"><span className="status-pulse" /> Conteúdo sincronizado</div></header><section className="library-hero" data-reveal><span className="eyebrow">Organiza o conhecimento</span><h1>A tua biblioteca<span>.</span></h1><p>Cria cadeiras, organiza temas e acrescenta as perguntas que queres dominar.</p></section><section className="library-body" data-reveal><div className="tabs"><button className={tab === 'subjects' ? 'active' : ''} onClick={() => setTab('subjects')}>Cadeiras e temas</button><button className={tab === 'questions' ? 'active' : ''} onClick={() => setTab('questions')}>Perguntas</button></div>
    {tab === 'subjects' ? <div className="library-columns"><div className="panel"><div className="panel-heading"><span className="panel-icon"><BookOpen size={20} /></span><div><h2>Nova cadeira</h2><p>Começa por criar uma área de estudo.</p></div></div><div className="form-fields"><label>Nome da cadeira<input value={subjectName} onChange={e => setSubjectName(e.target.value)} placeholder="Ex.: Anatomia Humana" maxLength={100} /></label><label>Código (opcional)<input value={subjectCode} onChange={e => setSubjectCode(e.target.value)} placeholder="Ex.: ANAT101" maxLength={30} /></label><div className="form-label">Cor da cadeira</div><div className="color-options">{colors.map(c => <button key={c} className={color === c ? 'active' : ''} style={{ background: c }} onClick={() => setColor(c)} aria-label={`Escolher cor ${c}`} />)}</div><button className="primary-btn" disabled={busy || subjectName.trim().length < 2} onClick={addSubject}>Criar cadeira <Plus size={17} /></button></div></div><div className="panel"><div className="panel-heading"><span className="panel-icon"><Target size={20} /></span><div><h2>Temas</h2><p>Divide a matéria em partes mais pequenas.</p></div></div><div className="form-fields"><label>Cadeira<select value={selected} onChange={e => setSelected(e.target.value)}>{data.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>Nome do tema<input value={topicName} onChange={e => setTopicName(e.target.value)} placeholder="Ex.: Sistema nervoso" maxLength={120} /></label><button className="secondary-btn" disabled={busy || !selected || topicName.trim().length < 2} onClick={addTopic}>Adicionar tema <Plus size={17} /></button><div className="mini-list">{topics.map(t => <div key={t.id}><span>{t.name}</span><small>{data.questions.filter(q => q.topic_id === t.id).length} perguntas</small></div>)}{!topics.length && <p>Ainda não há temas nesta cadeira.</p>}</div></div></div></div> : <div className="library-columns"><div className="panel question-form"><div className="panel-heading"><span className="panel-icon"><CircleHelp size={20} /></span><div><h2>Nova pergunta</h2><p>Quatro opções e uma resposta certa.</p></div></div><div className="form-fields"><label>Cadeira<select value={selected} onChange={e => { setSelected(e.target.value); setQuestionTopic('') }}>{data.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>Tema (opcional)<select value={questionTopic} onChange={e => setQuestionTopic(e.target.value)}><option value="">Sem tema</option>{topics.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label><label>Enunciado<textarea value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="Escreve aqui a pergunta..." rows={3} /></label><div className="form-label">Opções de resposta <small>Seleciona a correta</small></div>{options.map((o, i) => <div className="option-field" key={i}><button className={correct === i ? 'active' : ''} onClick={() => setCorrect(i)} aria-label={`Opção ${String.fromCharCode(65 + i)} correta`}>{correct === i ? <Check size={14} /> : String.fromCharCode(65 + i)}</button><input value={o} onChange={e => setOptions(options.map((v, j) => j === i ? e.target.value : v))} placeholder={`Opção ${String.fromCharCode(65 + i)}`} /></div>)}<label>Explicação (opcional)<textarea value={explanation} onChange={e => setExplanation(e.target.value)} placeholder="Porque é esta a resposta certa?" rows={2} /></label><button className="primary-btn" disabled={busy || !selected || prompt.trim().length < 5 || options.some(o => !o.trim())} onClick={addQuestion}>Guardar pergunta <Plus size={17} /></button></div></div><div className="right-stack"><div className="panel import-panel"><span className="panel-icon"><Upload size={20} /></span><h2>Importar perguntas</h2><p>Carrega um ficheiro JSON com várias perguntas de uma vez. Serão adicionadas à cadeira selecionada.</p><input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={async e => { const file = e.target.files?.[0]; if (file) await importJson(file); e.target.value = '' }} /><button className="secondary-btn" disabled={!selected || busy} onClick={() => fileRef.current?.click()}><Upload size={17} /> Escolher ficheiro</button><details className="format-help"><summary>Ver formato do JSON <ChevronDown size={15} /></summary><pre>{`[{\n  "prompt": "Qual é...?",\n  "options": ["A", "B", "C", "D"],\n  "correct_index": 0,\n  "topic": "Nome do tema",\n  "explanation": "Porque..."\n}]`}</pre></details></div><div className="panel"><h2>Perguntas desta cadeira <span className="count-badge">{questions.length}</span></h2><div className="question-list">{questions.map(q => <div key={q.id}><div><small>{topics.find(t => t.id === q.topic_id)?.name || 'Sem tema'}</small><strong>{q.prompt}</strong></div><button aria-label="Apagar pergunta" onClick={() => removeQuestion(q.id)}><Trash2 size={17} /></button></div>)}{!questions.length && <p>Ainda não há perguntas. Adiciona a primeira ou importa um ficheiro.</p>}</div></div></div></div>}
  </section></>
}
