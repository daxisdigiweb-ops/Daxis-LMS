'use client'

import { useParams } from 'next/navigation'
import { TeachShell } from '@/components/teach/TeachShell'
import { TestResults } from '@/components/tests/TestResults'

export default function Page() {
  const { id } = useParams<{ id: string }>()
  return <TeachShell active="tests"><TestResults id={id} base="/teach/tests" /></TeachShell>
}
