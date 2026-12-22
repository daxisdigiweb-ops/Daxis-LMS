'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { LearnShell } from '@/components/learn/LearnShell'
import { TestPlayer, type Paper } from '@/components/tests/TestPlayer'
import { btnPlain, btnPrimary, dateTime, num } from '@/lib/tests/shared'
import type { MyTest } from '../page'

/** Instructions first. The clock only starts when the student presses Start. */
export default function TakeTestPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { user } = useAuth()
  const { currentTenantId } = useTenant()
  const [test, setTest] = useState<MyTest | null>(null)
  const [paper, setPaper] = useState<Paper | null>(null)
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)

  useEffect(() => {
    if (!user || !currentTenantId) return
    supabase.rpc('my_tests', { p_tenant: currentTenantId }).then(({ data, error: e }) => {
      const found = (data as MyTest[] | null)?.find((t) => t.id === id)
      if (e) setError("Couldn't load this test. Check your connection and reload the page.")
      else if (!found) setError('This test is not available to you.')
      else setTest(found)
    })
  }, [user, currentTenantId, id])

  const start = useCallback(async () => {
    setStarting(true)
    setError('')
    const { data, error: e } = await supabase.rpc('start_test', { p_test: id })
    setStarting(false)
    if (e) setError(e.message)
    else setPaper(data as Paper)
  }, [id])

  if (paper) return <TestPlayer paper={paper} onDone={() => router.replace(`/learn/test/result/${paper.attempt_id}`)} />

  const resuming = test?.attempts.some((a) => a.status === 'in_progress')
  return (
    <LearnShell active="tests">
      <div className="max-w-2xl">
        {test && (
          <div className="card p-6">
            <h1 className="text-2xl font-bold break-words">{test.title}</h1>
            <p className="text-sm text-[var(--muted-foreground)] mt-1">
              {test.questions} questions · {test.minutes} minutes · {num(test.max_score)} marks{test.closes_at && ` · closes ${dateTime(test.closes_at)}`}
            </p>
            {test.instructions && <p className="mt-4 text-sm whitespace-pre-wrap break-words">{test.instructions}</p>}
            <ul className="mt-4 text-sm list-disc pl-5 space-y-1">
              <li>The timer starts when you press Start and keeps running even if you close the page.</li>
              <li>Your answers save by themselves. If you get disconnected, open the test again to continue.</li>
              <li>When time runs out, the test is submitted for you.</li>
              {test.max_attempts > 1 && <li>You can take this test {test.max_attempts} times. Only the first attempt counts for your rank.</li>}
            </ul>
            <div className="flex gap-2 mt-6">
              <button className={btnPrimary} onClick={start} disabled={starting}>{starting ? 'Opening…' : resuming ? 'Continue test' : 'Start test'}</button>
              <Link href="/learn/test" className={btnPlain}>Not now</Link>
            </div>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-[var(--danger)] mt-4">{error} <Link className="underline" href="/learn/test">Back to tests</Link></p>}
        {!test && !error && <p className="text-sm text-[var(--muted-foreground)]">Loading…</p>}
      </div>
    </LearnShell>
  )
}
