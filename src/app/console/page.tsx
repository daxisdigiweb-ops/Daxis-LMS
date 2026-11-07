'use client'

import { ConsoleShell } from '@/components/ConsoleShell'

export default function ConsolePage() {
  return (
    <ConsoleShell>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold">Dashboard</h1>
        </div>
        <div className="flex gap-2">
          <button className="px-3 py-1.5 text-xs rounded-lg border">View reports</button>
          <button className="px-3 py-1.5 text-xs rounded-lg bg-[var(--brand)] text-white">+ Schedule class</button>
        </div>
      </div>

      <div className="mb-6">
        <h2 className="text-lg font-semibold mb-1">Good morning, Ananya</h2>
        <p className="text-sm text-[var(--muted)]">Here's what's happening at Rise IAS Academy today · Saturday, 7 November 2026</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        {[
          { label:'Active students', value:'1,284', sub:'▲ 42 new this week', icon:'👥' },
          { label:'Courses', value:'32', sub:'4 drafts · 28 published', icon:'📚' },
          { label:'Revenue this month', value:'Rs 4,82,300', sub:'▲ 9.6% vs October', icon:'₹' },
          { label:'Fees overdue', value:'Rs 86,500', sub:'57 students need reminders', icon:'⏰' },
        ].map(c=>(
          <div key={c.label} className="bg-white rounded-xl border p-4">
            <div className="flex items-center gap-2 text-xs text-[var(--muted)] mb-3">
              <span className="w-6 h-6 grid place-items-center rounded-lg bg-[var(--surface-2)]">{c.icon}</span>
              {c.label}
            </div>
            <div className="text-2xl font-bold">{c.value}</div>
            <div className="text-xs text-[var(--muted)] mt-1">{c.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-xl border p-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <div className="font-semibold">Revenue</div>
              <div className="text-xs text-[var(--muted)]">Collections · last 6 months</div>
            </div>
            <button className="text-xs border rounded-lg px-2 py-1">Last 6 months ▼</button>
          </div>
          <div className="h-64 grid place-items-center text-[var(--muted)] text-sm">Revenue line chart</div>
        </div>
        <div className="bg-white rounded-xl border p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="font-semibold">Coming up</div>
              <div className="text-xs text-[var(--muted)]">Live classes & consultations</div>
            </div>
            <button className="text-xs border rounded-lg px-2 py-1">All classes</button>
          </div>
          <div className="space-y-3">
            {[
              { time:'6:00 PM TODAY', title:'Polity — Parliament & Privileges', tag:'Live class' },
              { time:'8:30 PM TODAY', title:'Essay review — Priya Verma', tag:'Consultation' },
            ].map(i=>(
              <div key={i.title} className="flex gap-3">
                <div className="text-xs bg-red-50 text-red-700 rounded p-2 w-16">{i.time}</div>
                <div className="flex-1">
                  <div className="text-sm font-medium">{i.title}</div>
                  <div className="text-[11px] text-[var(--muted)]">UPSC 2027 Morning batch · 214 enrolled</div>
                </div>
                <span className="text-[10px] px-2 py-1 rounded-full border">{i.tag}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ConsoleShell>
  )
}