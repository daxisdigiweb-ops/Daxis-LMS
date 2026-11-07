'use client'
import { useEffect, useState, useRef } from 'react'
import { useParams } from 'next/navigation'
import { useTenant } from '@/lib/tenant/TenantContext'
import { useAuth } from '@/lib/auth/AuthProvider'
import { supabase } from '@/lib/supabase/client'

export default function TestPlayerPage() {
  const params = useParams()
  const id = params.id as string
  const { currentTenantId } = useTenant()
  const { user } = useAuth()
  const [test, setTest] = useState<any>(null)
  const [questions, setQuestions] = useState<any[]>([])
  const [attempt, setAttempt] = useState<any>(null)
  const [answers, setAnswers] = useState<Record<string, any>>({})
  const [currentIdx, setCurrentIdx] = useState(0)
  const [timeLeft, setTimeLeft] = useState<number>(0)
  const [marked, setMarked] = useState<Set<string>>(new Set())
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  const load = async () => {
    if (!currentTenantId || !id || !user) return
    const { data: t } = await supabase.from('tests').select('*').eq('id', id).eq('tenant_id', currentTenantId).single()
    setTest(t)
    const { data: tqs } = await supabase.from('test_questions').select('question_id, questions(id,body,kind,options,correct,marks,negative_marks)').eq('test_id', id).order('position')
    const qs = (tqs || []).map((x:any)=>({ id: x.question_id, body: x.questions.body, kind: x.questions.kind, options: x.questions.options, correct: x.questions.correct, marks: x.questions.marks }))
    setQuestions(qs)

    // find existing attempt
    const { data: att } = await supabase.from('attempts').select('*').eq('test_id', id).eq('user_id', user.id).eq('tenant_id', currentTenantId).eq('status','in_progress').maybeSingle()
    let attObj = att
    if (!attObj) {
      const { data: ins } = await supabase.from('attempts').insert({ tenant_id: currentTenantId, test_id: id, user_id: user.id, status:'in_progress' }).select().single()
      attObj = ins
    }
    setAttempt(attObj)
    setTimeLeft((t.total_minutes||60)*60)

    // load answers
    const { data: ans } = await supabase.from('attempt_answers').select('question_id,response,marked_for_review').eq('attempt_id', attObj.id)
    const ansMap: Record<string, any> = {}
    const m = new Set<string>()
    ;(ans||[]).forEach((a:any)=>{ ansMap[a.question_id]=a.response; if(a.marked_for_review) m.add(a.question_id) })
    setAnswers(ansMap)
    setMarked(m)
  }

  useEffect(()=>{ load() }, [currentTenantId, id, user])

  useEffect(()=>{
    if (timeLeft <=0) { handleSubmit(); return }
    timerRef.current = setInterval(()=> setTimeLeft(t=>t-1), 1000)
    return ()=>{ if(timerRef.current) clearInterval(timerRef.current) }
  }, [timeLeft])

  const saveAnswer = async (qId:string, resp:any) => {
    if (!attempt) return
    const next = {...answers, [qId]: resp}
    setAnswers(next)
    await supabase.from('attempt_answers').upsert({
      tenant_id: currentTenantId,
      attempt_id: attempt.id,
      question_id: qId,
      response: resp
    }, { onConflict:'attempt_id,question_id' })
  }

  const toggleMark = async (qId:string) => {
    if (!attempt) return
    const next = new Set(marked)
    if (next.has(qId)) next.delete(qId); else next.add(qId)
    setMarked(next)
    await supabase.from('attempt_answers').upsert({
      tenant_id: currentTenantId,
      attempt_id: attempt.id,
      question_id: qId,
      response: answers[qId] ?? null,
      marked_for_review: next.has(qId)
    }, { onConflict:'attempt_id,question_id' })
  }

  const handleSubmit = async () => {
    if (!attempt) return
    // simple scoring for mcq_single
    let score = 0
    let max = 0
    for (const q of questions) {
      max += q.marks ||0
      const resp = answers[q.id]
      const correct = q.correct
      if (Array.isArray(correct) && Array.isArray(resp)) {
        if (JSON.stringify(correct)===JSON.stringify(resp)) score += q.marks||0
      } else if (correct !== undefined && resp !== undefined && correct===resp) {
        score += q.marks||0
      }
    }
    await supabase.from('attempts').update({ status:'submitted', submitted_at:new Date().toISOString(), score, max_score:max }).eq('id', attempt.id)
    alert('Submitted! Score: '+score+'/'+max)
  }

  if (!test) return <div className="p-8">Loading...</div>
  const q = questions[currentIdx]
  const mins = Math.floor(timeLeft/60)
  const secs = String(timeLeft%60).padStart(2,'0')
  const paletteState = (i:number) => {
    const qq = questions[i]
    if (!qq) return 'not-visited'
    const answered = answers[qq.id] !== undefined
    const isMarked = marked.has(qq.id)
    if (answered && isMarked) return 'answered-marked'
    if (isMarked) return 'marked'
    if (answered) return 'answered'
    if (i < currentIdx) return 'not-answered'
    return 'not-visited'
  }

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <div className="max-w-6xl mx-auto p-4 md:p-6">
        <div className="bg-white rounded-xl border p-4 mb-4 flex items-center justify-between">
          <div>
            <div className="font-semibold">{test.title || 'UPSC Prelims Mock #12'}</div>
            <div className="text-xs text-[var(--muted)]">GS Paper I · attempt window closes 10 Nov, 11:59 PM</div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs bg-black text-white px-2 py-1 rounded">GS Paper I</span>
            <div className="bg-black text-white px-3 py-1.5 rounded-lg text-sm font-mono flex items-center gap-1">⏱ {String(mins).padStart(2,'0')}:{secs}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white rounded-xl border p-5">
            <div className="flex items-baseline justify-between mb-3">
              <div className="text-sm">Question {currentIdx+1} of {questions.length} <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">+2 correct</span> <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-100 text-red-700">-0.66 wrong</span></div>
              <div className="text-xs text-[var(--muted)]">Polity · single correct</div>
            </div>
            <div className="prose max-w-none text-sm mb-4">{q ? q.body : 'No question'}</div>
            {q && q.options && (
              <div className="space-y-3">
                {q.options.map((opt:any,i:number)=>(
                  <label key={i} className={`flex items-center gap-3 border rounded-lg p-3 cursor-pointer ${answers[q.id]===i ? 'border-[var(--brand)]' : ''}`}>
                    <input type="radio" name="q" checked={answers[q.id]===i} onChange={()=>saveAnswer(q.id,i)} className="w-4 h-4"/>
                    <span className="text-sm">{opt.text || opt}</span>
                  </label>
                ))}
              </div>
            )}
            <div className="flex items-center justify-between mt-6">
              <div className="flex gap-2">
                <button onClick={()=>toggleMark(q?.id)} className="px-3 py-1.5 text-xs border rounded-lg text-[var(--brand)]">Bookmark for review & next</button>
                <button onClick={()=>saveAnswer(q?.id, undefined)} className="px-3 py-1.5 text-xs border rounded-lg">Clear response</button>
              </div>
              <button onClick={()=>setCurrentIdx(i=>Math.min(questions.length-1,i+1))} className="px-4 py-1.5 text-xs rounded-lg bg-[var(--brand)] text-white">Save & next</button>
            </div>
          </div>

          <div className="bg-white rounded-xl border p-4 h-fit">
            <div className="text-sm font-semibold mb-1">Question palette</div>
            <div className="text-[11px] text-[var(--muted)] mb-3">GS Paper I · 100 questions</div>
            <div className="grid grid-cols-6 gap-2">
              {questions.map((qq,i)=> {
                const state = paletteState(i)
                const colors = {
                  'not-visited':'bg-gray-100',
                  'not-answered':'bg-red-500 text-white',
                  'answered':'bg-green-500 text-white',
                  'marked':'bg-purple-500 text-white',
                  'answered-marked':'bg-purple-500 text-white ring-2 ring-green-400'
                }
                return <button key={qq.id} onClick={()=>setCurrentIdx(i)} className={`h-8 rounded text-xs ${colors[state] || 'bg-gray-100'}`}>{i+1}</button>
              })}
            </div>
            <button onClick={handleSubmit} className="mt-4 w-full px-3 py-2 rounded bg-[var(--danger)] text-white text-sm">Submit test</button>
          </div>
        </div>
      </div>
    </div>
  )
}
