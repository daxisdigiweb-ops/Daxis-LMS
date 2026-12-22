'use client'

import { useParams } from 'next/navigation'
import { ConsoleShell } from '@/components/ConsoleShell'
import { TestResults } from '@/components/tests/TestResults'

export default function Page() {
  const { id } = useParams<{ id: string }>()
  return <ConsoleShell><TestResults id={id} base="/console/tests" /></ConsoleShell>
}
