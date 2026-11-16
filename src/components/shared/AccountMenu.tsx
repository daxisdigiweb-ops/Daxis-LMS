'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { LogOut, ChevronUp } from 'lucide-react'

export function AccountMenu({ variant = 'dark', subtitle, className = '' }: { variant?: 'dark' | 'light'; subtitle?: string | null; className?: string }) {
  const router = useRouter()
  const { user, profile } = useAuth()
  const [signingOut, setSigningOut] = useState(false)

  if (!user) return null

  const dark = variant === 'dark'
  const name = profile?.full_name || user.email || 'Account'
  const email = user.email || ''
  const initial = (name || email || '?').slice(0, 1).toUpperCase()

  const signOut = async () => {
    setSigningOut(true)
    await supabase.auth.signOut()
    router.replace('/auth/sign-in')
  }

  return (
    <div className={className}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[12px] text-left transition ${dark ? 'hover:bg-white/5' : 'hover:bg-[var(--surface-2)]'}`}
            aria-label="Account menu"
          >
            <div
              className="w-8 h-8 rounded-full grid place-items-center text-xs font-bold text-white flex-none"
              style={{ background: 'var(--brand,#D93C3C)' }}
            >
              {initial}
            </div>
            <div className="flex-1 min-w-0">
              <div className={`text-xs font-medium truncate ${dark ? 'text-white' : 'text-[var(--foreground)]'}`}>{name}</div>
              <div className={`text-[11px] truncate ${dark ? 'text-white/50' : 'text-[var(--muted-foreground)]'}`}>{subtitle || email || 'Signed in'}</div>
            </div>
            <ChevronUp className={`w-3.5 h-3.5 flex-none ${dark ? 'text-white/40' : 'text-[var(--muted-foreground)]'}`} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-56 rounded-[12px] bg-[var(--surface)] border border-[var(--border)] text-[var(--foreground)] shadow-lg">
          <DropdownMenuLabel className="px-2.5 py-2">
            <div className="text-sm font-medium truncate">{name}</div>
            {email && <div className="text-xs text-[var(--muted-foreground)] truncate font-normal">{email}</div>}
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="bg-[var(--border)]" />
          <DropdownMenuItem
            onClick={signOut}
            disabled={signingOut}
            className="rounded-[10px] text-[var(--danger)] focus:bg-[var(--danger-bg)] focus:text-[var(--danger)] gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> {signingOut ? 'Signing out…' : 'Sign out'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
