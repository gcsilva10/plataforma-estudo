import test from 'node:test'
import assert from 'node:assert/strict'
import { randomizeOptions } from '../src/quiz.ts'

test('as três opções podem aparecer em qualquer ordem sem perder a resposta certa', () => {
  const original = { id: '1', subject_id: 's', topic_id: null, prompt: 'Teste?', options: ['certa', 'errada A', 'errada B'], correct_index: 0, explanation: '', created_at: '' }
  const permutations = new Set()
  for (let j2 = 0; j2 < 3; j2++) for (let j1 = 0; j1 < 2; j1++) {
    const choices = [j2 / 3 + .001, j1 / 2 + .001]
    const result = randomizeOptions(original, () => choices.shift())
    assert.equal(result.options.length, 3)
    assert.equal(result.options[result.correct_index], 'certa')
    permutations.add(result.options.join('|'))
  }
  assert.equal(permutations.size, 6)
  assert.deepEqual(original.options, ['certa', 'errada A', 'errada B'])
})
