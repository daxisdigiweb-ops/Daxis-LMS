'use client'
import { useEffect, useState } from 'react'
import { useTenant } from '@/lib/tenant/TenantContext'
import { useAuth } from '@/lib/auth/AuthProvider'
import { supabase } from '@/lib/supabase/client'

export default function DoubtPage() {
  const { currentTenantId } = useTenant()
  const { user } = useAuth()
  const [doubts, setDoubts] = useState<any[]>([])
  const [body, setBody] = useState('')
  const [courseId, setCourseId] = useState('')
  const [courses, setCourses] = useState<any[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [replies, setReplies] = useState<any[]>([])
  const [replyText, setReplyText] = useState('')

  const load = async () => {
    if (!currentTenantId) return
    const { data } = await supabase.from('doubts').select('*, courses(title)').eq('tenant_id', currentTenantId).order('created_at',{ascending:false})
    setDoubts(data || [])
    const { data: c } = await supabase.from('courses').select('id,title').eq('tenant_id', currentTenantId)
    setCourses(c || [])
  }

  const loadReplies = async (doubtId:string) => {
    const { data } = await supabase.from('doubt_replies').select('*').eq('doubt_id', doubtId).order('created_at')
    setReplies(data || [])
  }

  useEffect(()=>{ load() }, [currentTenantId])

  useEffect(()=>{ if(selected) loadReplies(selected) }, [selected])

  const createDoubt = async () => {
    if (!user || !currentTenantId || !body.trim()) return
    await supabase.from('doubts').insert({ tenant_id: currentTenantId, course_id: courseId || null, asked_by: user.id, body: body.trim() })
    setBody(''); setCourseId('')
    load()
  }

  const addReply = async () => {
    if (!selected || !replyText.trim()) return
    await supabase.from('doubt_replies').insert({ tenant_id: currentTenantId, doubt_id: selected, author_id: user?.id, body: replyText.trim() })
    setReplyText('')
    loadReplies(selected)
  }

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Doubt Solver & Insights</h1>
      <div className="grid grid-cols-2 gap-6">
        <div>
          <h2 className="font-semibold mb-2">Ask a doubt</h2>
          <div className="border rounded p-3 space-y-2">
            <select value={courseId} onChange={e=>setCourseId(e.target.value)} className="border p-2 rounded w-full">
              <option value="">No course</option>
              {courses.map(c=> <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
            <textarea placeholder="Describe your doubt..." value={body} onChange={e=>setBody(e.target.value)} className="border p-2 rounded w-full h-24"/>
            <button onClick={createDoubt} className="px-4 py-2 rounded bg-[var(--brand)] text-white">Post</button>
          </div>
          <h3 className="font-semibold mt-6 mb-2">Your doubts</h3>
          <div className="space-y-2 max-h-[400px] overflow-auto">
            {doubts.map(d=>(
              <div key={d.id} onClick={()=>setSelected(d.id)} className={`border rounded p-3 cursor-pointer ${selected===d.id?'bg-[var(--surface)]':''}`}>
                <div className="text-sm text-[var(--muted)]">{d.courses?.title||'General'}</div>
                <div>{d.body.slice(0,120)}</div>
                {d.ai_answer && <div className="text-xs mt-1 text-[var(--muted)]">AI: {d.ai_answer.slice(0,80)}...</div>}
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="font-semibold mb-2">Conversation</h2>
          {selected ? (
            <div className="border rounded p-3 h-[500px] flex flex-col">
              <div className="flex-1 overflow-auto space-y-2">
                {replies.map(r=>(
                  <div key={r.id} className="border rounded p-2 bg-[var(--surface)]">
                    {r.body}
                  </div>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <input placeholder="Reply..." value={replyText} onChange={e=>setReplyText(e.target.value)} className="border p-2 rounded flex-1"/>
                <button onClick={addReply} className="px-3 py-1 border rounded">Send</button>
              </div>
            </div>
          ) : <div className="text-[var(--muted)]">Select a doubt to view replies.</div>}
        </div>
      </div>
    </div>
  )
}
