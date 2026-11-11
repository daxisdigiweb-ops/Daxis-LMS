'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useTenant } from '@/lib/tenant/TenantContext'
import { useRouter } from 'next/navigation'

export default function OnboardingPage(){
  const { currentTenant, currentTenantId } = useTenant()
  const [step, setStep] = useState(1)
  const router = useRouter()

  const complete = async () => {
    if (!currentTenantId) return
    await supabase.from('tenant_meta').upsert({ tenant_id: currentTenantId, onboarding_completed: true })
    router.push('/console')
  }

  return (
    <ConsoleShell>
      <h1 className="text-2xl font-bold mb-6">Welcome to D-Axis LMS</h1>
      <div className="border rounded p-6 max-w-2xl">
        <div className="mb-4 text-sm text-[var(--muted)]">Step {step} of 3</div>
        {step === 1 && (
          <div>
            <h2 className="font-semibold mb-2">Institute Setup</h2>
            <p>Your tenant <strong>{currentTenant?.name}</strong> is ready. Branding is loaded from Supabase.</p>
          </div>
        )}
        {step === 2 && (
          <div>
            <h2 className="font-semibold mb-2">Create your first course</h2>
            <p className="mb-4">Go to Courses & Content to create a course, add sections and lessons.</p>
            <button onClick={async ()=>{
              if (!currentTenantId) return
              const { data: c } = await supabase.from('courses').insert({ tenant_id: currentTenantId, title:'Sample Course - Introduction to LMS', status:'draft' }).select().single()
              if (c) {
                await supabase.from('course_sections').insert({ tenant_id: currentTenantId, course_id: c.id, title:'Welcome Section', position:0 })
              }
              alert('Sample course created')
            }} className="px-3 py-1 rounded border">Seed Sample Course</button>
          </div>
        )}
        {step === 3 && (
          <div>
            <h2 className="font-semibold mb-2">Invite staff & learners</h2>
            <p>Use Learners page to enroll users and invite teachers.</p>
          </div>
        )}
        <div className="flex gap-2 mt-6">
          {step > 1 && <button onClick={()=>setStep(s=>s-1)} className="px-3 py-1 border rounded">Back</button>}
          {step < 3 ? <button onClick={()=>setStep(s=>s+1)} className="px-3 py-1 rounded text-white" style={{backgroundColor:'var(--brand)'}}>Next</button> : <button onClick={complete} className="px-3 py-1 rounded text-white" style={{backgroundColor:'var(--brand)'}}>Finish</button>}
        </div>
      </div>
    </ConsoleShell>
  )
}
