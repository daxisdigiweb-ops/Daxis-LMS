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

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-xl font-bold">{test.title}</h1>
        <div className="font-mono">Time left: {Math.floor(timeLeft/60)}:{String(timeLeft%60).padStart(2,'0')}</div>
      </div>
      <div className="grid grid-cols-4 gap-4">
        <div className="col-span-3 border rounded p-4">
          {q ? (
            <>
              <div className="text-sm text-[var(--muted)] mb-2">Q {currentIdx+1}/{questions.length} • {q.kind}</div>
              <div className="mb-4">{q.body}</div>
              {(q.kind==='mcq_single'||q.kind==='mcq_multi') && q.options?.length>0 && (
                <div className="space-y-2">
                  {q.options.map((opt:any, i:number)=>(
                    <label key={i} className="flex items-center gap-2 border p-2 rounded cursor-pointer">
                      <input type={q.kind==='mcq_multi'?'checkbox':'radio'} name="q" checked={Array.isArray(answers[q.id])? answers[q.id].includes(i): answers[q.id]===i} onChange={()=>{ const cur = answers[q.id]; let next; if(q.kind==='mcq_multi'){ next = Array.isArray(cur)? [...cur] : [] ; if(next.includes(i)) next=next.filter(x=>x!==i); else next.push(i); } else { next=i } saveAnswer(q.id, next) }} />
                      <span>{opt.text || opt}</span>
                    </label>
                  ))}
                </div>
              )}
              <div className="mt-4 flex gap-2">
                <button onClick={()=> setCurrentIdx(i=>Math.max(0,i-1))} className="px-3 py-1 border rounded">Prev</button>
                <button onClick={()=> setCurrentIdx(i=>Math.min(questions.length-1,i+1))} className="px-3 py-1 border rounded">Next</button>
                <button onClick={()=> toggleMark(q.id)} className={`px-3 py-1 border rounded ${marked.has(q.id)?'bg-yellow-200':''}`}>Mark</button>
              </div>
            </>
          ) : <div>No questions linked.</div>}
        </div>
        <div className="border rounded p-3">
          <div className="font-semibold mb-2">Palette</div>
          <div className="grid grid-cols-5 gap-2">
            {questions.map((qq,i)=>(
              <button key={qq.id} onClick={()=>setCurrentIdx(i)} className={`h-8 rounded border ${i===currentIdx?'bg-[var(--brand)] text-white':''} ${marked.has(qq.id)?'ring-2 ring-yellow-500':''}`}>{i+1}</button>
            ))}
          </div>
          <button onClick={handleSubmit} className="mt-4 w-full px-3 py-2 rounded bg-[var(--danger)] text-white">Submit</button>
        </div>
      </div>
    </div>
  )
}
