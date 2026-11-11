import { supabase } from '@/lib/supabase/client'

export async function getRedirectPath(userId: string, asParam?: string | null): Promise<string> {
  const { data: superRow } = await supabase.from('super_admins').select('user_id').eq('user_id', userId).maybeSingle()
  if (superRow) return '/admin'

  const { data: memberships } = await supabase
    .from('memberships')
    .select('role')
    .eq('user_id', userId)
    .eq('is_active', true)

  const roles = (memberships ?? []).map(m => m.role)

  if (!roles.length) return '/no-membership'

  const roleGroups = {
    admin: ['owner','admin','staff'],
    teacher: ['teacher','instructor'],
    student: ['student','parent']
  }

  if (asParam && roleGroups[asParam as keyof typeof roleGroups]) {
    const targets = roleGroups[asParam as keyof typeof roleGroups]
    if (targets.some(r => roles.includes(r))) {
      if (asParam === 'admin') return '/console'
      if (asParam === 'teacher') return '/teach'
      if (asParam === 'student') return '/learn'
    }
  }

  if (roleGroups.admin.some(r => roles.includes(r))) return '/console'
  if (roleGroups.teacher.some(r => roles.includes(r))) return '/teach'
  if (roleGroups.student.some(r => roles.includes(r))) return '/learn'

  return '/no-membership'
}
