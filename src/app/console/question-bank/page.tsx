'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { TestsManager } from '@/components/tests/TestsManager'

export default function TestsPage() {
  return <ConsoleShell><TestsManager base="/console/tests" /></ConsoleShell>
}
