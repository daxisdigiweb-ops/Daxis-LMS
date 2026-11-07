'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { ConsoleShell } from '@/components/ConsoleShell'
import { useTenant } from '@/lib/tenant/TenantContext'
import { supabase } from '@/lib/supabase/client'

export default function EditTestPage() {
  const params = useParams()
  const id = params.id as string
  const { currentTenantId } = useTenant()
  const [test, setTest] = useState<any>(null)
  const [questions, setQuestions] = useState<any[]>([])
  const [linked, setLinked] = useState<any[]>([])
  const [search, setSearch] = useState('')

  const load = async () => {
    if (!currentTenantId || !id) return
    const { data: t } = await supabase.from('tests').select('*').eq('id', id).eq('tenant_id', currentTenantId).single()
    setTest(t)
    const { data: q } = await supabase.from('questions').select('id,body,kind').eq('tenant_id', currentTenantId).limit(200)
    setQuestions(q || [])
    const { data: l } = await supabase.from('test_questions').select('id,question_id,questions(body)').eq('test_id', id)
    setLinked(l || [])
  }

  useEffect(()=>{ load() }, [currentTenantId, id])

  const addQuestion = async (questionId: string) => {
    if (!currentTenantId) return
    await supabase.from('test_questions').insert({ tenant_id: currentTenantId, test_id: id, question_id: questionId, position: linked.length })
    load()
  }

  const removeQuestion = async (tqId: string) => {
    await supabase.from('test_questions').delete().eq('id', tqId)
    load()
  }

  const filtered = questions.filter(q => q.body.toLowerCase().includes(search.toLowerCase()))

  return (
    <ConsoleShell>
      <h1 className="text-2xl font-bold mb-4">Edit Test</h1>
      {test && <div className="mb-4 text-[var(--muted)]">{test.title} • {test.total_minutes} min</div>}
      <div className="grid grid-cols-2 gap-6">
        <div>
          <h2 className="font-semibold mb-2">Question Bank</h2>
          <input placeholder="Search" value={search} onChange={e=>setSearch(e.target.value)} className="border p-2 rounded mb-2 w-full"/>
          <div className="space-y-2 max-h-[400px] overflow-auto">
            {filtered.map(q=>(
              <div key={q.id} className="border rounded p-2 flex justify-between items-start">
                <div className="text-sm">{q.body.slice(0,120)}</div>
                <button onClick={()=>addQuestion(q.id)} className="ml-2 text-xs border px-2 py-1 rounded">Add</button>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="font-semibold mb-2">Linked Questions</h2>
          <div className="space-y-2">
            {linked.map(l=>(
              <div key={l.id} className="border rounded p-2 flex justify-between">
                <div className="text-sm">{l.questions?.body?.slice(0,120)}</div>
                <button onClick={()=>removeQuestion(l.id)} className="text-xs border px-2 py-1 rounded">Remove</button>
              </div>
            ))}
            {linked.length===0 && <div className="text-[var(--muted)]">No questions linked.</div>}
          </div>
        </div>
      </div>
    </ConsoleShell>
  )
}
