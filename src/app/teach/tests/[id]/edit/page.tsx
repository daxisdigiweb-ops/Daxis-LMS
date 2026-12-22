'use client'

import { useParams } from 'next/navigation'
import { TeachShell } from '@/components/teach/TeachShell'
import { TestEditor } from '@/components/tests/TestEditor'

export default function Page() {
  const { id } = useParams<{ id: string }>()
  return <TeachShell active="tests"><TestEditor id={id} base="/teach/tests" /></TeachShell>
}
