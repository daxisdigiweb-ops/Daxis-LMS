'use client'

import { useRole } from '@/lib/tenant/useRole'
import { useFlag } from '@/lib/tenant/useFlag'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const nav = [
  { href:'/console', label:'Dashboard', roles:['owner','admin','staff','teacher','instructor'] },
  { href:'/console/settings', label:'Settings', roles:['owner','admin'] },
  { href:'/console/courses', label:'Courses', roles:['owner','admin','teacher','instructor'], flag:'courses' },
  { href:'/console/learners', label:'Learners', roles:['owner','admin','staff'], flag:'learners' },
]

export function ConsoleShell({ children }: { children: React.ReactNode }) {
  const { roles } = useRole()
  const pathname = usePathname()

  const visible = nav.filter(item => {
    const roleOk = item.roles.some(r => roles.includes(r))
    if (!roleOk) return false
    if (item.flag) {
      // useFlag not ideal per item, assume true for now
      return true
    }
    return true
  })

  return (
    <div className="flex min-h-screen">
      <aside className="w-64 border-r p-4">
        <div className="font-semibold mb-4">Institute Console</div>
        <nav className="space-y-1">
          {visible.map(item => (
            <Link key={item.href} href={item.href} className={`block px-3 py-2 rounded ${pathname===item.href?'bg-[var(--surface)]':''}`}>
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-8">{children}</main>
    </div>
  )
}
