import { parse as parseDomain } from 'tldts'
import { normalizeCookieDomain } from './cookie-domain-normalization'

// Private suffixes keep tenants such as foo.github.io and bar.github.io apart.
export const PUBLIC_SUFFIX_OPTIONS = { allowPrivateDomains: true } as const

/** A person can pick this many sites for one import. */
export const MAX_COOKIE_IMPORT_SITES = 200

export function isListedSuffix(parsed: {
  isIcann: boolean | null
  isPrivate: boolean | null
}): boolean {
  return parsed.isIcann === true || parsed.isPrivate === true
}

/**
 * The site a cookie domain belongs to: its registrable domain, or the host itself for IPs and
 * unlisted names. Null for a bare public suffix, which names no single site.
 */
export function cookieImportSite(domain: string): string | null {
  const host = normalizeCookieDomain(domain)
  if (!host) {
    return null
  }
  const parsed = parseDomain(host, PUBLIC_SUFFIX_OPTIONS)
  if (parsed.isIp === true || parsed.hostname === null) {
    return host
  }
  if (parsed.domain === null) {
    return isListedSuffix(parsed) ? null : host
  }
  return parsed.domain
}

export type CookieImportSitesParse =
  | { ok: true; sites: string[] | undefined }
  | { ok: false; reason: string }

/** Undefined means every site; anything else must name 1..max distinct sites. */
export function parseCookieImportSites(
  raw: unknown,
  max: number = MAX_COOKIE_IMPORT_SITES
): CookieImportSitesParse {
  if (raw === undefined || raw === null) {
    return { ok: true, sites: undefined }
  }
  if (!Array.isArray(raw) || raw.length === 0) {
    return { ok: false, reason: 'Choose at least one site to import.' }
  }
  const sites = new Set<string>()
  for (const entry of raw) {
    const site = typeof entry === 'string' ? cookieImportSite(entry) : null
    if (!site) {
      return { ok: false, reason: `"${String(entry)}" isn't a site Orca can import.` }
    }
    sites.add(site)
  }
  if (sites.size > max) {
    return { ok: false, reason: `Choose at most ${max} sites to import.` }
  }
  return { ok: true, sites: [...sites].sort() }
}
