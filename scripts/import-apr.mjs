import { readFileSync } from 'node:fs'

const bank = JSON.parse(readFileSync(new URL('../data/apr-bank.json', import.meta.url), 'utf8'))
const prompts = new Set()
const topicNames = new Set()
let questionCount = 0
for (const topic of bank.topics) {
  if (topicNames.has(topic.name)) throw Error(`Tema repetido: ${topic.name}`)
  topicNames.add(topic.name)
  if (topic.questions.length < 10) throw Error(`O tema ${topic.name} não chega para um exame de 10 perguntas.`)
  for (const [prompt, correct, wrong1, wrong2, explanation] of topic.questions) {
    if (prompts.has(prompt)) throw Error(`Pergunta repetida: ${prompt}`)
    prompts.add(prompt)
    const options = [correct, wrong1, wrong2]
    if (typeof prompt !== 'string' || prompt.trim().length < 5 || options.some(option => typeof option !== 'string' || !option.trim()) || new Set(options.map(option => option.trim().toLocaleLowerCase('pt-PT'))).size !== 3 || typeof explanation !== 'string' || !explanation.trim()) throw Error(`Pergunta inválida: ${prompt}`)
    questionCount++
  }
}
console.log(`Banco APR validado: ${bank.topics.length} temas, ${questionCount} perguntas, 3 opções por pergunta.`)
if (!process.argv.includes('--apply')) process.exit(0)
const { createClient } = await import('@supabase/supabase-js')

const envText = readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
const env = Object.fromEntries(envText.split(/\r?\n/).filter(line => /^VITE_SUPABASE_/.test(line)).map(line => {
  const pos = line.indexOf('=')
  const raw = line.slice(pos + 1).trim()
  return [line.slice(0, pos), raw.replace(/^"(.*)"$/, '$1')]
}))
if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_PUBLISHABLE_KEY) throw Error('Faltam as variáveis públicas do Supabase em .env.local.')
const supabase = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY)
const check = ({ data, error }) => { if (error) throw Error(error.message); return data }

let subject = check(await supabase.from('subjects').select('id,name,code').eq('code', bank.code).maybeSingle())
if (!subject) subject = check(await supabase.from('subjects').insert({ name: bank.subject, code: bank.code, color: '#b2e3cc' }).select('id,name,code').single())

const existingTopics = check(await supabase.from('topics').select('id,name').eq('subject_id', subject.id))
const topicIds = new Map(existingTopics.map(topic => [topic.name, topic.id]))
for (const topic of bank.topics) {
  if (topicIds.has(topic.name)) continue
  const created = check(await supabase.from('topics').insert({ subject_id: subject.id, name: topic.name }).select('id,name').single())
  topicIds.set(created.name, created.id)
}

const rows = bank.topics.flatMap(topic => topic.questions.map(([prompt, correct, wrong1, wrong2, explanation]) => ({
  subject_id: subject.id,
  topic_id: topicIds.get(topic.name),
  prompt,
  options: [correct, wrong1, wrong2],
  correct_index: 0,
  explanation,
})))
for (let start = 0; start < rows.length; start += 100) check(await supabase.from('questions').upsert(rows.slice(start, start + 100), { onConflict: 'subject_id,prompt' }))
const { count, error } = await supabase.from('questions').select('id', { count: 'exact', head: true }).eq('subject_id', subject.id)
if (error) throw Error(error.message)
console.log(`Supabase atualizado: ${subject.name}, ${topicIds.size} temas, ${count} perguntas.`)
