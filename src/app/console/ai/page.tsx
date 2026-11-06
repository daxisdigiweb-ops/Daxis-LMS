'use client'
import { ConsoleShell } from '@/components/ConsoleShell'
import { useState } from 'react'

export default function AIPage() {
  const [prompt, setPrompt] = useState('')
  const [answer, setAnswer] = useState('')

  const generate = async () => {
    const res = await fetch('/api/ai/generate', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ prompt }) })
    const { answer } = await res.json()
    setAnswer(answer)
  }

  return (
    <ConsoleShell>
      <h1 className="text-2xl font-bold mb-4">AI Gateway</h1>
      <p className="text-[var(--muted)] mb-4">Provider-agnostic AI module for question generation. First feature per Section 6.12.</p>
      <textarea value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Ask AI about course content..." className="w-full border p-2 rounded mb-2" rows={4} />
      <button onClick={generate} className="px-4 py-2 rounded text-white mb-4" style={{backgroundColor:'var(--brand)'}}>Generate</button>
      {answer && <div className="border p-4 rounded bg-gray-50">{answer}</div>}
    </ConsoleShell>
  )
}
