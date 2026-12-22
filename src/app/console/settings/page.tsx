'use client'
import { ConsoleShell } from '@/components/ConsoleShell'

import { useTenant } from '@/lib/tenant/TenantContext'
import { supabase } from '@/lib/supabase/client'
import { useEffect, useState } from 'react'
import { InvitesPanel } from '@/components/shared/invites-panel'
import { EmailSettingsCard } from '@/components/console/EmailSettingsCard'

export default function SettingsPage() {
  const { currentTenant, currentTenantId } = useTenant()
  const [name, setName] = useState('')

  useEffect(() => { if (currentTenant) setName(currentTenant.name || '') }, [currentTenant])

  const save = async () => {
    if (!currentTenantId) return
    await supabase.from('tenants').update({ name }).eq('id', currentTenantId)
    alert('Saved')
  }

  return (
    <ConsoleShell>
      <h1 className="text-2xl font-bold mb-6">Settings &amp; Onboarding Checklist</h1>
      <div className="border p-4 rounded max-w-xl">
        <label className="block mb-2">Institute Name</label>
        <input value={name} onChange={e=>setName(e.target.value)} className="border p-2 rounded w-full mb-4"/>
        <button onClick={save} className="px-4 py-2 rounded text-white" style={{backgroundColor:'var(--brand)'}}>Save</button>
        <p className="mt-4 text-[var(--muted)]">Brand, domain, billing, users, feature flags.</p>
      </div>

      {currentTenantId && (
        <div className="mt-8">
          <EmailSettingsCard key={currentTenantId} tenantId={currentTenantId} />
        </div>
      )}

      <div className="mt-8">
        <h2 className="text-lg font-semibold mb-1">Team &amp; invites</h2>
        <p className="text-sm text-[var(--muted-foreground)] mb-4">Invite teachers and students by email. They open the invite link and join automatically — no email is sent, so share the link directly.</p>
        {currentTenantId && (
          <InvitesPanel
            tenantId={currentTenantId}
            roles={['teacher', 'instructor', 'student', 'parent']}
            title="Team invites"
          />
        )}
      </div>
    </ConsoleShell>
  )
}
