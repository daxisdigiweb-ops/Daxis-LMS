import { NextRequest, NextResponse } from 'next/server'

const PLATFORM_HOSTS = ['daxislms.com', 'www.daxislms.com', 'app.daxis.store', 'localhost', '127.0.0.1']
const CACHE_TTL_MS = 60_000

type HostCacheEntry = { slug: string; isActive: boolean; exp: number }
const hostCache = new Map<string, HostCacheEntry>()

async function resolveHost(host: string): Promise<{ slug: string; isActive: boolean }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 2500)
  try {
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/get_tenant_slug_by_domain`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_host: host }),
      signal: controller.signal,
    })
    const rows = (await res.json()) as Array<{ slug?: string; is_active?: boolean }>
    const row = Array.isArray(rows) ? rows[0] : null
    if (!row?.slug) return { slug: '', isActive: false }
    return { slug: row.slug, isActive: row.is_active === true }
  } catch {
    return { slug: '', isActive: false }
  } finally {
    clearTimeout(timer)
  }
}

export async function proxy(req: NextRequest) {
  try {
    const host = (req.headers.get('host') || '').split(':')[0].toLowerCase()
    if (!host || PLATFORM_HOSTS.includes(host) || host.endsWith('.vercel.app')) return NextResponse.next()

    const path = req.nextUrl.pathname
    if (
      path.startsWith('/store') ||
      path.startsWith('/console') ||
      path.startsWith('/admin') ||
      path.startsWith('/api') ||
      path.startsWith('/sb') ||
      path.startsWith('/auth') ||
      path.startsWith('/_next') ||
      path.includes('.')
    ) {
      return NextResponse.next()
    }

    const now = Date.now()
    const cached = hostCache.get(host)
    if (cached && cached.exp > now) {
      if (!cached.isActive) return NextResponse.next()
      const url = req.nextUrl.clone()
      url.pathname = '/store/' + cached.slug + (path === '/' ? '' : path)
      return NextResponse.rewrite(url)
    }

    const { slug, isActive } = await resolveHost(host)
    hostCache.set(host, { slug, isActive, exp: now + CACHE_TTL_MS })
    if (slug && isActive) {
      const url = req.nextUrl.clone()
      url.pathname = '/store/' + slug + (path === '/' ? '' : path)
      return NextResponse.rewrite(url)
    }
    return NextResponse.next()
  } catch {
    return NextResponse.next()
  }
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api|sb).*)'],
}
