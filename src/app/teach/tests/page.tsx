'use client'

import { TeachShell } from '@/components/teach/TeachShell'
import { TestsManager } from '@/components/tests/TestsManager'

export default function TeachTestsPage() {
  return <TeachShell active="tests"><TestsManager base="/teach/tests" /></TeachShell>
}
