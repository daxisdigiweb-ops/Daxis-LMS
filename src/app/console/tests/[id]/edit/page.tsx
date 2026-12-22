'use client'

import { useParams } from 'next/navigation'
import { ConsoleShell } from '@/components/ConsoleShell'
import { TestEditor } from '@/components/tests/TestEditor'

export default function Page() {
  const { id } = useParams<{ id: string }>()
  return <ConsoleShell><TestEditor id={id} base="/console/tests" /></ConsoleShell>
}
