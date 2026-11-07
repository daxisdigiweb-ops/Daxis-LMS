'use client'
import { useEffect, useState } from 'react'
import { ConsoleShell } from '@/components/ConsoleShell'
import { useTenant } from '@/lib/tenant/TenantContext'
import { supabase } from '@/lib/supabase/client'

type Question = {
  id: string
  body: string
  kind: string
  marks: number
  difficulty: string
  subject?: string
  topic?: string
  created_at: string
}
type Test = {
  id: string
  title: string
  total_minutes: number
  status: string
  created_at: string
}

export default function QuestionBankPage() {
  const { currentTenantId } = useTenant()
  const [tab, setTab] = useState<'questions'|'tests'>('questions')
  const [questions, setQuestions] = useState<Question[]>([])
  const [tests, setTests] = useState<Test[]>([])
  const [courses, setCourses] = useState<any[]>([])
  const [showForm, setShowForm] = useState(false)
  const [showTestForm, setShowTestForm] = useState(false)
  const [body, setBody] = useState('')
  const [kind, setKind] = useState('mcq_single')
  const [marks, setMarks] = useState(1)
  const [difficulty, setDifficulty] = useState('medium')
  const [subject, setSubject] = useState('')
  const [topic, setTopic] = useState('')
  const [testTitle, setTestTitle] = useState('')
  const [testMinutes, setTestMinutes] = useState(60)
  const [testCourseId, setTestCourseId] = useState('')

  const loadQuestions = async () => {
    if (!currentTenantId) return
    const { data } = await supabase.from('questions').select('id,body,kind,marks,difficulty,subject,topic,created_at').eq('tenant_id', currentTenantId).order('created_at',{ascending:false})
    setQuestions(data as any)
  }
  const loadTests = async () => {
    if (!currentTenantId) return
    const { data } = await supabase.from('tests').select('id,title,total_minutes,status,created_at').eq('tenant_id', currentTenantId).order('created_at',{ascending:false})
    setTests(data as any)
    const { data: c } = await supabase.from('courses').select('id,title').eq('tenant_id', currentTenantId)
    setCourses(c as any)
  }

  useEffect(()=>{ loadQuestions(); loadTests() }, [currentTenantId])

  const createQuestion = async () => {
    if (!currentTenantId || !body.trim()) return
    const { error } = await supabase.from('questions').insert({
      tenant_id: currentTenantId,
      body: body.trim(),
      kind,
      marks,
      difficulty,
      subject: subject || null,
      topic: topic || null,
      options: [],
      correct: [],
    })
    if (!error) {
      setBody(''); setSubject(''); setTopic('')
      setShowForm(false)
      loadQuestions()
    }
  }
  const createTest = async () => {
    if (!currentTenantId || !testTitle.trim()) return
    const { error } = await supabase.from('tests').insert({
      tenant_id: currentTenantId,
      course_id: testCourseId || null,
      title: testTitle.trim(),
      total_minutes: testMinutes,
      status: 'draft',
    })
    if (!error) {
      setTestTitle(''); setTestMinutes(60); setTestCourseId('')
      setShowTestForm(false)
      loadTests()
    }
  }

  return (
    <ConsoleShell>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Question Bank & Test Builder</h1>
        <div className="flex gap-2">
          <button onClick={()=>setTab('questions')} className={`px-4 py-2 rounded border ${tab==='questions'?'bg-[var(--surface)]':''}`}>Questions</button>
          <button onClick={()=>setTab('tests')} className={`px-4 py-2 rounded border ${tab==='tests'?'bg-[var(--surface)]':''}`}>Tests</button>
        </div>
      </div>

      {tab==='questions' ? (
        <>
          <button onClick={()=>setShowForm(v=>!v)} className="px-4 py-2 rounded border mb-4">{showForm?'Cancel':'New Question'}</button>
          {showForm && (
            <div className="border rounded p-4 mb-6 bg-[var(--surface)]">
              <div className="grid gap-3">
                <input placeholder="Question body" value={body} onChange={e=>setBody(e.target.value)} className="border p-2 rounded"/>
                <div className="grid grid-cols-4 gap-3">
                  <select value={kind} onChange={e=>setKind(e.target.value)} className="border p-2 rounded">
                    {['mcq_single','mcq_multi','numeric','true_false','fill_blank','match','subjective'].map(k=> <option key={k} value={k}>{k}</option>)}
                  </select>
                  <input type="number" value={marks} onChange={e=>setMarks(Number(e.target.value))} className="border p-2 rounded" placeholder="Marks"/>
                  <select value={difficulty} onChange={e=>setDifficulty(e.target.value)} className="border p-2 rounded">
                    {['easy','medium','hard'].map(d=> <option key={d} value={d}>{d}</option>)}
                  </select>
                  <input placeholder="Subject" value={subject} onChange={e=>setSubject(e.target.value)} className="border p-2 rounded"/>
                </div>
                <input placeholder="Topic" value={topic} onChange={e=>setTopic(e.target.value)} className="border p-2 rounded"/>
                <button onClick={createQuestion} className="px-4 py-2 rounded bg-[var(--brand)] text-white w-fit">Create</button>
              </div>
            </div>
          )}
          <div className="space-y-3">
            {questions.map(q=>(
              <div key={q.id} className="border rounded p-4 bg-[var(--surface)]">
                <div className="text-sm text-[var(--muted)]">{q.kind} • {q.marks} marks • {q.difficulty} • {q.subject||'-'}/{q.topic||'-'}</div>
                <div className="mt-1">{q.body}</div>
              </div>
            ))}
            {questions.length===0 && <div className="text-[var(--muted)]">No questions yet.</div>}
          </div>
        </>
      ) : (
        <>
          <button onClick={()=>setShowTestForm(v=>!v)} className="px-4 py-2 rounded border mb-4">{showTestForm?'Cancel':'New Test'}</button>
          {showTestForm && (
            <div className="border rounded p-4 mb-6 bg-[var(--surface)]">
              <div className="grid gap-3">
                <input placeholder="Test title" value={testTitle} onChange={e=>setTestTitle(e.target.value)} className="border p-2 rounded"/>
                <div className="grid grid-cols-2 gap-3">
                  <input type="number" placeholder="Minutes" value={testMinutes} onChange={e=>setTestMinutes(Number(e.target.value))} className="border p-2 rounded"/>
                  <select value={testCourseId} onChange={e=>setTestCourseId(e.target.value)} className="border p-2 rounded">
                    <option value="">No course</option>
                    {courses.map(c=> <option key={c.id} value={c.id}>{c.title}</option>)}
                  </select>
                </div>
                <button onClick={createTest} className="px-4 py-2 rounded bg-[var(--brand)] text-white w-fit">Create Test</button>
              </div>
            </div>
          )}
          <div className="space-y-3">
            {tests.map(t=>(
              <div key={t.id} className="border rounded p-4 bg-[var(--surface)] flex justify-between items-center">
                <div>
                  <div className="font-medium">{t.title}</div>
                  <div className="text-sm text-[var(--muted)]">{t.total_minutes} min • {t.status}</div>
                </div>
                <a href={`/console/tests/${t.id}/edit`} className="px-3 py-1 border rounded text-sm">Configure</a>
              </div>
            ))}
            {tests.length===0 && <div className="text-[var(--muted)]">No tests yet.</div>}
          </div>
        </>
      )}
    </ConsoleShell>
  )
}
