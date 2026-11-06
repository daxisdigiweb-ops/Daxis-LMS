import { supabase } from '@/lib/supabase/client'

// Server component
export default async function StorePage() {
  // Note: In Next.js 15, supabase client from server requires different setup; for MVP use static placeholder
  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold mb-6">Courses Storefront</h1>
      <p className="text-[var(--muted)]">Server-rendered catalog with SEO metadata. Connect to Supabase via server client in production.</p>
      <div className="grid grid-cols-3 gap-4 mt-6">
        {[1,2,3].map(i=>(
          <div key={i} className="border rounded p-4">
            <div className="h-32 bg-[var(--surface)] rounded mb-2"/>
            <h2 className="font-semibold">Course {i}</h2>
            <p className="text-sm text-[var(--muted)]">Description</p>
          </div>
        ))}
      </div>
    </div>
  )
}
