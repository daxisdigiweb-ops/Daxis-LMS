import { useAuth } from '@/lib/auth/AuthProvider'
import { TenantPicker } from '@/components/TenantPicker'
import Link from 'next/link'

export default function Home() {
  const { user, loading } = useAuth()
  return (
    <div className="min-h-screen p-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-semibold">D-Axis LMS</h1>
        <div className="flex gap-4 items-center">
          <TenantPicker />
          {loading ? <span>Loading...</span> : user ? <span>Signed in as {user.email}</span> : <Link href="/auth/sign-in" className="underline">Sign In</Link>}
        </div>
      </div>
      <p>Foundation stage scaffold ready. Supabase connected.</p>
    </div>
  )
}
