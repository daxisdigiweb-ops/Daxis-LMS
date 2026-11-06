'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useTenant } from '@/lib/tenant/TenantContext'

export default function LearnersPage(){
  const { currentTenantId } = useTenant()
  const [profiles, setProfiles] = useState<any[]>([])
  const [courses, setCourses] = useState<any[]>([])
  const [selectedUser, setSelectedUser] = useState<string>('')
  const [selectedCourse, setSelectedCourse] = useState<string>('')

  useEffect(() => {
    if (!currentTenantId) return
    supabase.from('profiles').select('*').then(({ data }) => setProfiles(data ?? []))
    supabase.from('courses').select('*').eq('tenant_id', currentTenantId).then(({ data }) => setCourses(data ?? []))
  }, [currentTenantId])

  const enroll = async () => {
    if (!selectedUser || !selectedCourse) return
    await supabase.from('enrollments').insert({ user_id: selectedUser, course_id: selectedCourse })
    alert('Enrolled')
    setSelectedUser('')
    setSelectedCourse('')
  }

  return (
    <ConsoleShell>
      <h1 className="text-2xl font-bold mb-6">Learners</h1>
      <div className="border p-4 rounded mb-6">
        <h2 className="font-semibold mb-2">Enroll learner</h2>
        <select value={selectedUser} onChange={e=>setSelectedUser(e.target.value)} className="border p-2 rounded mr-2">
          <option value="">Select user</option>
          {profiles.map(p => <option key={p.id} value={p.id}>{p.email}</option>)}
        </select>
        <select value={selectedCourse} onChange={e=>setSelectedCourse(e.target.value)} className="border p-2 rounded mr-2">
          <option value="">Select course</option>
          {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <button onClick={enroll} className="px-3 py-2 rounded text-white" style={{backgroundColor:'var(--brand)'}}>Enroll</button>
      </div>
      <p className="text-sm text-[var(--muted)]">Progress tracking per lesson coming next.</p>
    </ConsoleShell>
  )
}
