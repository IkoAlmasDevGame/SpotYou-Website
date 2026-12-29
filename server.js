'use strict'

const IS_VERCEL = process.env.VERCEL === '1'
if (!IS_VERCEL) {
  require('dotenv').config()
}

const express = require('express')
const path = require('node:path')
const crypto = require('node:crypto')

const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 1)

// ---------------------------------------------------------------------------
// Konfigurasi & validasi environment variable
// ---------------------------------------------------------------------------
const PROD_DEFAULT_ORIGIN = 'https://spot-you-website.vercel.app'
const HOST = (process.env.HOST || '127.0.0.1').trim()
const parsedPort = Number.parseInt(process.env.PORT || '3000', 10)
const PORT =
  Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535
    ? parsedPort
    : 3000

const SPOTIFY_CLIENT_ID = (process.env.SPOTIFY_CLIENT_ID || '').trim()
const SPOTIFY_CLIENT_SECRET = (process.env.SPOTIFY_CLIENT_SECRET || '').trim()
const SPOTIFY_MARKET = (process.env.SPOTIFY_MARKET || '').trim().toUpperCase()
const YOUTUBE_API_KEY = (process.env.YOUTUBE_API_KEY || '').trim()
const RAW_SESSION_SECRET = (process.env.SESSION_SECRET || '').trim()

function parseBooleanEnv(value, defaultValue = true) {
  if (typeof value !== 'string' || !value.trim()) return defaultValue
  const normalized = value.trim().toLowerCase()
  if (['false', '0', 'no', 'off'].includes(normalized)) return false
  if (['true', '1', 'yes', 'on'].includes(normalized)) return true
  return defaultValue
}

// Aktif secara default agar pengunjung tanpa login OAuth bisa mencari katalog publik.
// Set SPOTIFY_ALLOW_PUBLIC_SEARCH=false untuk mewajibkan login OAuth.
const SPOTIFY_ALLOW_PUBLIC_SEARCH = parseBooleanEnv(
  process.env.SPOTIFY_ALLOW_PUBLIC_SEARCH,
  true,
)

// Lokal: buat kunci sementara bila SESSION_SECRET belum diisi.
// Vercel: SESSION_SECRET WAJIB diisi agar cookie OAuth dapat dibuka lintas instance serverless.
const LOCAL_FALLBACK_SECRET = !IS_VERCEL
  ? crypto.randomBytes(32).toString('hex')
  : ''

function isRealEnvValue(val) {
  if (!val || typeof val !== 'string') return false
  const lower = val.trim().toLowerCase()
  if (!lower) return false
  return !(
    lower.startsWith('isi_dengan_') ||
    lower.startsWith('your_') ||
    lower.includes('placeholder') ||
    lower.includes('changeme')
  )
}

function getSessionEncryptionKey() {
  const secret = isRealEnvValue(RAW_SESSION_SECRET)
    ? RAW_SESSION_SECRET
    : LOCAL_FALLBACK_SECRET
  if (!secret) return null
  return crypto.createHash('sha256').update(secret).digest()
}

function resolveAppOrigin() {
  const configured = (process.env.APP_ORIGIN || '').trim()
  if (isRealEnvValue(configured)) {
    try {
      return new URL(configured).origin
    } catch {
      console.warn('[WARN] APP_ORIGIN tidak valid, menggunakan fallback.')
    }
  }

  const redirectConfigured = (process.env.SPOTIFY_REDIRECT_URI || '').trim()
  if (isRealEnvValue(redirectConfigured)) {
    try {
      return new URL(redirectConfigured).origin
    } catch {
      // lanjut ke fallback berikutnya
    }
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
  }

  if (IS_VERCEL) {
    return PROD_DEFAULT_ORIGIN
  }

  return `http://${HOST}:${PORT}`
}

const APP_ORIGIN = resolveAppOrigin()
const APP_ORIGIN_URL = new URL(APP_ORIGIN)
const IS_HTTPS_ORIGIN = APP_ORIGIN_URL.protocol === 'https:' || IS_VERCEL

const SPOTIFY_REDIRECT_URI = isRealEnvValue(
  process.env.SPOTIFY_REDIRECT_URI || '',
)
  ? process.env.SPOTIFY_REDIRECT_URI.trim()
  : `${APP_ORIGIN}/auth/spotify/callback`

// Scope Spotify minimal (tidak mengirim access_token ke sisi klien)
const SPOTIFY_SCOPES = ['user-read-private']
const SPOTIFY_AUTHORIZE_URL = 'https://accounts.spotify.com/authorize'
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token'
const SPOTIFY_API_BASE = 'https://api.spotify.com/v1'
const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3'

const COOKIE_SPOTIFY_SESSION = 'nadaloka_sp'
const COOKIE_SPOTIFY_EXPIRED = 'nadaloka_sp_exp'
const COOKIE_OAUTH_STATE = 'nadaloka_oauth_state'
const SESSION_TTL_SEC = 7 * 24 * 60 * 60
const OAUTH_STATE_TTL_SEC = 10 * 60
const UPSTREAM_TIMEOUT_MS = 10_000
const TOKEN_EXPIRY_SKEW_MS = 60_000

// Memisahkan syarat kredensial dasar (Client Credentials) dari syarat penuh OAuth pengguna
function getMissingSpotifyCredentials() {
  const missing = []
  if (!isRealEnvValue(SPOTIFY_CLIENT_ID)) missing.push('SPOTIFY_CLIENT_ID')
  if (!isRealEnvValue(SPOTIFY_CLIENT_SECRET))
    missing.push('SPOTIFY_CLIENT_SECRET')
  return missing
}

function getMissingSpotifyOAuthEnv() {
  const missing = getMissingSpotifyCredentials()
  if (IS_VERCEL && !isRealEnvValue(RAW_SESSION_SECRET))
    missing.push('SESSION_SECRET')
  try {
    const u = new URL(SPOTIFY_REDIRECT_URI)
    if (!['http:', 'https:'].includes(u.protocol))
      missing.push('SPOTIFY_REDIRECT_URI')
  } catch {
    missing.push('SPOTIFY_REDIRECT_URI')
  }
  return missing
}

function getMissingYouTubeEnv() {
  const missing = []
  if (!isRealEnvValue(YOUTUBE_API_KEY)) missing.push('YOUTUBE_API_KEY')
  return missing
}

function isSpotifyPublicSearchReady() {
  return (
    SPOTIFY_ALLOW_PUBLIC_SEARCH && getMissingSpotifyCredentials().length === 0
  )
}

function isSpotifyOAuthReady() {
  return getMissingSpotifyOAuthEnv().length === 0
}

function isSpotifyConfigured() {
  return isSpotifyPublicSearchReady() || isSpotifyOAuthReady()
}

function isYouTubeConfigured() {
  return getMissingYouTubeEnv().length === 0
}

function getRequestHost(req) {
  const forwarded = req.get('x-forwarded-host')
  const raw = (forwarded || req.get('host') || '').split(',')[0].trim()
  return raw.toLowerCase()
}

// ---------------------------------------------------------------------------
// Error khusus agar status UI selalu jelas
// ---------------------------------------------------------------------------
class AppError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message)
    this.status = status
    this.code = code
    this.extra = extra
  }
}

// ---------------------------------------------------------------------------
// Sesi cookie terenkripsi AES-256-GCM (stateless untuk Vercel Serverless)
// ---------------------------------------------------------------------------
function parseCookies(cookieHeader) {
  const cookies = {}
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=')
    if (eqIndex <= 0) continue
    const key = part.slice(0, eqIndex).trim()
    const rawVal = part.slice(eqIndex + 1).trim()
    try {
      cookies[key] = decodeURIComponent(rawVal)
    } catch {
      cookies[key] = rawVal
    }
  }
  return cookies
}

function appendCookie(res, name, value, maxAgeSec) {
  const flags = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ]
  if (IS_HTTPS_ORIGIN) flags.push('Secure')
  res.append('Set-Cookie', flags.join('; '))
}

function clearCookie(res, name) {
  appendCookie(res, name, '', 0)
}

function sealPayload(payloadObj) {
  const key = getSessionEncryptionKey()
  if (!key) return null
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const plaintext = Buffer.from(JSON.stringify(payloadObj), 'utf8')
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()])
  const authTag = cipher.getAuthTag()
  return Buffer.concat([iv, authTag, ciphertext]).toString('base64url')
}

function openPayload(tokenStr) {
  const key = getSessionEncryptionKey()
  if (!key || typeof tokenStr !== 'string' || !tokenStr) return null
  try {
    const buf = Buffer.from(tokenStr, 'base64url')
    if (buf.length < 29) return null
    const iv = buf.subarray(0, 12)
    const authTag = buf.subarray(12, 28)
    const ciphertext = buf.subarray(28)
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(authTag)
    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ])
    return JSON.parse(plaintext.toString('utf8'))
  } catch {
    return null
  }
}

function getSessionFromReq(req) {
  const cookies = parseCookies(req.headers.cookie)
  const spotifyData = openPayload(cookies[COOKIE_SPOTIFY_SESSION])
  const oauthStateData = openPayload(cookies[COOKIE_OAUTH_STATE])
  const spotifyTokenExpired = cookies[COOKIE_SPOTIFY_EXPIRED] === '1'

  return {
    spotify:
      spotifyData && typeof spotifyData.accessToken === 'string'
        ? spotifyData
        : null,
    oauthState: oauthStateData,
    spotifyTokenExpired,
  }
}

function saveSpotifySession(res, spotifyData) {
  let sealed = sealPayload(spotifyData)
  // Batas aman cookie browser ~4 KB; buang profil opsional bila payload mendekati batas.
  if (sealed && sealed.length > 3600) {
    sealed = sealPayload({
      accessToken: spotifyData.accessToken,
      refreshToken: spotifyData.refreshToken || null,
      expiresAt: spotifyData.expiresAt,
      scope: spotifyData.scope,
      profile: null,
    })
  }
  if (!sealed || sealed.length > 3800) {
    throw new AppError(
      500,
      'SESSION_COOKIE_ERROR',
      'Gagal menyimpan sesi terenkripsi. Pastikan SESSION_SECRET telah diatur di Vercel Environment Variables.',
    )
  }
  appendCookie(res, COOKIE_SPOTIFY_SESSION, sealed, SESSION_TTL_SEC)
  clearCookie(res, COOKIE_SPOTIFY_EXPIRED)
}

function markSpotifyExpired(res) {
  clearCookie(res, COOKIE_SPOTIFY_SESSION)
  appendCookie(res, COOKIE_SPOTIFY_EXPIRED, '1', 3600)
}

function safeTimingEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

// ---------------------------------------------------------------------------
// Rate limit ringan (best-effort per instance di serverless Vercel)
// ---------------------------------------------------------------------------
const rateBuckets = new Map()
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_REQUESTS = 30

function checkRateLimit(req, res, next) {
  const now = Date.now()
  const key = req.ip || req.socket.remoteAddress || 'anon'
  const entry = rateBuckets.get(key)

  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
    return next()
  }

  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    return res.status(429).json({
      error: {
        code: 'RATE_LIMITED',
        message:
          'Terlalu banyak permintaan dalam satu menit. Tunggu sebentar lalu coba kembali.',
      },
    })
  }

  entry.count += 1
  return next()
}

if (!IS_VERCEL) {
  setInterval(
    () => {
      const now = Date.now()
      for (const [key, entry] of rateBuckets.entries()) {
        if (now > entry.resetAt) rateBuckets.delete(key)
      }
    },
    5 * 60 * 1000,
  ).unref()
}

// ---------------------------------------------------------------------------
// Header keamanan & static files lokal (di Vercel public/ dilayani CDN)
// ---------------------------------------------------------------------------
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=()',
  )
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' https://www.youtube.com https://s.ytimg.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: https://i.ytimg.com https://yt3.ggpht.com https://*.scdn.co https://*.spotifycdn.com",
      'frame-src https://www.youtube.com https://www.youtube-nocookie.com https://open.spotify.com',
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '),
  )
  next()
})

app.use(express.json({ limit: '16kb' }))
if (!IS_VERCEL) {
  app.use(
    express.static(path.join(__dirname, 'public'), {
      etag: true,
      maxAge: '1h',
    }),
  )
}

// ---------------------------------------------------------------------------
// Utilitas validasi & pemanggilan API aman
// ---------------------------------------------------------------------------
async function safeJson(response) {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return { _raw: text.slice(0, 200) }
  }
}

async function fetchUpstream(url, options = {}) {
  try {
    return await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })
  } catch (err) {
    if (err && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      throw new AppError(
        504,
        'UPSTREAM_TIMEOUT',
        'Permintaan ke layanan eksternal melampaui batas waktu. Periksa koneksi internet Anda lalu coba lagi.',
      )
    }
    throw new AppError(
      502,
      'UPSTREAM_NETWORK_ERROR',
      'Gagal menghubungi layanan resmi. Pastikan koneksi internet stabil.',
    )
  }
}

function validateSearchQuery(rawQuery) {
  if (typeof rawQuery !== 'string') {
    throw new AppError(
      400,
      'INVALID_QUERY',
      'Kata kunci pencarian harus berupa teks.',
    )
  }
  const cleaned = rawQuery
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (cleaned.length < 2) {
    throw new AppError(
      400,
      'INVALID_QUERY',
      'Masukkan minimal 2 karakter untuk mencari.',
    )
  }
  if (cleaned.length > 100) {
    throw new AppError(
      400,
      'INVALID_QUERY',
      'Kata kunci maksimal 100 karakter.',
    )
  }
  return cleaned
}

function parseIsoDurationMs(iso) {
  if (typeof iso !== 'string') return null
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/)
  if (!match) return null
  const hours = Number.parseInt(match[1] || '0', 10)
  const minutes = Number.parseInt(match[2] || '0', 10)
  const seconds = Number.parseInt(match[3] || '0', 10)
  return (hours * 3600 + minutes * 60 + seconds) * 1000
}

function isAllowedHost(hostname, allowedHosts, allowedSuffixes = []) {
  const host = hostname.toLowerCase()
  if (allowedHosts.includes(host)) return true
  return allowedSuffixes.some((suffix) => host.endsWith(`.${suffix}`))
}

function safeHttpsUrl(urlStr, allowedHosts, allowedSuffixes = []) {
  if (typeof urlStr !== 'string') return null
  try {
    const parsed = new URL(urlStr)
    if (parsed.protocol !== 'https:') return null
    if (!isAllowedHost(parsed.hostname, allowedHosts, allowedSuffixes))
      return null
    return parsed.toString()
  } catch {
    return null
  }
}

function isValidSpotifyId(id) {
  return typeof id === 'string' && /^[A-Za-z0-9]{10,32}$/.test(id)
}

function isValidYouTubeId(id) {
  return typeof id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(id)
}

function getSpotifyBasicAuthHeader() {
  return (
    'Basic ' +
    Buffer.from(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`).toString(
      'base64',
    )
  )
}

// ---------------------------------------------------------------------------
// Token Aplikasi Spotify (Client Credentials Flow — HANYA sisi server)
// ---------------------------------------------------------------------------
// Cache di memori per instance Node/serverless (tidak pernah masuk cookie/response).
let appTokenCache = {
  accessToken: null,
  expiresAt: 0,
}
let appTokenInFlight = null

function clearSpotifyAppTokenCache() {
  appTokenCache = { accessToken: null, expiresAt: 0 }
}

async function fetchSpotifyClientCredentialsToken(forceRefresh = false) {
  if (!isSpotifyPublicSearchReady()) {
    const missing = getMissingSpotifyCredentials()
    if (missing.length > 0) {
      throw new AppError(
        503,
        'SPOTIFY_NOT_CONFIGURED',
        'SPOTIFY_CLIENT_ID atau SPOTIFY_CLIENT_SECRET belum diatur pada environment variable server.',
        { missingEnv: missing },
      )
    }
    throw new AppError(
      403,
      'SPOTIFY_PUBLIC_DISABLED',
      'Pencarian katalog Spotify publik (Client Credentials) dinonaktifkan oleh konfigurasi server.',
    )
  }

  const now = Date.now()
  if (
    !forceRefresh &&
    appTokenCache.accessToken &&
    now < appTokenCache.expiresAt - TOKEN_EXPIRY_SKEW_MS
  ) {
    return appTokenCache.accessToken
  }

  // Deduplikasi permintaan paralel agar tidak memanggil /api/token berkali-kali saat cold start
  if (!forceRefresh && appTokenInFlight) {
    return appTokenInFlight
  }

  const promise = (async () => {
    const body = new URLSearchParams({ grant_type: 'client_credentials' })
    const response = await fetchUpstream(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: getSpotifyBasicAuthHeader(),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    })

    const data = await safeJson(response)
    if (response.status === 429) {
      const retryAfter = response.headers.get('retry-after')
      throw new AppError(
        429,
        'RATE_LIMITED',
        retryAfter
          ? `Batas permintaan token Spotify tercapai. Coba lagi dalam ${retryAfter} detik.`
          : 'Batas permintaan token Spotify tercapai sementara. Coba lagi sebentar lagi.',
      )
    }
    if (!response.ok || !data || !data.access_token) {
      clearSpotifyAppTokenCache()
      throw new AppError(
        502,
        'SPOTIFY_APP_TOKEN_FAILED',
        'Gagal memperoleh token Client Credentials Spotify. Periksa SPOTIFY_CLIENT_ID dan SPOTIFY_CLIENT_SECRET.',
      )
    }

    const expiresInSec = Number(data.expires_in) || 3600
    appTokenCache = {
      accessToken: data.access_token,
      expiresAt: Date.now() + expiresInSec * 1000,
    }
    return appTokenCache.accessToken
  })()

  appTokenInFlight = promise
  try {
    return await promise
  } finally {
    if (appTokenInFlight === promise) {
      appTokenInFlight = null
    }
  }
}

// ---------------------------------------------------------------------------
// OAuth Spotify & penyegaran token sisi server (Authorization Code Flow)
// ---------------------------------------------------------------------------
async function exchangeSpotifyCode(code) {
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: SPOTIFY_REDIRECT_URI,
  })

  const response = await fetchUpstream(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: getSpotifyBasicAuthHeader(),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  })

  const data = await safeJson(response)
  if (!response.ok || !data || !data.access_token) {
    throw new AppError(
      502,
      'SPOTIFY_TOKEN_EXCHANGE_FAILED',
      'Pertukaran kode otorisasi Spotify gagal. Periksa Client ID, Client Secret, dan Redirect URI di Dashboard Spotify.',
    )
  }
  return data
}

async function refreshSpotifyToken(res, session) {
  if (!session.spotify || !session.spotify.refreshToken) {
    session.spotify = null
    markSpotifyExpired(res)
    throw new AppError(
      401,
      'SPOTIFY_TOKEN_EXPIRED',
      'Sesi Spotify Anda telah kedaluwarsa. Silakan hubungkan kembali akun Spotify.',
    )
  }

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: session.spotify.refreshToken,
  })

  const response = await fetchUpstream(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: getSpotifyBasicAuthHeader(),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  })

  const data = await safeJson(response)
  if (!response.ok || !data || !data.access_token) {
    session.spotify = null
    markSpotifyExpired(res)
    throw new AppError(
      401,
      'SPOTIFY_TOKEN_EXPIRED',
      'Token Spotify tidak dapat diperbarui (mungkin dicabut atau kedaluwarsa). Hubungkan ulang akun Anda.',
    )
  }

  const expiresInSec = Number(data.expires_in) || 3600
  session.spotify.accessToken = data.access_token
  session.spotify.expiresAt = Date.now() + expiresInSec * 1000
  if (typeof data.refresh_token === 'string' && data.refresh_token) {
    session.spotify.refreshToken = data.refresh_token
  }
  if (typeof data.scope === 'string' && data.scope) {
    session.spotify.scope = data.scope
  }
  session.spotifyTokenExpired = false
  saveSpotifySession(res, session.spotify)
  return session.spotify.accessToken
}

async function getValidSpotifyAccessToken(res, session) {
  if (!session.spotify) {
    if (session.spotifyTokenExpired) {
      throw new AppError(
        401,
        'SPOTIFY_TOKEN_EXPIRED',
        'Sesi Spotify Anda telah kedaluwarsa. Hubungkan ulang akun untuk melanjutkan.',
      )
    }
    throw new AppError(
      401,
      'SPOTIFY_NOT_CONNECTED',
      'Akun Spotify belum terhubung. Klik "Hubungkan Spotify" untuk memulai alur OAuth resmi.',
    )
  }

  if (Date.now() < session.spotify.expiresAt - TOKEN_EXPIRY_SKEW_MS) {
    return session.spotify.accessToken
  }
  return refreshSpotifyToken(res, session)
}

// Menentukan token yang dipakai saat pencarian katalog Spotify:
// authMode='oauth'  -> wajib token OAuth pengguna
// authMode='public' -> wajib Client Credentials
// authMode='auto'   -> utamakan OAuth pengguna; fallback ke Client Credentials bila belum login / sesi habis
async function resolveSpotifySearchAuth(res, session, preference = 'auto') {
  if (preference === 'public') {
    const accessToken = await fetchSpotifyClientCredentialsToken()
    return {
      accessToken,
      authMode: 'client_credentials',
      oauthExpiredNotice: false,
    }
  }

  if (preference === 'oauth') {
    if (!isSpotifyOAuthReady()) {
      throw new AppError(
        503,
        'SPOTIFY_NOT_CONFIGURED',
        'Konfigurasi OAuth Spotify belum lengkap pada environment variable server.',
        { missingEnv: getMissingSpotifyOAuthEnv() },
      )
    }
    const accessToken = await getValidSpotifyAccessToken(res, session)
    return { accessToken, authMode: 'oauth', oauthExpiredNotice: false }
  }

  // preference === 'auto'
  if (session.spotify && isSpotifyOAuthReady()) {
    try {
      const accessToken = await getValidSpotifyAccessToken(res, session)
      return { accessToken, authMode: 'oauth', oauthExpiredNotice: false }
    } catch (err) {
      if (
        err instanceof AppError &&
        err.code === 'SPOTIFY_TOKEN_EXPIRED' &&
        isSpotifyPublicSearchReady()
      ) {
        const accessToken = await fetchSpotifyClientCredentialsToken()
        return {
          accessToken,
          authMode: 'client_credentials',
          oauthExpiredNotice: true,
        }
      }
      throw err
    }
  }

  if (isSpotifyPublicSearchReady()) {
    const accessToken = await fetchSpotifyClientCredentialsToken()
    return {
      accessToken,
      authMode: 'client_credentials',
      oauthExpiredNotice: Boolean(session.spotifyTokenExpired),
    }
  }

  if (isSpotifyOAuthReady()) {
    if (session.spotifyTokenExpired) {
      throw new AppError(
        401,
        'SPOTIFY_TOKEN_EXPIRED',
        'Sesi Spotify Anda telah kedaluwarsa. Hubungkan ulang akun untuk melanjutkan.',
      )
    }
    throw new AppError(
      401,
      'SPOTIFY_NOT_CONNECTED',
      'Akun Spotify belum terhubung dan pencarian katalog publik dinonaktifkan.',
    )
  }

  throw new AppError(
    503,
    'SPOTIFY_NOT_CONFIGURED',
    'Integrasi Spotify belum dikonfigurasi pada environment variable server.',
    { missingEnv: getMissingSpotifyCredentials() },
  )
}

async function fetchSpotifyProfile(accessToken) {
  const response = await fetchUpstream(`${SPOTIFY_API_BASE}/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!response.ok) return null
  const data = await safeJson(response)
  if (!data) return null
  return {
    displayName:
      typeof data.display_name === 'string' && data.display_name.trim()
        ? data.display_name.trim()
        : data.id || 'Pengguna Spotify',
    country: typeof data.country === 'string' ? data.country : null,
    product: typeof data.product === 'string' ? data.product : 'unknown',
  }
}

function redirectWithAuthError(res, code) {
  return res.redirect(`${APP_ORIGIN}/?authError=${encodeURIComponent(code)}`)
}

// Endpoint awal alur OAuth Spotify
app.get('/auth/spotify/login', (req, res) => {
  if (!isSpotifyOAuthReady()) {
    return redirectWithAuthError(res, 'spotify_not_configured')
  }

  // Pastikan cookie OAuth state diset pada origin yang persis sama dengan Redirect URI
  const reqHost = getRequestHost(req)
  if (reqHost && reqHost !== APP_ORIGIN_URL.host.toLowerCase()) {
    return res.redirect(`${APP_ORIGIN}/auth/spotify/login`)
  }

  const state = crypto.randomBytes(24).toString('base64url')
  const sealedState = sealPayload({
    state,
    exp: Date.now() + OAUTH_STATE_TTL_SEC * 1000,
  })
  if (!sealedState) {
    return redirectWithAuthError(res, 'spotify_not_configured')
  }
  appendCookie(res, COOKIE_OAUTH_STATE, sealedState, OAUTH_STATE_TTL_SEC)

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: SPOTIFY_CLIENT_ID,
    scope: SPOTIFY_SCOPES.join(' '),
    redirect_uri: SPOTIFY_REDIRECT_URI,
    state,
    show_dialog: 'true',
  })

  return res.redirect(`${SPOTIFY_AUTHORIZE_URL}?${params.toString()}`)
})

// Endpoint callback OAuth Spotify
app.get('/auth/spotify/callback', async (req, res) => {
  if (!isSpotifyOAuthReady()) {
    return redirectWithAuthError(res, 'spotify_not_configured')
  }

  const { code, state, error } = req.query
  const session = getSessionFromReq(req)
  clearCookie(res, COOKIE_OAUTH_STATE)

  if (error) {
    return redirectWithAuthError(
      res,
      error === 'access_denied' ? 'access_denied' : 'oauth_error',
    )
  }

  const savedState = session.oauthState
  const validState =
    typeof state === 'string' &&
    savedState &&
    typeof savedState.state === 'string' &&
    Date.now() <= Number(savedState.exp) &&
    safeTimingEqual(state, savedState.state)

  if (!validState) {
    return redirectWithAuthError(res, 'state_mismatch')
  }

  if (typeof code !== 'string' || !code.trim()) {
    return redirectWithAuthError(res, 'missing_code')
  }

  try {
    const tokenData = await exchangeSpotifyCode(code.trim())
    const expiresInSec = Number(tokenData.expires_in) || 3600
    const profile = await fetchSpotifyProfile(tokenData.access_token)

    saveSpotifySession(res, {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token || null,
      expiresAt: Date.now() + expiresInSec * 1000,
      scope:
        typeof tokenData.scope === 'string'
          ? tokenData.scope
          : SPOTIFY_SCOPES.join(' '),
      profile,
    })
    return res.redirect(`${APP_ORIGIN}/?spotify=connected`)
  } catch (err) {
    console.error('[Spotify OAuth]', err.code || err.message)
    return redirectWithAuthError(res, 'token_exchange_failed')
  }
})

// Logout menghapus seluruh cookie sesi Spotify (tidak memengaruhi pencarian publik bila aktif)
app.post('/auth/spotify/logout', (req, res) => {
  const origin = req.get('origin')
  const xhr = req.get('x-requested-with')
  if (origin && origin !== APP_ORIGIN) {
    return res.status(403).json({
      error: {
        code: 'FORBIDDEN_ORIGIN',
        message: 'Asal permintaan ditolak.',
      },
    })
  }
  if (!origin && xhr !== 'Nadaloka') {
    return res.status(403).json({
      error: {
        code: 'INVALID_REQUEST',
        message: 'Header konfirmasi tidak valid.',
      },
    })
  }

  clearCookie(res, COOKIE_SPOTIFY_SESSION)
  clearCookie(res, COOKIE_SPOTIFY_EXPIRED)
  clearCookie(res, COOKIE_OAUTH_STATE)
  return res.json({ ok: true })
})

// ---------------------------------------------------------------------------
// Endpoint Kesehatan & Status Koneksi (aman, tanpa memaparkan rahasia/token)
// ---------------------------------------------------------------------------
app.get('/api/health', (req, res) => {
  const missingCreds = getMissingSpotifyCredentials()
  const missingOAuth = getMissingSpotifyOAuthEnv()
  const missingYouTube = getMissingYouTubeEnv()
  return res.json({
    ok: true,
    runtime: IS_VERCEL ? 'vercel' : 'local',
    nodeVersion: process.version,
    appOrigin: APP_ORIGIN,
    spotifyConfigured: isSpotifyConfigured(),
    spotifyPublicSearchEnabled: SPOTIFY_ALLOW_PUBLIC_SEARCH,
    spotifyPublicSearchReady: isSpotifyPublicSearchReady(),
    spotifyOAuthConfigured: isSpotifyOAuthReady(),
    spotifyCredentialsMissingEnv: missingCreds,
    spotifyOAuthMissingEnv: missingOAuth,
    spotifyMissingEnv: missingOAuth,
    spotifyRedirectUri: SPOTIFY_REDIRECT_URI,
    spotifyMarket: /^[A-Z]{2}$/.test(SPOTIFY_MARKET) ? SPOTIFY_MARKET : null,
    youtubeConfigured: missingYouTube.length === 0,
    youtubeMissingEnv: missingYouTube,
    timestamp: new Date().toISOString(),
  })
})

app.get('/api/status', (req, res) => {
  const session = getSessionFromReq(req)
  const missingCreds = getMissingSpotifyCredentials()
  const missingOAuth = getMissingSpotifyOAuthEnv()
  const missingYouTube = getMissingYouTubeEnv()
  const oauthReady = missingOAuth.length === 0
  const publicReady = isSpotifyPublicSearchReady()

  const connected = Boolean(session.spotify && oauthReady)
  const profile =
    connected && session.spotify ? session.spotify.profile || null : null

  return res.json({
    serverTime: new Date().toISOString(),
    runtime: IS_VERCEL ? 'vercel' : 'local',
    appOrigin: APP_ORIGIN,
    spotify: {
      configured: publicReady || oauthReady,
      oauthConfigured: oauthReady,
      publicSearchEnabled: SPOTIFY_ALLOW_PUBLIC_SEARCH,
      publicSearchReady: publicReady,
      defaultSearchMode: connected
        ? 'oauth'
        : publicReady
          ? 'client_credentials'
          : 'none',
      market: /^[A-Z]{2}$/.test(SPOTIFY_MARKET) ? SPOTIFY_MARKET : null,
      credentialsMissingEnv: missingCreds,
      oauthMissingEnv: missingOAuth,
      missingEnv: publicReady ? missingOAuth : missingCreds,
      connected,
      tokenExpired: Boolean(session.spotifyTokenExpired && !connected),
      redirectUri: SPOTIFY_REDIRECT_URI,
      scopes: SPOTIFY_SCOPES,
      profile,
    },
    youtube: {
      configured: missingYouTube.length === 0,
      missingEnv: missingYouTube,
    },
  })
})

// ---------------------------------------------------------------------------
// Pencarian Spotify melalui backend (OAuth atau Client Credentials Flow)
// ---------------------------------------------------------------------------
function normalizeSpotifyItem(item, type) {
  if (!item || !isValidSpotifyId(item.id)) return null

  const images =
    type === 'track'
      ? item.album && Array.isArray(item.album.images)
        ? item.album.images
        : []
      : Array.isArray(item.images)
        ? item.images
        : []
  const imageUrl =
    images.length > 0
      ? safeHttpsUrl(
          images[0].url,
          ['i.scdn.co', 'mosaic.scdn.co'],
          ['scdn.co', 'spotifycdn.com'],
        )
      : null
  const externalUrl = safeHttpsUrl(
    item.external_urls && item.external_urls.spotify,
    ['open.spotify.com'],
  )

  if (type === 'track') {
    const artists = Array.isArray(item.artists)
      ? item.artists
          .map((a) => a.name)
          .filter(Boolean)
          .join(', ')
      : 'Artis tidak tersedia'
    const albumName =
      item.album && item.album.name ? item.album.name : 'Album tidak tersedia'
    const releaseDate =
      item.album && typeof item.album.release_date === 'string'
        ? item.album.release_date
        : null
    const year = releaseDate ? releaseDate.slice(0, 4) : null
    return {
      id: item.id,
      source: 'spotify',
      kind: 'track',
      title: item.name || 'Tanpa Judul',
      subtitle: artists,
      meta: [albumName, year].filter(Boolean).join(' · '),
      durationMs:
        typeof item.duration_ms === 'number' ? item.duration_ms : null,
      releaseDate,
      explicit: typeof item.explicit === 'boolean' ? item.explicit : null,
      imageUrl,
      externalUrl,
      embedUrl: `https://open.spotify.com/embed/track/${item.id}`,
      capabilities: {
        embed: true,
        external: Boolean(externalUrl),
        directStream: false,
      },
    }
  }

  if (type === 'album') {
    const artists = Array.isArray(item.artists)
      ? item.artists
          .map((a) => a.name)
          .filter(Boolean)
          .join(', ')
      : 'Artis tidak tersedia'
    const releaseDate =
      typeof item.release_date === 'string' ? item.release_date : null
    const albumType = item.album_type ? item.album_type.toUpperCase() : 'ALBUM'
    const trackCount =
      typeof item.total_tracks === 'number' ? `${item.total_tracks} trek` : null
    return {
      id: item.id,
      source: 'spotify',
      kind: 'album',
      title: item.name || 'Tanpa Judul',
      subtitle: artists,
      meta: [
        albumType,
        trackCount,
        releaseDate ? releaseDate.slice(0, 4) : null,
      ]
        .filter(Boolean)
        .join(' · '),
      durationMs: null,
      releaseDate,
      explicit: null,
      imageUrl,
      externalUrl,
      embedUrl: `https://open.spotify.com/embed/album/${item.id}`,
      capabilities: {
        embed: true,
        external: Boolean(externalUrl),
        directStream: false,
      },
    }
  }

  const genres = Array.isArray(item.genres)
    ? item.genres.slice(0, 2).join(', ')
    : ''
  const followers =
    item.followers && typeof item.followers.total === 'number'
      ? `${item.followers.total.toLocaleString('id-ID')} pengikut`
      : null
  return {
    id: item.id,
    source: 'spotify',
    kind: 'artist',
    title: item.name || 'Artis',
    subtitle: 'Profil Artis',
    meta:
      [genres || null, followers].filter(Boolean).join(' · ') ||
      'Katalog Spotify',
    durationMs: null,
    releaseDate: null,
    explicit: null,
    imageUrl,
    externalUrl,
    embedUrl: `https://open.spotify.com/embed/artist/${item.id}`,
    capabilities: {
      embed: true,
      external: Boolean(externalUrl),
      directStream: false,
    },
  }
}

app.get('/api/spotify/search', checkRateLimit, async (req, res, next) => {
  try {
    const q = validateSearchQuery(req.query.q)
    const allowedTypes = ['track', 'album', 'artist']
    const type = allowedTypes.includes(req.query.type)
      ? req.query.type
      : 'track'
    const authPreference =
      req.query.authMode === 'oauth'
        ? 'oauth'
        : req.query.authMode === 'public'
          ? 'public'
          : 'auto'

    const session = getSessionFromReq(req)
    const auth = await resolveSpotifySearchAuth(res, session, authPreference)

    const buildUrl = () => {
      const params = new URLSearchParams({
        q,
        type,
        limit: '10',
      })
      if (/^[A-Z]{2}$/.test(SPOTIFY_MARKET)) {
        params.set('market', SPOTIFY_MARKET)
      }
      return `${SPOTIFY_API_BASE}/search?${params.toString()}`
    }

    const callSearch = (token) =>
      fetchUpstream(buildUrl(), {
        headers: { Authorization: `Bearer ${token}` },
      })

    let response = await callSearch(auth.accessToken)

    // Retry satu kali bila token ditolak karena kedaluwarsa / dirotasi
    if (response.status === 401) {
      if (auth.authMode === 'oauth') {
        try {
          const refreshedToken = await refreshSpotifyToken(res, session)
          response = await callSearch(refreshedToken)
        } catch (err) {
          if (
            err instanceof AppError &&
            err.code === 'SPOTIFY_TOKEN_EXPIRED' &&
            authPreference === 'auto' &&
            isSpotifyPublicSearchReady()
          ) {
            auth.authMode = 'client_credentials'
            auth.oauthExpiredNotice = true
            const appToken = await fetchSpotifyClientCredentialsToken()
            response = await callSearch(appToken)
          } else {
            throw err
          }
        }
      } else {
        clearSpotifyAppTokenCache()
        const freshAppToken = await fetchSpotifyClientCredentialsToken(true)
        response = await callSearch(freshAppToken)
      }
    }

    const data = await safeJson(response)
    if (response.status === 401) {
      if (auth.authMode === 'oauth') {
        markSpotifyExpired(res)
        throw new AppError(
          401,
          'SPOTIFY_TOKEN_EXPIRED',
          'Token Spotify tidak valid atau kedaluwarsa. Hubungkan ulang akun Spotify.',
        )
      }
      throw new AppError(
        502,
        'SPOTIFY_APP_TOKEN_REJECTED',
        'Token aplikasi Spotify ditolak. Periksa kembali SPOTIFY_CLIENT_ID dan SPOTIFY_CLIENT_SECRET.',
      )
    }
    if (response.status === 429) {
      const retryAfter = response.headers.get('retry-after')
      throw new AppError(
        429,
        'RATE_LIMITED',
        retryAfter
          ? `Batas permintaan Spotify tercapai sementara. Coba lagi dalam ${retryAfter} detik.`
          : 'Batas permintaan Spotify tercapai sementara. Coba lagi sebentar lagi.',
      )
    }
    if (response.status === 403) {
      throw new AppError(
        403,
        'SPOTIFY_FORBIDDEN',
        auth.authMode === 'client_credentials'
          ? 'Spotify menolak permintaan katalog publik (HTTP 403). Periksa status aplikasi dan batasan Development Mode di Spotify Dashboard.'
          : 'Spotify menolak akses (HTTP 403). Pastikan akun Anda terdaftar pada daftar pengguna Development Mode di Dashboard Spotify.',
      )
    }
    if (!response.ok || !data) {
      throw new AppError(
        502,
        'SPOTIFY_API_ERROR',
        `Spotify Web API mengembalikan kesalahan (HTTP ${response.status}).`,
      )
    }

    const bucketKey = `${type}s`
    const rawItems =
      data[bucketKey] && Array.isArray(data[bucketKey].items)
        ? data[bucketKey].items
        : []
    const items = rawItems
      .map((item) => normalizeSpotifyItem(item, type))
      .filter(Boolean)

    return res.json({
      source: 'spotify',
      authMode: auth.authMode,
      oauthExpiredNotice: auth.oauthExpiredNotice,
      market: /^[A-Z]{2}$/.test(SPOTIFY_MARKET) ? SPOTIFY_MARKET : null,
      query: q,
      type,
      items,
    })
  } catch (err) {
    return next(err)
  }
})

// ---------------------------------------------------------------------------
// Pencarian YouTube melalui backend (YouTube Data API v3)
// ---------------------------------------------------------------------------
app.get('/api/youtube/search', checkRateLimit, async (req, res, next) => {
  try {
    const missing = getMissingYouTubeEnv()
    if (missing.length > 0) {
      throw new AppError(
        503,
        'YOUTUBE_NOT_CONFIGURED',
        'Kunci YouTube Data API v3 belum diatur pada environment variable server.',
        { missingEnv: missing },
      )
    }

    const q = validateSearchQuery(req.query.q)
    const musicOnly = req.query.musicOnly !== '0'

    const searchParams = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      videoEmbeddable: 'true',
      safeSearch: 'moderate',
      maxResults: '10',
      q,
      key: YOUTUBE_API_KEY,
    })
    if (musicOnly) {
      searchParams.set('videoCategoryId', '10')
    }

    const searchRes = await fetchUpstream(
      `${YOUTUBE_API_BASE}/search?${searchParams.toString()}`,
    )
    const searchData = await safeJson(searchRes)

    if (!searchRes.ok || !searchData) {
      const apiReason =
        searchData &&
        searchData.error &&
        Array.isArray(searchData.error.errors) &&
        searchData.error.errors[0]
          ? searchData.error.errors[0].reason
          : ''
      if (apiReason === 'quotaExceeded' || apiReason === 'dailyLimitExceeded') {
        throw new AppError(
          403,
          'YOUTUBE_QUOTA_EXCEEDED',
          'Kuota harian YouTube Data API telah habis. Coba lagi besok atau periksa konsol Google Cloud.',
        )
      }
      if (apiReason === 'keyInvalid' || apiReason === 'accessNotConfigured') {
        throw new AppError(
          503,
          'YOUTUBE_KEY_INVALID',
          'Kunci YouTube Data API tidak valid atau YouTube Data API v3 belum diaktifkan pada proyek Google Cloud.',
        )
      }
      throw new AppError(
        502,
        'YOUTUBE_API_ERROR',
        `YouTube Data API mengembalikan kesalahan (HTTP ${searchRes.status}).`,
      )
    }

    const rawItems = Array.isArray(searchData.items) ? searchData.items : []
    const videoIds = rawItems
      .map((item) => item && item.id && item.id.videoId)
      .filter(isValidYouTubeId)

    const detailsMap = new Map()
    if (videoIds.length > 0) {
      const detailParams = new URLSearchParams({
        part: 'contentDetails,status',
        id: videoIds.join(','),
        key: YOUTUBE_API_KEY,
      })
      const detailRes = await fetchUpstream(
        `${YOUTUBE_API_BASE}/videos?${detailParams.toString()}`,
      )
      if (detailRes.ok) {
        const detailData = await safeJson(detailRes)
        const detailItems =
          detailData && Array.isArray(detailData.items) ? detailData.items : []
        for (const d of detailItems) {
          if (!d || !isValidYouTubeId(d.id)) continue
          detailsMap.set(d.id, {
            durationMs: d.contentDetails
              ? parseIsoDurationMs(d.contentDetails.duration)
              : null,
            embeddable: d.status ? d.status.embeddable !== false : true,
          })
        }
      }
    }

    const items = rawItems
      .map((item) => {
        const id = item && item.id && item.id.videoId
        if (!isValidYouTubeId(id)) return null
        const snippet = item.snippet || {}
        const detail = detailsMap.get(id) || {
          durationMs: null,
          embeddable: true,
        }
        const thumbs = snippet.thumbnails || {}
        const rawThumb =
          (thumbs.high && thumbs.high.url) ||
          (thumbs.medium && thumbs.medium.url) ||
          (thumbs.default && thumbs.default.url) ||
          null
        const imageUrl = safeHttpsUrl(rawThumb, [
          'i.ytimg.com',
          'yt3.ggpht.com',
        ])
        const publishedAt =
          typeof snippet.publishedAt === 'string'
            ? snippet.publishedAt.slice(0, 10)
            : null
        const year = publishedAt ? publishedAt.slice(0, 4) : null

        return {
          id,
          source: 'youtube',
          kind: 'video',
          title: snippet.title || 'Video YouTube',
          subtitle: snippet.channelTitle || 'Kanal YouTube',
          meta: [musicOnly ? 'Musik' : 'Video', year]
            .filter(Boolean)
            .join(' · '),
          durationMs: detail.durationMs,
          releaseDate: publishedAt,
          embeddable: detail.embeddable,
          imageUrl,
          externalUrl: `https://www.youtube.com/watch?v=${id}`,
          capabilities: {
            iframePlayer: detail.embeddable,
            external: true,
            directStream: false,
          },
        }
      })
      .filter(Boolean)

    return res.json({
      source: 'youtube',
      query: q,
      musicOnly,
      items,
    })
  } catch (err) {
    return next(err)
  }
})

// ---------------------------------------------------------------------------
// Penanganan 404 API & error terpusat
// ---------------------------------------------------------------------------
app.use('/api', (req, res) => {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: 'Endpoint API tidak ditemukan.' },
  })
})

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err)
  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        ...err.extra,
      },
    })
  }
  console.error('[Server Error]', err && err.message ? err.message : err)
  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Terjadi kesalahan internal pada server.',
    },
  })
})

// Jalankan HTTP server hanya saat dieksekusi langsung (lokal / VS Code F5)
if (require.main === module) {
  app.listen(PORT, HOST, () => {
    console.log(`\nNADALOKA berjalan di ${APP_ORIGIN}`)
    console.log(
      `Spotify Publik (Client Credentials) : ${
        isSpotifyPublicSearchReady()
          ? 'Aktif'
          : SPOTIFY_ALLOW_PUBLIC_SEARCH
            ? 'Belum diatur (' + getMissingSpotifyCredentials().join(', ') + ')'
            : 'Dinonaktifkan (SPOTIFY_ALLOW_PUBLIC_SEARCH=false)'
      }`,
    )
    console.log(
      `Spotify OAuth Pengguna              : ${
        isSpotifyOAuthReady()
          ? 'Siap OAuth'
          : 'Belum diatur (' + getMissingSpotifyOAuthEnv().join(', ') + ')'
      }`,
    )
    console.log(
      `YouTube API                         : ${isYouTubeConfigured() ? 'Terkonfigurasi' : 'Belum diatur (' + getMissingYouTubeEnv().join(', ') + ')'}`,
    )
    if (!isRealEnvValue(RAW_SESSION_SECRET)) {
      console.log(
        'SESSION_SECRET lokal kosong -> memakai kunci sementara di memori.',
      )
    }
  })
}

module.exports = app
