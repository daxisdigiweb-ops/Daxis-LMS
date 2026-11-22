import { NextRequest, NextResponse } from 'next/server'

const PLATFORM_HOSTS = ['daxislms.com', 'www.daxislms.com', 'app.daxis.store', 'localhost', '127.0.0.1']
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://vtuldopgdnzbycwiyqtx.supabase.co'
const CACHE_TTL_MS = 60_000

type HostCacheEntry = { slug: string; isActive: boolean; exp: number }
const hostCache = new Map<string, HostCacheEntry>()

function withDebugHeaders(
  res: NextResponse,
  host: string,
  slug: string,
  isActive: boolean,
  rpcStatus: string,
): NextResponse {
  res.headers.set('x-dx-host', host)
  res.headers.set('x-dx-slug', slug || '')
  res.headers.set('x-dx-active', String(isActive))
  res.headers.set('x-dx-rpc', rpcStatus)
  res.headers.set('x-dx-urlset', SUPABASE_URL ? '1' : '0')
  res.headers.set('x-dx-keyset', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? '1' : '0')
  return res
}

async function resolveHost(host: string): Promise<{ slug: string; isActive: boolean; rpcStatus: string }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 2500)
  let fetched = false
  let rpcStatus = 'error'
  try {
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_tenant_slug_by_domain`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_host: host }),
      signal: controller.signal,
    })
    fetched = true
    rpcStatus = String(res.status)
    const rows = (await res.json()) as Array<{ slug?: string; is_active?: boolean }>
    const row = Array.isArray(rows) ? rows[0] : null
    if (!row?.slug) return { slug: '', isActive: false, rpcStatus }
    return { slug: row.slug, isActive: row.is_active === true, rpcStatus }
  } catch (err) {
    const name = (err as { name?: string })?.name || ''
    if (name === 'AbortError') return { slug: '', isActive: false, rpcStatus: 'timeout' }
    return { slug: '', isActive: false, rpcStatus: fetched ? 'exception' : 'error' }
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
      return withDebugHeaders(NextResponse.next(), host, '', false, 'skip')
    }

    const now = Date.now()
    const cached = hostCache.get(host)
    if (cached && cached.exp > now) {
      if (!cached.isActive) {
        return withDebugHeaders(NextResponse.next(), host, cached.slug, cached.isActive, 'cache')
      }
      const url = req.nextUrl.clone()
      url.pathname = '/store/' + cached.slug + (path === '/' ? '' : path)
      return withDebugHeaders(NextResponse.rewrite(url), host, cached.slug, cached.isActive, 'cache')
    }

    const { slug, isActive, rpcStatus } = await resolveHost(host)
    hostCache.set(host, { slug, isActive, exp: now + CACHE_TTL_MS })
    if (slug && isActive) {
      const url = req.nextUrl.clone()
      url.pathname = '/store/' + slug + (path === '/' ? '' : path)
      return withDebugHeaders(NextResponse.rewrite(url), host, slug, isActive, rpcStatus)
    }
    return withDebugHeaders(NextResponse.next(), host, slug, isActive, rpcStatus)
  } catch {
    return NextResponse.next()
  }
}

export const config = {
  matcher: ['/', '/((?!_next/static|_next/image|favicon.ico|api|sb).*)'],
}
