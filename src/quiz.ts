import type { Question } from './db'

export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function randomizeOptions(question: Question, random: () => number = Math.random): Question {
  const shuffled = shuffle(question.options.map((text, index) => ({ text, correct: index === question.correct_index })), random)
  return { ...question, options: shuffled.map(option => option.text), correct_index: shuffled.findIndex(option => option.correct) }
}
