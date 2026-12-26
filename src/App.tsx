import {
  lazy,
  Suspense,
  useLayoutEffect,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import gsap from 'gsap'
import Lenis from 'lenis'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ArrowDown,
  ChartNoAxesColumn,
  CheckCircle2,
  Circle,
  Shuffle,
  LibraryBig,
  BookOpen,
  Check,
  ChevronDown,
  CircleHelp,
  Layers3,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import '@fontsource-variable/dm-sans'
import 'lenis/dist/lenis.css'
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
import {
  fetchData,
  readProgress,
  saveProgress,
  supabase,
  type Progress,
  type Question,
  type Subject,
  type Topic,
} from './db'
import { randomizeOptions, shuffle } from './quiz'

const Orbit = lazy(() => import('./Orbit'))

type Screen = 'home' | 'quiz' | 'result' | 'library'
type Mode = 'all' | 'topic' | 'mistakes' | 'never'
const colors = ['#b2e3cc', '#c4b8ff', '#f4cbaa', '#a8d7f0', '#f2b9c9']

export default function App() {
  const [data, setData] = useState<{
    subjects: Subject[]
    topics: Topic[]
    questions: Question[]
  }>({ subjects: [], topics: [], questions: [] })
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
  const [confirmed, setConfirmed] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  const refresh = async () => {
    const result = await fetchData()
    setData(result)
    setLoaded(true)
    setSubjectId((prev) => prev ?? result.subjects[0]?.id ?? null)
  }
  useEffect(() => {
    refresh().catch((e) => setError(e.message))
  }, [])
  useEffect(() => {
    if (reduced || screen !== 'home') return
    const lenis = new Lenis({ duration: 0.92, smoothWheel: true })
    const transition = gsap.timeline({ paused: true })
    if (loaded && subjectId) {
      transition
        .to('.intro', {
          yPercent: -12,
          opacity: 0,
          duration: 0.48,
          ease: 'power1.in',
        })
        .fromTo(
          '.setup',
          { y: 45, opacity: 0.35 },
          { y: 0, opacity: 1, duration: 0.52, ease: 'power2.out' },
        )
      lenis.on('scroll', ({ scroll }: Lenis) =>
        transition.progress(
          Math.min(
            1,
            scroll /
              Math.max(
                1,
                Math.min(
                  innerHeight,
                  document.documentElement.scrollHeight - innerHeight,
                ),
              ),
          ),
        ),
      )
    }
    let frame = 0
    const raf = (time: number) => {
      lenis.raf(time)
      frame = requestAnimationFrame(raf)
    }
    frame = requestAnimationFrame(raf)
    return () => {
      cancelAnimationFrame(frame)
      lenis.destroy()
      transition.revert()
    }
  }, [screen, loaded, subjectId])
  useLayoutEffect(() => {
    if (reduced) return
    const ctx = gsap.context(() => {
      const article = mainRef.current?.querySelector('article')
      if (article)
        gsap.from(article.children, {
          opacity: 0,
          x: 32,
          rotationY: -8,
          stagger: 0.042,
          duration: 0.48,
          ease: 'power3.out',
          clearProps: 'all',
        })
      else gsap.from(mainRef.current!, { opacity: 0, duration: 0.35 })
    }, mainRef)
    return () => ctx.revert()
  }, [screen, index])
  const subject = data.subjects.find((s) => s.id === subjectId)
  const subjectTopics = data.topics.filter((t) => t.subject_id === subjectId)
  const subjectQuestions = data.questions.filter(
    (q) => q.subject_id === subjectId,
  )
  const counts = useMemo(
    () => ({
      all: subjectQuestions.length,
      topic: subjectQuestions.filter((q) => q.topic_id === topicId).length,
      mistakes: subjectQuestions.filter((q) => (progress[q.id]?.wrong || 0) > 0)
        .length,
      never: subjectQuestions.filter(
        (q) =>
          (progress[q.id]?.wrong || 0) > 0 &&
          (progress[q.id]?.correct || 0) === 0,
      ).length,
    }),
    [subjectQuestions, topicId, progress],
  )

  const go = (next: Screen, id?: string) => {
    if (id) setSubjectId(id)
    setError('')
    setScreen(next)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  const startExam = (mode: Mode) => {
    setMode(mode)
    let pool = subjectQuestions
    if (mode === 'topic') pool = pool.filter((q) => q.topic_id === topicId)
    if (mode === 'mistakes')
      pool = pool
        .filter((q) => (progress[q.id]?.wrong || 0) > 0)
        .sort(
          (a, b) => (progress[b.id]?.wrong || 0) - (progress[a.id]?.wrong || 0),
        )
    if (mode === 'never')
      pool = pool.filter(
        (q) =>
          (progress[q.id]?.wrong || 0) > 0 &&
          (progress[q.id]?.correct || 0) === 0,
      )
    if (pool.length < 10) {
      setError(
        `Precisas de pelo menos 10 perguntas neste conjunto. Existem ${pool.length}.`,
      )
      return
    }
    setConfirmed(0)
    setExam(
      shuffle(
        mode === 'mistakes'
          ? pool.slice(0, Math.max(10, Math.min(pool.length, 20)))
          : pool,
      )
        .slice(0, 10)
        .map((question) => randomizeOptions(question)),
    )
    setAnswers({})
    setIndex(0)
    go('quiz')
  }
  const finish = (finalAnswers: Record<string, number>) => {
    const next = { ...progress }
    exam.forEach((q) => {
      const p = next[q.id] || { correct: 0, wrong: 0 }
      next[q.id] =
        finalAnswers[q.id] === q.correct_index
          ? { ...p, correct: p.correct + 1 }
          : { ...p, wrong: p.wrong + 1 }
    })
    setProgress(next)
    saveProgress(next)
    setAnswers(finalAnswers)
    go('result')
  }
  const answer = (choice: number) => {
    const next = { ...answers, [exam[index].id]: choice }
    setAnswers(next)
  }
  const correctCount = exam.filter(
    (q) => answers[q.id] === q.correct_index,
  ).length
  const run = async (
    action: () => Promise<unknown>,
    message = 'Alterações guardadas.',
  ) => {
    setBusy(true)
    setError('')
    try {
      await action()
      await refresh()
      setError(message)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível guardar.')
    } finally {
      setBusy(false)
    }
  }

  const current = exam[index]
  const selectedAnswer = answers[current?.id]
  const locked = index < confirmed
  const feedbackRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (screen !== 'quiz' || !locked) return
    const panel = feedbackRef.current
    if (!panel) return
    const bounds = panel.getBoundingClientRect()
    if (bounds.bottom > window.innerHeight - 100 || bounds.top < 0) {
      panel.scrollIntoView({
        block: bounds.height > window.innerHeight - 100 ? 'start' : 'center',
        behavior: reduced ? 'instant' : 'smooth',
      })
    }
  }, [screen, index, locked])
  const hit = selectedAnswer === current?.correct_index
  const stats = subjectQuestions.map((q) => progress[q.id]).filter(Boolean)
  const total = stats.reduce((n, p) => n + p.correct + p.wrong, 0)
  const good = stats.reduce((n, p) => n + p.correct, 0)
  const quit = () => {
    if (screen !== 'quiz' || window.confirm('Sair e perder este exame?'))
      go('home')
  }
  const modes = [
    ['all', 'Exame completo', Shuffle],
    ['topic', 'Por tema', Layers3],
    ['mistakes', 'Mais erradas', RotateCcw],
    ['never', 'Nunca acertadas', Target],
  ] as const
  const action = () => {
    if (!locked) setConfirmed(index + 1)
    else if (index === 9) finish(answers)
    else {
      setIndex(index + 1)
      window.scrollTo(0, 0)
    }
  }
  return (
    <div className={screen}>
      <header className="nav">
        <button className="brand" onClick={quit}>
          <svg width="35" height="34" viewBox="0 0 36 34" fill="currentColor">
            {[0, 7, 14].map((y) => (
              <path
                key={y}
                transform={'translate(0 ' + y + ')'}
                d="M1 12 23 0 35 6 13 18Z"
                stroke="var(--paper)"
                strokeWidth="1.5"
              />
            ))}
          </svg>
          Atlas
        </button>
        {screen === 'quiz' ? (
          <button onClick={quit}>
            Sair <X />
          </button>
        ) : (
          <nav>
            <button aria-current={screen === 'home'} onClick={() => go('home')}>
              Estudar
            </button>
            <button
              aria-current={screen === 'library'}
              onClick={() => go('library')}
            >
              <LibraryBig /> Biblioteca
            </button>
          </nav>
        )}
      </header>
      <main ref={mainRef}>
        {screen === 'home' && (
          <>
            <div className="journey">
              <div className="stage">
                <Suspense fallback={null}>
                  <Orbit
                    step={data.subjects.findIndex((s) => s.id === subjectId)}
                    confirmed={false}
                    home
                  />
                </Suspense>
              </div>
              <section className="opening">
                {subject ? (
                  <div className="intro" key={subjectId}>
                    <label className="picker">
                      <BookOpen />
                      {subject.code || 'Cadeira'} <ChevronDown />
                      <select
                        aria-label="Escolher cadeira"
                        value={subjectId || ''}
                        onChange={(e) => {
                          setSubjectId(e.target.value)
                          setTopicId('')
                          setMode('all')
                        }}
                      >
                        {data.subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <h1>{subject.name}</h1>
                    <p>
                      {subjectTopics.length} temas <span>·</span>{' '}
                      {subjectQuestions.length} perguntas
                    </p>
                    <div className="actions">
                      <button
                        className="primary-btn"
                        onClick={() => startExam('all')}
                      >
                        Iniciar exame <ArrowUpRight />
                      </button>
                      <button
                        onClick={() =>
                          document
                            .getElementById('modes')
                            ?.scrollIntoView({
                              behavior: reduced ? 'instant' : 'smooth',
                            })
                        }
                      >
                        Modos de estudo <ArrowDown />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    className="primary-btn"
                    disabled={!loaded}
                    onClick={() => go('library')}
                  >
                    {loaded
                      ? 'Criar cadeira'
                      : error
                        ? 'Sem ligação'
                        : 'A carregar…'}
                  </button>
                )}
                {subject && (
                  <footer>
                    <span>
                      <ChartNoAxesColumn />{' '}
                      {total
                        ? Math.round((good / total) * 100) + '% de acerto'
                        : 'Sem respostas'}
                    </span>
                    <span>
                      {stats.length} de {subjectQuestions.length} exploradas
                    </span>
                    <span>10 perguntas por exame · Aprovação com 9</span>
                  </footer>
                )}
              </section>
              {subject && (
                <section id="modes">
                  <div className="setup">
                    <h2>Modos de estudo</h2>
                    {modes.map(([id, label, Icon]) => (
                      <button
                        key={id}
                        className="mode"
                        aria-pressed={mode === id}
                        onClick={() => setMode(id)}
                      >
                        <Icon />
                        {label}
                        <small>
                          {id === 'topic'
                            ? subjectTopics.length + ' temas'
                            : counts[id]}
                        </small>
                        {mode === id ? <CheckCircle2 /> : <Circle />}
                      </button>
                    ))}
                    {mode === 'topic' && (
                      <select
                        aria-label="Selecionar tema"
                        value={topicId}
                        onChange={(e) => setTopicId(e.target.value)}
                      >
                        <option value="">Escolher tema</option>
                        {subjectTopics.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} (
                            {
                              subjectQuestions.filter(
                                (q) => q.topic_id === t.id,
                              ).length
                            }
                            )
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      className="primary-btn"
                      disabled={counts[mode] < 10}
                      onClick={() => startExam(mode)}
                    >
                      Iniciar exame <ArrowRight />
                    </button>
                    {counts[mode] < 10 && (mode !== 'topic' || topicId) && (
                      <p>
                        Faltam {10 - counts[mode]} perguntas para este modo.
                      </p>
                    )}
                  </div>
                </section>
              )}
            </div>
          </>
        )}
        {screen === 'quiz' && (
          <section className="exam">
            <aside>
              <Suspense fallback={null}>
                <Orbit
                  step={index}
                  choice={selectedAnswer}
                  confirmed={locked}
                  home={false}
                />
              </Suspense>
              <strong>
                {String(index + 1).padStart(2, '0')} <small>/ 10</small>
              </strong>
              <div className="meter">
                {exam.map((q, i) => (
                  <i
                    key={q.id}
                    className={
                      i < confirmed
                        ? answers[q.id] === q.correct_index
                          ? 'right'
                          : 'wrong'
                        : i === index
                          ? 'now'
                          : ''
                    }
                  />
                ))}
              </div>
            </aside>
            <article key={index}>
              <p>
                {data.topics.find((t) => t.id === current.topic_id)?.name ||
                  subject?.name}
              </p>
              <h1>{current.prompt}</h1>
              {current.options.map((o, i) => (
                <button
                  key={i}
                  disabled={locked}
                  aria-pressed={selectedAnswer === i}
                  className={
                    'option ' +
                    (locked
                      ? current.correct_index === i
                        ? 'right'
                        : selectedAnswer === i
                          ? 'wrong'
                          : 'dim'
                      : '')
                  }
                  onClick={() => answer(i)}
                >
                  <b>{'ABC'[i]}</b>
                  {o}
                  {locked && current.correct_index === i ? (
                    <Check />
                  ) : locked && selectedAnswer === i ? (
                    <X />
                  ) : selectedAnswer === i ? (
                    <CheckCircle2 />
                  ) : (
                    <Circle />
                  )}
                </button>
              ))}
              {locked && (
                <div role="status" ref={feedbackRef} className="feedback">
                  <strong className={hit ? 'correct' : 'incorrect'}>
                    {hit ? <Check /> : <X />}
                    {hit ? 'Resposta certa' : 'Resposta incorreta'}
                  </strong>
                  {!hit && <p>A resposta certa é <b>{'ABC'[current.correct_index]}. {current.options[current.correct_index]}</b></p>}
                  <h3>Explicação</h3>
                  <p>{current.explanation}</p>
                </div>
              )}
              <div className="bottom">
                <button
                  disabled={!index}
                  onClick={() => {
                    setIndex(index - 1)
                    window.scrollTo(0, 0)
                  }}
                >
                  <ArrowLeft /> Anterior
                </button>
                <button
                  className="primary-btn"
                  disabled={selectedAnswer === undefined}
                  onClick={action}
                >
                  {locked
                    ? index === 9
                      ? 'Ver resultado'
                      : 'Seguinte'
                    : 'Confirmar'}{' '}
                  {locked ? <ArrowRight /> : <Check />}
                </button>
              </div>
            </article>
          </section>
        )}
        {screen === 'result' && (
          <section className="summary">
            <p>{subject?.name}</p>
            <h1>{correctCount}/10</h1>
            <h2>{correctCount >= 9 ? 'Aprovado' : 'Não aprovado'}</h2>
            <div className="actions">
              <button className="primary-btn" onClick={() => startExam(mode)}>
                Novo exame <RotateCcw />
              </button>
              <button onClick={() => go('home')}>Voltar à cadeira</button>
            </div>
            {exam.map((q, i) => (
              <details key={q.id}>
                <summary>
                  {answers[q.id] === q.correct_index ? (
                    <Check color="green" />
                  ) : (
                    <X color="firebrick" />
                  )}
                  {i + 1}. {q.prompt}
                  <ChevronDown />
                </summary>
                <p>
                  Escolheste <b>{q.options[answers[q.id]]}</b>
                </p>
                <p>
                  Resposta certa <b>{q.options[q.correct_index]}</b>
                </p>
                <h3>Explicação</h3>
                <p>{q.explanation}</p>
              </details>
            ))}
          </section>
        )}

        {screen === 'library' && <Library data={data} busy={busy} run={run} />}
        {error && (
          <div className="toast" role="status">
            <span>{error}</span>
            <button aria-label="Fechar aviso" onClick={() => setError('')}>
              <X size={16} />
            </button>
          </div>
        )}
      </main>
    </div>
  )
}

function Library({
  data,
  busy,
  run,
}: {
  data: { subjects: Subject[]; topics: Topic[]; questions: Question[] }
  busy: boolean
  run: (action: () => Promise<unknown>, message?: string) => Promise<void>
}) {
  const [subjectName, setSubjectName] = useState('')
  const [subjectCode, setSubjectCode] = useState('')
  const [color, setColor] = useState(colors[0])
  const [selected, setSelected] = useState('')
  const [topicName, setTopicName] = useState('')
  const [questionTopic, setQuestionTopic] = useState('')
  const [prompt, setPrompt] = useState('')
  const [options, setOptions] = useState(['', '', ''])
  const [correct, setCorrect] = useState(0)
  const [explanation, setExplanation] = useState('')
  const [tab, setTab] = useState<'subjects' | 'questions'>('subjects')
  const fileRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!selected && data.subjects.length) setSelected(data.subjects[0].id)
  }, [selected, data.subjects])
  useEffect(() => {
    setQuestionTopic('')
  }, [selected])
  const topics = data.topics.filter((t) => t.subject_id === selected)
  const questions = data.questions.filter((q) => q.subject_id === selected)
  const addSubject = () =>
    run(async () => {
      if (!supabase) throw Error('Sem ligação ao Supabase')
      const { error } = await supabase
        .from('subjects')
        .insert({ name: subjectName.trim(), code: subjectCode.trim(), color })
      if (error) throw error
      setSubjectName('')
      setSubjectCode('')
    }, 'Cadeira criada.')
  const addTopic = () =>
    run(async () => {
      if (!supabase) throw Error('Sem ligação ao Supabase')
      const { error } = await supabase
        .from('topics')
        .insert({ subject_id: selected, name: topicName.trim() })
      if (error) throw error
      setTopicName('')
    }, 'Tema criado.')
  const addQuestion = () =>
    run(async () => {
      if (!supabase) throw Error('Sem ligação ao Supabase')
      const { error } = await supabase
        .from('questions')
        .insert({
          subject_id: selected,
          topic_id: questionTopic || null,
          prompt: prompt.trim(),
          options: options.map((o) => o.trim()),
          correct_index: correct,
          explanation: explanation.trim(),
        })
      if (error) throw error
      setPrompt('')
      setOptions(['', '', ''])
      setExplanation('')
    }, 'Pergunta guardada.')
  const importJson = async (file: File) =>
    run(async () => {
      if (!supabase) throw Error('Sem ligação ao Supabase')
      const parsed: unknown = JSON.parse(await file.text())
      if (!Array.isArray(parsed))
        throw Error('O ficheiro deve conter uma lista de perguntas.')
      const rows = parsed.map((item, i) => {
        if (!item || typeof item !== 'object')
          throw Error(`Pergunta ${i + 1} inválida.`)
        const q = item as Record<string, unknown>
        if (
          typeof q.prompt !== 'string' ||
          q.prompt.trim().length < 5 ||
          !Array.isArray(q.options) ||
          q.options.length !== 3 ||
          q.options.some((o) => typeof o !== 'string' || !o.trim()) ||
          !Number.isInteger(q.correct_index) ||
          Number(q.correct_index) < 0 ||
          Number(q.correct_index) > 2
        )
          throw Error(
            `Pergunta ${i + 1} inválida. Verifica prompt, options e correct_index.`,
          )
        if (typeof q.explanation !== 'string' || !q.explanation.trim())
          throw Error(`Falta a explicação da pergunta ${i + 1} no campo explanation.`)
        const topic =
          typeof q.topic === 'string'
            ? topics.find(
                (t) => t.name.toLowerCase() === String(q.topic).toLowerCase(),
              )
            : undefined
        return {
          subject_id: selected,
          topic_id: topic?.id || null,
          prompt: q.prompt.trim(),
          options: q.options.map((o: string) => o.trim()),
          correct_index: q.correct_index,
          explanation: q.explanation.trim(),
        }
      })
      const { error } = await supabase.from('questions').insert(rows)
      if (error) throw error
    }, 'Perguntas importadas.')
  const removeQuestion = (id: string) =>
    run(async () => {
      if (!supabase) return
      const { error } = await supabase.from('questions').delete().eq('id', id)
      if (error) throw error
    }, 'Pergunta apagada.')
  return (
    <>
      <h1>Biblioteca</h1>
      <section className="library-body" data-reveal>
        <div className="tabs">
          <button
            className={tab === 'subjects' ? 'active' : ''}
            onClick={() => setTab('subjects')}
          >
            Cadeiras e temas
          </button>
          <button
            className={tab === 'questions' ? 'active' : ''}
            onClick={() => setTab('questions')}
          >
            Perguntas
          </button>
        </div>
        {tab === 'subjects' ? (
          <div className="library-columns">
            <div className="panel">
              <div className="panel-heading">
                <span className="panel-icon">
                  <BookOpen size={20} />
                </span>
                <div>
                  <h2>Nova cadeira</h2>
                </div>
              </div>
              <div className="form-fields">
                <label>
                  Nome da cadeira
                  <input
                    value={subjectName}
                    onChange={(e) => setSubjectName(e.target.value)}
                    placeholder="Ex.: Anatomia Humana"
                    maxLength={100}
                  />
                </label>
                <label>
                  Código (opcional)
                  <input
                    value={subjectCode}
                    onChange={(e) => setSubjectCode(e.target.value)}
                    placeholder="Ex.: ANAT101"
                    maxLength={30}
                  />
                </label>
                <div className="form-label">Cor da cadeira</div>
                <div className="color-options">
                  {colors.map((c) => (
                    <button
                      key={c}
                      className={color === c ? 'active' : ''}
                      style={{ background: c }}
                      onClick={() => setColor(c)}
                      aria-label={`Escolher cor ${c}`}
                    />
                  ))}
                </div>
                <button
                  className="primary-btn"
                  disabled={busy || subjectName.trim().length < 2}
                  onClick={addSubject}
                >
                  Criar cadeira <Plus size={17} />
                </button>
              </div>
            </div>
            <div className="panel">
              <div className="panel-heading">
                <span className="panel-icon">
                  <Target size={20} />
                </span>
                <div>
                  <h2>Temas</h2>
                </div>
              </div>
              <div className="form-fields">
                <label>
                  Cadeira
                  <select
                    value={selected}
                    onChange={(e) => setSelected(e.target.value)}
                  >
                    {data.subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Nome do tema
                  <input
                    value={topicName}
                    onChange={(e) => setTopicName(e.target.value)}
                    placeholder="Ex.: Sistema nervoso"
                    maxLength={120}
                  />
                </label>
                <button
                  className="secondary-btn"
                  disabled={busy || !selected || topicName.trim().length < 2}
                  onClick={addTopic}
                >
                  Adicionar tema <Plus size={17} />
                </button>
                <div className="mini-list">
                  {topics.map((t) => (
                    <div key={t.id}>
                      <span>{t.name}</span>
                      <small>
                        {
                          data.questions.filter((q) => q.topic_id === t.id)
                            .length
                        }{' '}
                        perguntas
                      </small>
                    </div>
                  ))}
                  {!topics.length && <p>Ainda não há temas nesta cadeira.</p>}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="library-columns">
            <div className="panel question-form">
              <div className="panel-heading">
                <span className="panel-icon">
                  <CircleHelp size={20} />
                </span>
                <div>
                  <h2>Nova pergunta</h2>
                </div>
              </div>
              <div className="form-fields">
                <label>
                  Cadeira
                  <select
                    value={selected}
                    onChange={(e) => {
                      setSelected(e.target.value)
                      setQuestionTopic('')
                    }}
                  >
                    {data.subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Tema (opcional)
                  <select
                    value={questionTopic}
                    onChange={(e) => setQuestionTopic(e.target.value)}
                  >
                    <option value="">Sem tema</option>
                    {topics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Enunciado
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Escreve aqui a pergunta..."
                    rows={3}
                  />
                </label>
                <div className="form-label">
                  Opções de resposta <small>Seleciona a correta</small>
                </div>
                {options.map((o, i) => (
                  <div className="option-field" key={i}>
                    <button
                      className={correct === i ? 'active' : ''}
                      onClick={() => setCorrect(i)}
                      aria-label={`Opção ${String.fromCharCode(65 + i)} correta`}
                    >
                      {correct === i ? (
                        <Check size={14} />
                      ) : (
                        String.fromCharCode(65 + i)
                      )}
                    </button>
                    <input
                      value={o}
                      onChange={(e) =>
                        setOptions(
                          options.map((v, j) => (j === i ? e.target.value : v)),
                        )
                      }
                      placeholder={`Opção ${String.fromCharCode(65 + i)}`}
                    />
                  </div>
                ))}
                <label>
                  Explicação
                  <textarea
                    required
                    value={explanation}
                    onChange={(e) => setExplanation(e.target.value)}
                    placeholder="Porque é esta a resposta certa?"
                    rows={2}
                  />
                </label>
                <button
                  className="primary-btn"
                  disabled={
                    busy ||
                    !selected ||
                    !explanation.trim() ||
                    prompt.trim().length < 5 ||
                    options.some((o) => !o.trim())
                  }
                  onClick={addQuestion}
                >
                  Guardar pergunta <Plus size={17} />
                </button>
              </div>
            </div>
            <div className="right-stack">
              <div className="panel import-panel">
                <span className="panel-icon">
                  <Upload size={20} />
                </span>
                <h2>Importar perguntas</h2>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    if (file) await importJson(file)
                    e.target.value = ''
                  }}
                />
                <button
                  className="secondary-btn"
                  disabled={!selected || busy}
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload size={17} /> Escolher ficheiro
                </button>
                <details className="format-help">
                  <summary>
                    Ver formato do JSON <ChevronDown size={15} />
                  </summary>
                  <pre>{`[{\n  "prompt": "Qual é...?",\n  "options": ["A", "B", "C"],\n  "correct_index": 0,\n  "topic": "Nome do tema",\n  "explanation": "Porque..."\n}]`}</pre>
                </details>
              </div>
              <div className="panel">
                <h2>
                  Perguntas desta cadeira{' '}
                  <span className="count-badge">{questions.length}</span>
                </h2>
                <div className="question-list">
                  {questions.map((q) => (
                    <div key={q.id}>
                      <div>
                        <small>
                          {topics.find((t) => t.id === q.topic_id)?.name ||
                            'Sem tema'}
                        </small>
                        <strong>{q.prompt}</strong>
                      </div>
                      <button
                        aria-label="Apagar pergunta"
                        onClick={() =>
                          window.confirm('Apagar esta pergunta?') &&
                          removeQuestion(q.id)
                        }
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  ))}
                  {!questions.length && (
                    <p>
                      Ainda não há perguntas. Adiciona a primeira ou importa um
                      ficheiro.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </>
  )
}
