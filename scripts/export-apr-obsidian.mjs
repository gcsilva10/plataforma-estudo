import { readFileSync, writeFileSync } from 'node:fs'

const destination = process.argv[2]
if (!destination) throw Error('Indica o caminho da nota APR no Obsidian.')
const bank = JSON.parse(readFileSync(new URL('../data/apr-bank.json', import.meta.url), 'utf8'))
const escape = text => text.replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const count = bank.topics.reduce((total, topic) => total + topic.questions.length, 0)
const lines = [
  '---',
  'projeto: Atlas Estudo',
  'cadeira: APR',
  'tags:',
  '  - projetos/atlas-estudo',
  '  - cadeiras/apr',
  '---',
  '',
  '# APR — Perguntas',
  '',
  `**${count} perguntas em ${bank.topics.length} temas, apenas da segunda frequência (semanas 6 a 9).** Cada pergunta tem três opções. Na aplicação, a ordem das opções muda em cada exame; aqui a resposta aparece numa secção recolhida.`,
  '',
  'Fontes: `Documents/Trabalho/Uni/7Semestre/APR/Semana 6` a `Semana 9` e [[Cadeiras/APR/00 - APR - Segunda frequência|notas APR deste cofre]].',
  '',
  'Banco editável: https://github.com/gcsilva10/plataforma-estudo/blob/main/data/apr-bank.json',
  'Aplicação: https://atlas-estudo.vercel.app',
  '',
  '## Temas',
  '',
  ...bank.topics.map(topic => `- [[#${topic.name}|${topic.name}]] — ${topic.questions.length} perguntas`),
  '',
]
let index = 0
for (const topic of bank.topics) {
  lines.push(`## ${topic.name}`, '', `Fonte: ${topic.source}.`, '')
  topic.questions.forEach(([prompt, correct, wrong1, wrong2, explanation], localIndex) => {
    const options = [correct, wrong1, wrong2]
    const correctPosition = index % 3
    ;[options[0], options[correctPosition]] = [options[correctPosition], options[0]]
    lines.push(`### ${localIndex + 1}. ${escape(prompt)}`, '')
    options.forEach((option, optionIndex) => lines.push(`- ${String.fromCharCode(65 + optionIndex)}. ${escape(option)}`))
    lines.push('', '> [!success]- Resposta', `> **${String.fromCharCode(65 + correctPosition)}. ${escape(correct)}** — ${escape(explanation)}`, '')
    index++
  })
}
lines.push('[[00 - Índice|Voltar ao projeto]]', '')
writeFileSync(destination, lines.join('\n'))
console.log(`Nota APR atualizada: ${count} perguntas em ${bank.topics.length} temas.`)
