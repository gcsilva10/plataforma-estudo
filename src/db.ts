import { createClient } from '@supabase/supabase-js'

export type Subject = { id: string; name: string; code: string; color: string; created_at: string }
export type Topic = { id: string; subject_id: string; name: string; created_at: string }
export type Question = { id: string; subject_id: string; topic_id: string | null; prompt: string; options: string[]; correct_index: number; explanation: string; created_at: string }
export type Progress = Record<string, { correct: number; wrong: number }>

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
export const supabase = url && key ? createClient(url, key) : null

export async function fetchData() {
  if (!supabase) throw new Error('Configura a ligação ao Supabase para começar.')
  const [subjects, topics, questions] = await Promise.all([
    supabase.from('subjects').select('*').order('created_at'),
    supabase.from('topics').select('*').order('name'),
    supabase.from('questions').select('*').order('created_at'),
  ])
  const error = subjects.error || topics.error || questions.error
  if (error) throw new Error(error.message)
  return { subjects: subjects.data as Subject[], topics: topics.data as Topic[], questions: questions.data as Question[] }
}

export function readProgress(): Progress {
  try { return JSON.parse(localStorage.getItem('atlas-progress') || '{}') as Progress }
  catch { return {} }
}

export function saveProgress(progress: Progress) { localStorage.setItem('atlas-progress', JSON.stringify(progress)) }
