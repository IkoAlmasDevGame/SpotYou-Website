'use strict'

// ---------------------------------------------------------------------------
// Data Contoh Lokal (FIKTIF — hanya untuk menguji tata letak tanpa kredensial)
// ---------------------------------------------------------------------------
const DEMO_ITEMS = [
  {
    id: 'demo-sp-01',
    source: 'demo',
    simulatedProvider: 'spotify',
    kind: 'track',
    title: 'Senja di Peron Timur',
    subtitle: 'Kuartet Pelan',
    meta: 'Catatan Kertas · 2025',
    durationMs: 234000,
    explicit: false,
    description:
      'Komposisi jazz kamar bernuansa piano elektrik hangat dan sikat drum pelan.',
  },
  {
    id: 'demo-yt-01',
    source: 'demo',
    simulatedProvider: 'youtube',
    kind: 'video',
    title: 'Sesi Ruang Tamu: Hujan di Kaca',
    subtitle: 'Laras & Rekaman Rumah',
    meta: 'Sesi Akustik · 2026',
    durationMs: 312000,
    explicit: null,
    description:
      'Rekaman live akustik satu pengambilan gambar di studio rumahan fiktif.',
  },
  {
    id: 'demo-sp-02',
    source: 'demo',
    simulatedProvider: 'spotify',
    kind: 'album',
    title: 'Peta Cahaya Malam',
    subtitle: 'Biro Nada Selatan',
    meta: 'ALBUM · 9 trek · 2024',
    durationMs: null,
    explicit: false,
    description:
      'Album ambient instrumental bertema perjalanan kereta malam melintasi kota.',
  },
  {
    id: 'demo-yt-02',
    source: 'demo',
    simulatedProvider: 'youtube',
    kind: 'video',
    title: 'Gelombang Pagi (Visual Loop)',
    subtitle: 'Arsip Pita 04',
    meta: 'City Pop · 2025',
    durationMs: 198000,
    explicit: null,
    description: 'Visual eksperimental synth-pop bergaya poster cetak lawas.',
  },
  {
    id: 'demo-sp-03',
    source: 'demo',
    simulatedProvider: 'spotify',
    kind: 'track',
    title: 'Kertas Basah, Pita Pagi',
    subtitle: 'Taman Kota Ensemble',
    meta: 'Edisi Terbatas · 2026',
    durationMs: 256000,
    explicit: false,
    description:
      'Perpaduan petikan gitar nilon, folk Nusantara, dan vokal lembut.',
  },
  {
    id: 'demo-yt-03',
    source: 'demo',
    simulatedProvider: 'youtube',
    kind: 'video',
    title: 'Improvisasi Gamelan & Synthesizer',
    subtitle: 'Kolektif Resonansi',
    meta: 'Nusantara · 2025',
    durationMs: 425000,
    explicit: null,
    description:
      'Dialog tekstural antara pola logam ritmis dan modular analog.',
  },
  {
    id: 'demo-sp-04',
    source: 'demo',
    simulatedProvider: 'spotify',
    kind: 'artist',
    title: 'Raka & Pita Kasar',
    subtitle: 'Profil Artis (Demo)',
    meta: 'indie folk, lo-fi · contoh lokal',
    durationMs: null,
    explicit: null,
    description:
      'Entri contoh profil artis untuk menguji tampilan kartu non-trek.',
  },
]

// ---------------------------------------------------------------------------
// State Aplikasi
// ---------------------------------------------------------------------------
const state = {
  source: 'demo',
  status: null,
  online: navigator.onLine,
  lastQuery: '',
  isLoading: false,
  ytApiLoading: false,
  ytApiReady: false,
  ytPlayer: null,
  ytPlayerReady: false,
  pendingYouTubeItem: null,
  ytPollTimer: null,
  ytSeeking: false,
  activeDeckMode: null,
}

// ---------------------------------------------------------------------------
// Referensi DOM
// ---------------------------------------------------------------------------
const el = {
  offlineBanner: document.getElementById('offline-banner'),
  toastRegion: document.getElementById('toast-region'),
  navSpotify: document.getElementById('nav-status-spotify'),
  navYouTube: document.getElementById('nav-status-youtube'),
  heroArt: document.getElementById('hero-featured-art'),
  heroLedgerSp: document.getElementById('hero-ledger-spotify'),
  heroLedgerYt: document.getElementById('hero-ledger-youtube'),
  btnJumpSearch: document.getElementById('btn-jump-search'),
  btnHeroDemo: document.getElementById('btn-hero-demo'),
  btnHeroConnect: document.getElementById('btn-hero-connect'),

  tabs: Array.from(document.querySelectorAll('.tab-btn')),
  searchForm: document.getElementById('search-form'),
  searchInput: document.getElementById('search-input'),
  searchSubmit: document.getElementById('search-submit'),
  searchError: document.getElementById('search-error'),
  demoFilterWrap: document.getElementById('demo-filter-wrap'),
  spotifyFilterWrap: document.getElementById('spotify-filter-wrap'),
  youtubeFilterWrap: document.getElementById('youtube-filter-wrap'),
  filterDemoSource: document.getElementById('filter-demo-source'),
  filterSpotifyType: document.getElementById('filter-spotify-type'),
  filterYouTubeMusic: document.getElementById('filter-youtube-music'),
  quickChips: document.getElementById('quick-chips'),

  resultsRegion: document.getElementById('results-region'),
  resultsHeading: document.getElementById('results-heading'),
  resultsModeBadge: document.getElementById('results-mode-badge'),
  resultsCount: document.getElementById('results-count'),
  statePanel: document.getElementById('state-panel'),
  resultsGrid: document.getElementById('results-grid'),

  btnRefreshStatus: document.getElementById('btn-refresh-status'),
  spCardState: document.getElementById('sp-card-state'),
  ytCardState: document.getElementById('yt-card-state'),
  spCardBody: document.getElementById('status-spotify-card'),
  ytCardBody: document.getElementById('status-youtube-card'),
  btnConnectSpotify: document.getElementById('btn-connect-spotify'),
  btnDisconnectSpotify: document.getElementById('btn-disconnect-spotify'),
  envOriginNote: document.getElementById('status-env-origin-note'),

  deckSummaryTitle: document.getElementById('deck-summary-title'),
  deckSummaryMeta: document.getElementById('deck-summary-meta'),
  btnToggleDeck: document.getElementById('btn-toggle-deck'),
  deckBody: document.getElementById('deck-body'),

  ytDeckStatus: document.getElementById('yt-deck-status'),
  ytEmptyState: document.getElementById('yt-empty-state'),
  ytPlayerHost: document.getElementById('yt-player-host'),
  ytControlsWrap: document.getElementById('yt-controls-wrap'),
  ytDeckTitle: document.getElementById('yt-deck-title'),
  ytDeckChannel: document.getElementById('yt-deck-channel'),
  ytTimeCurrent: document.getElementById('yt-time-current'),
  ytTimeTotal: document.getElementById('yt-time-total'),
  ytSeek: document.getElementById('yt-seek'),
  ytBtnPlay: document.getElementById('yt-btn-play'),
  ytBtnMute: document.getElementById('yt-btn-mute'),
  ytVolume: document.getElementById('yt-volume'),
  ytExternalLink: document.getElementById('yt-external-link'),
  ytDeckNotice: document.getElementById('yt-deck-notice'),

  spEmptyState: document.getElementById('sp-empty-state'),
  spEmbedWrap: document.getElementById('sp-embed-wrap'),
  spEmbedFrame: document.getElementById('sp-embed-frame'),
  spDeckTitle: document.getElementById('sp-deck-title'),
  spDeckSubtitle: document.getElementById('sp-deck-subtitle'),
  spExternalLink: document.getElementById('sp-external-link'),
  spBtnClear: document.getElementById('sp-btn-clear'),

  demoModal: document.getElementById('demo-modal'),
  demoModalClose: document.getElementById('demo-modal-close'),
  demoModalArt: document.getElementById('demo-modal-art'),
  demoModalTitle: document.getElementById('demo-modal-title'),
  demoModalSubtitle: document.getElementById('demo-modal-subtitle'),
  demoModalMeta: document.getElementById('demo-modal-meta'),
  demoModalDesc: document.getElementById('demo-modal-desc'),
}

// ---------------------------------------------------------------------------
// Utilitas aman
// ---------------------------------------------------------------------------
function hashString(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h)
}

function formatDuration(ms) {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return null
  const totalSec = Math.floor(ms / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  if (h > 0)
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

function formatSeconds(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00'
  const total = Math.floor(sec)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

function createSvgNode(tag, attrs = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v))
  return node
}

function createArtworkSvg(seedStr, accentHint) {
  const seed = hashString(String(seedStr || 'nadaloka'))
  const palettes = [
    ['#E8DFCE', '#1D5B47', '#171614'],
    ['#EFE4D6', '#B5382A', '#171614'],
    ['#DCE0DC', '#1F3A5F', '#171614'],
    ['#EDE3CE', '#7B5427', '#171614'],
  ]
  let chosen = palettes[seed % palettes.length]
  if (accentHint === 'spotify') chosen = palettes[0]
  if (accentHint === 'youtube') chosen = palettes[1]

  const [bg, accent, ink] = chosen
  const variant = seed % 3
  const svg = createSvgNode('svg', {
    viewBox: '0 0 320 200',
    preserveAspectRatio: 'xMidYMid slice',
    'aria-hidden': 'true',
  })
  svg.appendChild(
    createSvgNode('rect', { x: 0, y: 0, width: 320, height: 200, fill: bg }),
  )

  if (variant === 0) {
    svg.appendChild(
      createSvgNode('circle', {
        cx: 112 + (seed % 70),
        cy: 100,
        r: 72,
        fill: accent,
        opacity: '0.92',
      }),
    )
    svg.appendChild(
      createSvgNode('circle', {
        cx: 112 + (seed % 70),
        cy: 100,
        r: 42,
        fill: 'none',
        stroke: bg,
        'stroke-width': 2,
      }),
    )
    svg.appendChild(
      createSvgNode('circle', {
        cx: 112 + (seed % 70),
        cy: 100,
        r: 12,
        fill: ink,
      }),
    )
    for (let x = 24; x < 300; x += 28) {
      svg.appendChild(
        createSvgNode('line', {
          x1: x,
          y1: 0,
          x2: x,
          y2: 200,
          stroke: ink,
          'stroke-width': 0.8,
          opacity: '0.18',
        }),
      )
    }
  } else if (variant === 1) {
    for (let i = 0; i < 12; i += 1) {
      const h = 36 + (((seed >> (i % 8)) + i * 29) % 128)
      const fill = i % 4 === 0 ? accent : ink
      svg.appendChild(
        createSvgNode('rect', {
          x: 24 + i * 23,
          y: 182 - h,
          width: 14,
          height: h,
          fill,
          opacity: i % 4 === 0 ? '0.92' : '0.82',
        }),
      )
    }
  } else {
    svg.appendChild(
      createSvgNode('rect', {
        x: 0,
        y: 120,
        width: 320,
        height: 80,
        fill: ink,
        opacity: '0.08',
      }),
    )
    for (let r = 28; r <= 124; r += 24) {
      svg.appendChild(
        createSvgNode('circle', {
          cx: 160,
          cy: 164,
          r,
          fill: 'none',
          stroke: r === 76 ? accent : ink,
          'stroke-width': r === 76 ? 8 : 1.5,
          opacity: r === 76 ? '0.9' : '0.5',
        }),
      )
    }
  }
  return svg
}

function showToast(message, tone = 'info') {
  const toast = document.createElement('div')
  toast.className = 'toast'
  toast.dataset.tone = tone
  toast.textContent = message
  el.toastRegion.appendChild(toast)
  window.setTimeout(() => {
    toast.style.opacity = '0'
    window.setTimeout(() => toast.remove(), 260)
  }, 4200)
}

function safeHref(urlStr, allowedHosts) {
  if (typeof urlStr !== 'string') return null
  try {
    const u = new URL(urlStr)
    if (u.protocol !== 'https:' || !allowedHosts.includes(u.hostname))
      return null
    return u.toString()
  } catch {
    return null
  }
}

function setText(node, text) {
  if (node) node.textContent = text
}

function clearElement(node) {
  while (node.firstChild) node.removeChild(node.firstChild)
}

async function copyText(value, successMsg) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value)
      showToast(successMsg)
      return
    }
  } catch {
    // lanjut ke fallback textarea
  }
  showToast(`Salin manual: ${value}`)
}

// ---------------------------------------------------------------------------
// Deteksi offline / online
// ---------------------------------------------------------------------------
function updateOfflineUI() {
  state.online = navigator.onLine
  el.offlineBanner.hidden = state.online
}

window.addEventListener('online', () => {
  updateOfflineUI()
  showToast('Koneksi internet kembali tersedia.')
  fetchStatus()
})

window.addEventListener('offline', () => {
  updateOfflineUI()
  showToast(
    'Anda sedang offline. Mode Demo Lokal tetap dapat digunakan.',
    'error',
  )
})

// ---------------------------------------------------------------------------
// Status koneksi resmi
// ---------------------------------------------------------------------------
function handleAuthQueryNotice() {
  const params = new URLSearchParams(window.location.search)
  const authStatus = params.get('spotify')
  const authError = params.get('authError')
  if (!authStatus && !authError) return

  if (authStatus === 'connected') {
    showToast('Akun Spotify berhasil dihubungkan melalui OAuth resmi.')
    setSource('spotify', false)
  } else if (authError) {
    const messages = {
      spotify_not_configured:
        'Kredensial Spotify atau SESSION_SECRET belum diatur di server.',
      access_denied: 'Izin otorisasi Spotify dibatalkan oleh pengguna.',
      state_mismatch:
        'Validasi CSRF state OAuth gagal. Mulai ulang login dari domain utama aplikasi.',
      missing_code: 'Kode otorisasi dari Spotify tidak diterima.',
      token_exchange_failed:
        'Penukaran token Spotify gagal. Periksa Client Secret dan Redirect URI.',
      oauth_error: 'Terjadi gangguan pada alur otorisasi Spotify.',
    }
    showToast(
      messages[authError] || 'Otorisasi Spotify tidak berhasil diselesaikan.',
      'error',
    )
  }
  window.history.replaceState({}, '', window.location.pathname)
}

function appendCopyRedirectButton(container, redirectUri) {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'btn btn-quiet btn-sm'
  btn.textContent = 'Salin Redirect URI'
  btn.addEventListener('click', () =>
    copyText(redirectUri, 'Redirect URI berhasil disalin.'),
  )
  container.appendChild(btn)
}

function renderStatusUI() {
  const data = state.status
  if (!data) return

  const sp = data.spotify
  const yt = data.youtube

  if (el.envOriginNote) {
    const modeLabel =
      data.runtime === 'vercel' ? 'Vercel Serverless' : 'Lokal Express'
    setText(
      el.envOriginNote,
      `Runtime aktif: ${modeLabel} · Origin server: ${data.appOrigin}`,
    )
  }

  if (!sp.configured) {
    el.navSpotify.dataset.state = 'off'
    setText(el.navSpotify.lastElementChild, 'SP: Belum Diatur')
    setText(el.heroLedgerSp, 'Belum diatur')
  } else if (sp.tokenExpired) {
    el.navSpotify.dataset.state = 'warn'
    setText(el.navSpotify.lastElementChild, 'SP: Kedaluwarsa')
    setText(el.heroLedgerSp, 'Token kedaluwarsa')
  } // Header status chip Spotify
  if (sp.connected) {
    el.navSpotify.dataset.state = 'ok'
    setText(el.navSpotify.lastElementChild, 'SP: Terhubung')
    setText(el.heroLedgerSp, 'Terhubung (OAuth)')
  } else if (sp.publicSearchReady) {
    el.navSpotify.dataset.state = 'ok'
    setText(el.navSpotify.lastElementChild, 'SP: Publik')
    setText(el.heroLedgerSp, 'Katalog publik aktif')
  } else if (sp.tokenExpired) {
    el.navSpotify.dataset.state = 'warn'
    setText(el.navSpotify.lastElementChild, 'SP: Kedaluwarsa')
    setText(el.heroLedgerSp, 'Token kedaluwarsa')
  } else if (sp.oauthConfigured) {
    el.navSpotify.dataset.state = 'warn'
    setText(el.navSpotify.lastElementChild, 'SP: Perlu Masuk')
    setText(el.heroLedgerSp, 'Siap OAuth')
  } else {
    el.navSpotify.dataset.state = 'off'
    setText(el.navSpotify.lastElementChild, 'SP: Belum Diatur')
    setText(el.heroLedgerSp, 'Belum diatur')
  }

  if (!yt.configured) {
    el.navYouTube.dataset.state = 'off'
    setText(el.navYouTube.lastElementChild, 'YT: Belum Diatur')
    setText(el.heroLedgerYt, 'Belum diatur')
  } else {
    el.navYouTube.dataset.state = 'ok'
    setText(el.navYouTube.lastElementChild, 'YT: Siap')
    setText(el.heroLedgerYt, 'Siap (API Key)')
  }

  // Kartu Status Spotify
  clearElement(el.spCardBody)
  el.btnConnectSpotify.hidden = true
  el.btnDisconnectSpotify.hidden = true

  if (sp.connected) {
    setText(el.spCardState, 'TERHUBUNG (OAUTH)')
    const profile = sp.profile || {}
    const tier =
      profile.product === 'premium'
        ? 'Premium'
        : profile.product === 'free'
          ? 'Free'
          : 'Tidak diketahui'
    const p = document.createElement('p')
    p.textContent = `Terhubung sebagai ${profile.displayName || 'Pengguna Spotify'} (paket: ${tier}${profile.country ? `, wilayah: ${profile.country}` : ''}).`
    const p2 = document.createElement('p')
    p2.textContent = `Scope aktif: ${sp.scopes.join(', ')}. Token disimpan terenkripsi di cookie HttpOnly; pemutaran memakai Embed resmi atau tautan aplikasi Spotify.`
    el.spCardBody.append(p, p2)
    el.btnDisconnectSpotify.hidden = false
  } else if (sp.publicSearchReady) {
    setText(
      el.spCardState,
      sp.tokenExpired ? 'PUBLIK (OAUTH KEDALUWARSA)' : 'PUBLIK SIAP',
    )
    const p = document.createElement('p')
    p.textContent = `Pencarian katalog publik aktif melalui Client Credentials Flow di sisi server${sp.market ? ` (wilayah: ${sp.market})` : ''} — pengunjung dapat langsung mencari tanpa login.`
    el.spCardBody.appendChild(p)
    if (sp.tokenExpired) {
      const pExp = document.createElement('p')
      pExp.textContent =
        'Sesi OAuth pribadi Anda sebelumnya telah berakhir. Pencarian publik tetap berjalan, atau hubungkan ulang untuk memakai profil akun Anda.'
      el.spCardBody.appendChild(pExp)
    }
    if (sp.oauthConfigured) {
      const pOpt = document.createElement('p')
      pOpt.textContent =
        'Opsional: login OAuth tersedia untuk menampilkan nama akun, wilayah, dan status paket Spotify Anda.'
      el.spCardBody.appendChild(pOpt)
      el.btnConnectSpotify.hidden = false
      setText(
        el.btnConnectSpotify,
        sp.tokenExpired
          ? 'Hubungkan Ulang Spotify'
          : 'Hubungkan Spotify (Opsional)',
      )
    }
  } else if (!sp.oauthConfigured) {
    setText(el.spCardState, 'BELUM DIKONFIGURASI')
    const p = document.createElement('p')
    p.textContent =
      'Isi SPOTIFY_CLIENT_ID & SPOTIFY_CLIENT_SECRET untuk mode publik, atau lengkapi SESSION_SECRET & Redirect URI untuk OAuth.'
    const kv = document.createElement('div')
    kv.className = 'status-kv'
    kv.textContent = `Variabel kosong (OAuth): ${(sp.oauthMissingEnv || sp.missingEnv).join(', ')}\nRedirect URI diharapkan: ${sp.redirectUri}`
    el.spCardBody.append(p, kv)
    appendCopyRedirectButton(el.spCardBody, sp.redirectUri)
  } else if (sp.tokenExpired) {
    setText(el.spCardState, 'TOKEN KEDALUWARSA')
    const p = document.createElement('p')
    p.textContent =
      'Sesi Spotify berakhir atau izin dicabut. Hubungkan ulang akun Anda untuk mencari kembali.'
    el.spCardBody.appendChild(p)
    el.btnConnectSpotify.hidden = false
    setText(el.btnConnectSpotify, 'Hubungkan Ulang Spotify')
  } else {
    setText(el.spCardState, 'SIAP OAUTH')
    const p = document.createElement('p')
    p.textContent =
      'Mode pencarian publik dinonaktifkan. Hubungkan akun Spotify Anda lewat alur OAuth resmi untuk mengaktifkan pencarian katalog.'
    const kv = document.createElement('div')
    kv.className = 'status-kv'
    kv.textContent = `Redirect URI: ${sp.redirectUri}\nScope minimal: ${sp.scopes.join(', ')}`
    el.spCardBody.append(p, kv)
    appendCopyRedirectButton(el.spCardBody, sp.redirectUri)
    el.btnConnectSpotify.hidden = false
    setText(el.btnConnectSpotify, 'Hubungkan Spotify')
  }

  // Kartu Status YouTube
  clearElement(el.ytCardBody)
  if (!yt.configured) {
    setText(el.ytCardState, 'BELUM DIKONFIGURASI')
    const p = document.createElement('p')
    p.textContent =
      'Tambahkan kunci YouTube Data API v3 pada .env (lokal) atau Vercel Environment Variables agar pencarian video musik aktif.'
    const kv = document.createElement('div')
    kv.className = 'status-kv'
    kv.textContent = `Variabel kosong: ${yt.missingEnv.join(', ')}`
    el.ytCardBody.append(p, kv)
  } else {
    setText(el.ytCardState, 'SIAP DIGUNAKAN')
    const p = document.createElement('p')
    p.textContent =
      'Kunci API tersimpan di sisi backend dan tidak pernah dikirim ke browser. Hasil disaring ke video yang mengizinkan embed agar dapat diputar di Dek A (YouTube IFrame Player API).'
    const p2 = document.createElement('p')
    p2.textContent =
      'Catatan: API ini mengakses katalog video publik YouTube, bukan fitur pribadi YouTube Music. Setiap pencarian search.list memakai kuota harian Google Cloud Anda.'
    el.ytCardBody.append(p, p2)
  }
}

async function fetchStatus() {
  if (!state.online) return
  try {
    const res = await fetch('/api/status', {
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    state.status = await res.json()
    renderStatusUI()
  } catch {
    setText(el.heroLedgerSp, 'Backend tidak terjangkau')
    setText(el.heroLedgerYt, 'Backend tidak terjangkau')
    el.navSpotify.dataset.state = 'off'
    el.navYouTube.dataset.state = 'off'
    setText(el.navSpotify.lastElementChild, 'SP: Error')
    setText(el.navYouTube.lastElementChild, 'YT: Error')
  }
}

async function disconnectSpotify() {
  try {
    const res = await fetch('/auth/spotify/logout', {
      method: 'POST',
      headers: { 'X-Requested-With': 'Nadaloka' },
    })
    if (!res.ok) throw new Error('Logout gagal')
    showToast('Sesi Spotify telah diputuskan.')
    clearSpotifyEmbed()
    await fetchStatus()
    if (state.source === 'spotify') showSourceReadinessState()
  } catch {
    showToast('Gagal memutuskan sesi Spotify.', 'error')
  }
}

// ---------------------------------------------------------------------------
// State Panel & Skeleton Rendering
// ---------------------------------------------------------------------------
function hideStatePanel() {
  el.statePanel.hidden = true
  clearElement(el.statePanel)
}

function showStatePanel({
  tone = 'info',
  title,
  message,
  envVars = [],
  actions = [],
}) {
  clearElement(el.resultsGrid)
  clearElement(el.statePanel)
  el.statePanel.dataset.tone = tone

  const h4 = document.createElement('h4')
  h4.textContent = title
  const p = document.createElement('p')
  p.textContent = message
  el.statePanel.append(h4, p)

  if (envVars.length > 0) {
    const wrap = document.createElement('div')
    wrap.className = 'state-env-list'
    for (const v of envVars) {
      const code = document.createElement('code')
      code.textContent = v
      wrap.appendChild(code)
    }
    el.statePanel.appendChild(wrap)
  }

  if (actions.length > 0) {
    const act = document.createElement('div')
    act.className = 'state-actions'
    for (const a of actions) {
      if (a.href) {
        const link = document.createElement('a')
        link.className = a.primary
          ? 'btn btn-primary btn-sm'
          : 'btn btn-quiet btn-sm'
        link.href = a.href
        link.textContent = a.label
        act.appendChild(link)
      } else {
        const btn = document.createElement('button')
        btn.type = 'button'
        btn.className = a.primary
          ? 'btn btn-primary btn-sm'
          : 'btn btn-quiet btn-sm'
        btn.textContent = a.label
        btn.addEventListener('click', a.onClick)
        act.appendChild(btn)
      }
    }
    el.statePanel.appendChild(act)
  }

  el.statePanel.hidden = false
  setText(el.resultsCount, '0 entri')
}

function renderSkeletons() {
  hideStatePanel()
  clearElement(el.resultsGrid)
  el.resultsRegion.setAttribute('aria-busy', 'true')
  for (let i = 0; i < 6; i += 1) {
    const card = document.createElement('div')
    card.className = 'skeleton-card'
    card.setAttribute('aria-hidden', 'true')
    const media = document.createElement('div')
    media.className = 'skeleton-block skeleton-media'
    const l1 = document.createElement('div')
    l1.className = 'skeleton-block skeleton-line'
    const l2 = document.createElement('div')
    l2.className = 'skeleton-block skeleton-line short'
    card.append(media, l1, l2)
    el.resultsGrid.appendChild(card)
  }
}

// ---------------------------------------------------------------------------
// Kartu Hasil & Rendering Demo Lokal
// ---------------------------------------------------------------------------
function updateResultsHeader(heading, badgeText, badgeClass, count) {
  setText(el.resultsHeading, heading)
  setText(el.resultsModeBadge, badgeText)
  el.resultsModeBadge.className = `source-badge ${badgeClass}`
  setText(el.resultsCount, `${count} entri`)
}

function createMediaElement(item, index) {
  const wrap = document.createElement('div')
  wrap.className = 'card-media'
  if (item.imageUrl) {
    const img = document.createElement('img')
    img.src = item.imageUrl
    img.alt = `Sampul ${item.title}`
    img.loading = index === 0 ? 'eager' : 'lazy'
    img.addEventListener('error', () => {
      img.replaceWith(
        createArtworkSvg(
          item.id + item.title,
          item.source === 'demo' ? item.simulatedProvider : item.source,
        ),
      )
    })
    wrap.appendChild(img)
  } else {
    wrap.appendChild(
      createArtworkSvg(
        item.id + item.title,
        item.source === 'demo' ? item.simulatedProvider : item.source,
      ),
    )
  }

  const idxBadge = document.createElement('span')
  idxBadge.className = 'card-index'
  idxBadge.textContent = String(index + 1).padStart(2, '0')
  wrap.appendChild(idxBadge)
  return wrap
}

function renderResults(items, mode) {
  hideStatePanel()
  clearElement(el.resultsGrid)
  el.resultsRegion.setAttribute('aria-busy', 'false')

  if (!items || items.length === 0) {
    setText(el.resultsCount, '0 entri')
    showStatePanel({
      tone: 'info',
      title: 'Tidak ada hasil yang cocok',
      message:
        mode === 'demo'
          ? 'Coba kosongkan kolom pencarian atau gunakan kata kunci lain seperti Jazz, Ambient, atau Nusantara.'
          : 'Coba ubah ejaan kata kunci, gunakan istilah lebih umum, atau periksa filter tipe konten.',
      actions:
        mode === 'demo'
          ? [
              {
                label: 'Tampilkan Semua Demo',
                primary: true,
                onClick: () => {
                  el.searchInput.value = ''
                  el.filterDemoSource.value = 'all'
                  renderDemoResults('')
                },
              },
            ]
          : [
              {
                label: 'Buka Demo Lokal',
                primary: false,
                onClick: () => setSource('demo', true),
              },
            ],
    })
    return
  }

  setText(el.resultsCount, `${items.length} entri`)

  items.forEach((item, index) => {
    const card = document.createElement('article')
    card.className = index === 0 ? 'result-card is-featured' : 'result-card'
    card.appendChild(createMediaElement(item, index))

    const body = document.createElement('div')
    body.className = 'card-body'

    const topRow = document.createElement('div')
    topRow.className = 'card-top-row'
    const badge = document.createElement('span')
    if (item.source === 'spotify') {
      badge.className = 'source-badge badge-spotify'
      badge.textContent = `SPOTIFY · ${item.kind.toUpperCase()}`
    } else if (item.source === 'youtube') {
      badge.className = 'source-badge badge-youtube'
      badge.textContent =
        item.embeddable === false ? 'YOUTUBE · NON-EMBED' : 'YOUTUBE · VIDEO'
    } else {
      badge.className = 'source-badge badge-demo'
      badge.textContent = `DEMO · ${(item.simulatedProvider || 'lokal').toUpperCase()}`
    }
    topRow.appendChild(badge)

    const durText = formatDuration(item.durationMs)
    if (durText) {
      const dur = document.createElement('span')
      dur.className = 'card-duration'
      dur.textContent = durText
      topRow.appendChild(dur)
    }

    const title = document.createElement('h4')
    title.className = 'card-title'
    title.textContent = item.title
    if (item.explicit === true) {
      const exp = document.createElement('span')
      exp.className = 'explicit-tag'
      exp.title = 'Konten eksplisit menurut metadata Spotify'
      exp.textContent = 'E'
      title.appendChild(exp)
    }

    const subtitle = document.createElement('p')
    subtitle.className = 'card-subtitle'
    subtitle.textContent = item.subtitle

    const meta = document.createElement('p')
    meta.className = 'card-meta'
    meta.textContent = item.meta || ''

    const actions = document.createElement('div')
    actions.className = 'card-actions'

    if (item.source === 'youtube') {
      if (item.capabilities && item.capabilities.iframePlayer) {
        const playBtn = document.createElement('button')
        playBtn.type = 'button'
        playBtn.className = 'btn btn-primary btn-sm'
        playBtn.textContent = 'Putar via YouTube'
        playBtn.addEventListener('click', () => loadYouTubeDeck(item))
        actions.appendChild(playBtn)
      }
      const extUrl = safeHref(item.externalUrl, ['www.youtube.com', 'youtu.be'])
      if (extUrl) {
        const link = document.createElement('a')
        link.className = 'btn btn-quiet btn-sm'
        link.href = extUrl
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
        link.textContent = 'Tonton di YouTube ↗'
        actions.appendChild(link)
      }
    } else if (item.source === 'spotify') {
      if (item.capabilities && item.capabilities.embed && item.embedUrl) {
        const embedBtn = document.createElement('button')
        embedBtn.type = 'button'
        embedBtn.className = 'btn btn-primary btn-sm'
        embedBtn.textContent = 'Pratinjau Embed'
        embedBtn.addEventListener('click', () => loadSpotifyEmbedDeck(item))
        actions.appendChild(embedBtn)
      }
      const extUrl = safeHref(item.externalUrl, ['open.spotify.com'])
      if (extUrl) {
        const link = document.createElement('a')
        link.className = 'btn btn-quiet btn-sm'
        link.href = extUrl
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
        link.textContent = 'Buka di Spotify ↗'
        actions.appendChild(link)
      }
    } else {
      const infoBtn = document.createElement('button')
      infoBtn.type = 'button'
      infoBtn.className = 'btn btn-quiet btn-sm'
      infoBtn.textContent = 'Info Sampel Lokal'
      infoBtn.addEventListener('click', () => openDemoModal(item))
      actions.appendChild(infoBtn)
    }

    body.append(topRow, title, subtitle, meta, actions)
    card.appendChild(body)
    el.resultsGrid.appendChild(card)
  })
}

function renderDemoResults(query) {
  const providerFilter = el.filterDemoSource.value
  const q = (query || '').trim().toLowerCase()

  const filtered = DEMO_ITEMS.filter((item) => {
    if (providerFilter !== 'all' && item.simulatedProvider !== providerFilter)
      return false
    if (!q) return true
    const hay =
      `${item.title} ${item.subtitle} ${item.meta} ${item.description}`.toLowerCase()
    return hay.includes(q)
  })

  updateResultsHeader(
    q ? `Sampel Demo untuk “${query}”` : 'Kurasi Contoh Lokal',
    'DATA DEMO LOKAL',
    'badge-demo',
    filtered.length,
  )
  renderResults(filtered, 'demo')
}

// ---------------------------------------------------------------------------
// Dialog Info Sampel Demo
// ---------------------------------------------------------------------------
function openDemoModal(item) {
  clearElement(el.demoModalArt)
  el.demoModalArt.appendChild(
    createArtworkSvg(item.id + item.title, item.simulatedProvider),
  )
  setText(el.demoModalTitle, item.title)
  setText(el.demoModalSubtitle, item.subtitle)
  const dur = formatDuration(item.durationMs)
  setText(el.demoModalMeta, [item.meta, dur].filter(Boolean).join(' · '))
  setText(el.demoModalDesc, item.description || '')
  if (typeof el.demoModal.showModal === 'function') {
    el.demoModal.showModal()
  } else {
    el.demoModal.setAttribute('open', '')
  }
}

// ---------------------------------------------------------------------------
// Pengalihan Sumber & Validasi Pencarian
// ---------------------------------------------------------------------------
function setSource(nextSource, triggerView = true) {
  state.source = nextSource
  el.searchError.hidden = true

  for (const tab of el.tabs) {
    const active = tab.dataset.source === nextSource
    tab.setAttribute('aria-selected', active ? 'true' : 'false')
  }

  el.demoFilterWrap.hidden = nextSource !== 'demo'
  el.spotifyFilterWrap.hidden = nextSource !== 'spotify'
  el.youtubeFilterWrap.hidden = nextSource !== 'youtube'

  if (nextSource === 'demo') {
    el.searchInput.placeholder =
      'Saring contoh lokal (mis. Jazz, Ambient, Nusantara)…'
    if (triggerView) renderDemoResults(el.searchInput.value)
  } else if (nextSource === 'spotify') {
    el.searchInput.placeholder =
      'Cari katalog resmi Spotify (minimal 2 karakter)…'
    if (triggerView) showSourceReadinessState()
  } else {
    el.searchInput.placeholder =
      'Cari video musik di YouTube Data API (minimal 2 karakter)…'
    if (triggerView) showSourceReadinessState()
  }
}

function showSourceReadinessState() {
  if (!state.online) {
    updateResultsHeader('Layanan Langsung Offline', 'OFFLINE', 'badge-demo', 0)
    showStatePanel({
      tone: 'error',
      title: 'Anda sedang offline',
      message:
        'Pencarian langsung tidak dapat dijalankan tanpa koneksi internet.',
      actions: [
        {
          label: 'Kembali ke Demo Lokal',
          primary: true,
          onClick: () => setSource('demo', true),
        },
      ],
    })
    return
  }

  if (state.source === 'spotify') {
    const sp = state.status && state.status.spotify
    if (sp && sp.connected) {
      updateResultsHeader(
        'Pencarian Spotify Web API',
        'SPOTIFY · OAUTH',
        'badge-spotify',
        0,
      )
      showStatePanel({
        tone: 'info',
        title: 'Siap mencari di Spotify Web API (OAuth)',
        message:
          'Ketik minimal 2 karakter atau klik salah satu saran kata kunci di atas.',
      })
      return
    }
    if (sp && sp.publicSearchReady) {
      updateResultsHeader(
        'Pencarian Spotify Web API',
        'SPOTIFY · PUBLIK',
        'badge-spotify',
        0,
      )
      showStatePanel({
        tone: 'info',
        title: 'Siap mencari katalog publik Spotify',
        message:
          'Berjalan via Client Credentials Flow di server tanpa mewajibkan login. Ketik minimal 2 karakter untuk mulai mencari.',
        actions: sp.oauthConfigured
          ? [
              {
                label: sp.tokenExpired
                  ? 'Hubungkan Ulang OAuth'
                  : 'Login OAuth (Opsional)',
                primary: false,
                href: '/auth/spotify/login',
              },
            ]
          : [],
      })
      return
    }
    updateResultsHeader(
      'Pencarian Spotify Web API',
      'SPOTIFY API',
      'badge-spotify',
      0,
    )
    if (sp && !sp.oauthConfigured) {
      showStatePanel({
        tone: 'warn',
        title: 'Integrasi Spotify belum dikonfigurasi',
        message:
          'Isi variabel lingkungan berikut di .env atau Vercel Environment Variables lalu lakukan redeploy.',
        envVars: sp.credentialsMissingEnv || sp.missingEnv,
        actions: [
          {
            label: 'Lihat Contoh Demo Lokal',
            primary: false,
            onClick: () => setSource('demo', true),
          },
        ],
      })
      return
    }
    if (sp && sp.tokenExpired) {
      showStatePanel({
        tone: 'warn',
        title: 'Token Spotify telah kedaluwarsa',
        message:
          'Hubungkan kembali akun Spotify Anda melalui OAuth resmi untuk melanjutkan pencarian.',
        actions: [
          {
            label: 'Hubungkan Ulang Spotify',
            primary: true,
            href: '/auth/spotify/login',
          },
        ],
      })
      return
    }
    showStatePanel({
      tone: 'info',
      title: 'Hubungkan akun Spotify terlebih dahulu',
      message:
        'Mode pencarian publik dinonaktifkan. Pencarian Spotify Web API memerlukan sesi OAuth backend.',
      actions: [
        {
          label: 'Hubungkan Spotify',
          primary: true,
          href: '/auth/spotify/login',
        },
        {
          label: 'Lihat Demo Lokal',
          primary: false,
          onClick: () => setSource('demo', true),
        },
      ],
    })
    return
  }

  updateResultsHeader(
    'Pencarian YouTube Data API',
    'YOUTUBE API',
    'badge-youtube',
    0,
  )
  const yt = state.status && state.status.youtube
  if (yt && !yt.configured) {
    showStatePanel({
      tone: 'warn',
      title: 'Kunci YouTube Data API belum diatur',
      message:
        'Tambahkan kunci API resmi YouTube Data API v3 pada .env atau Vercel Environment Variables lalu lakukan redeploy.',
      envVars: yt.missingEnv,
      actions: [
        {
          label: 'Lihat Contoh Demo Lokal',
          primary: false,
          onClick: () => setSource('demo', true),
        },
      ],
    })
    return
  }
  showStatePanel({
    tone: 'info',
    title: 'Siap mencari video musik di YouTube',
    message:
      'Hasil disaring ke video yang mengizinkan embed agar dapat diputar lewat YouTube IFrame Player API.',
  })
}

function showSearchValidationError(msg) {
  el.searchError.textContent = msg
  el.searchError.hidden = false
  el.searchInput.focus()
}

async function runSearch(rawQuery) {
  el.searchError.hidden = true
  const query = String(rawQuery || '').trim()

  if (state.source === 'demo') {
    renderDemoResults(query)
    return
  }

  if (!state.online) {
    showSourceReadinessState()
    return
  }

  if (query.length < 2) {
    showSearchValidationError(
      'Masukkan minimal 2 karakter untuk mencari di API resmi.',
    )
    return
  }
  if (query.length > 100) {
    showSearchValidationError('Kata kunci maksimal 100 karakter.')
    return
  }

  state.lastQuery = query
  state.isLoading = true
  el.searchSubmit.disabled = true
  renderSkeletons()

  try {
    let url = ''
    if (state.source === 'spotify') {
      const type = el.filterSpotifyType.value
      url = `/api/spotify/search?q=${encodeURIComponent(query)}&type=${encodeURIComponent(type)}`
      updateResultsHeader(
        `Hasil Spotify: “${query}”`,
        'SPOTIFY API',
        'badge-spotify',
        0,
      )
    } else {
      const musicOnly = el.filterYouTubeMusic.checked ? '1' : '0'
      url = `/api/youtube/search?q=${encodeURIComponent(query)}&musicOnly=${musicOnly}`
      updateResultsHeader(
        `Hasil YouTube: “${query}”`,
        'YOUTUBE API',
        'badge-youtube',
        0,
      )
    }

    const res = await fetch(url, { headers: { Accept: 'application/json' } })
    const data = await res.json().catch(() => null)

    if (!res.ok) {
      handleApiError((data && data.error) || {}, res.status)
      return
    }

    renderResults((data && data.items) || [], state.source)
  } catch {
    el.resultsRegion.setAttribute('aria-busy', 'false')
    showStatePanel({
      tone: 'error',
      title: 'Gagal menghubungi server backend',
      message:
        'Pastikan server lokal berjalan (F5 / node server.js) atau deployment Vercel aktif dan perangkat terhubung ke internet.',
      actions: [
        { label: 'Coba Lagi', primary: true, onClick: () => runSearch(query) },
        {
          label: 'Buka Demo Lokal',
          primary: false,
          onClick: () => setSource('demo', true),
        },
      ],
    })
  } finally {
    state.isLoading = false
    el.searchSubmit.disabled = false
  }
}

function handleApiError(err, httpStatus) {
  el.resultsRegion.setAttribute('aria-busy', 'false')
  const code = err.code || ''
  const message = err.message || `Permintaan API gagal (HTTP ${httpStatus}).`

  if (code === 'SPOTIFY_NOT_CONFIGURED' || code === 'YOUTUBE_NOT_CONFIGURED') {
    showStatePanel({
      tone: 'warn',
      title: 'Kredensial API belum dikonfigurasi',
      message,
      envVars: Array.isArray(err.missingEnv) ? err.missingEnv : [],
      actions: [
        {
          label: 'Lihat Demo Lokal',
          primary: false,
          onClick: () => setSource('demo', true),
        },
      ],
    })
    return
  }

  if (code === 'SPOTIFY_NOT_CONNECTED' || code === 'SPOTIFY_TOKEN_EXPIRED') {
    fetchStatus()
    showStatePanel({
      tone: 'warn',
      title:
        code === 'SPOTIFY_TOKEN_EXPIRED'
          ? 'Token Spotify kedaluwarsa'
          : 'Spotify belum terhubung',
      message,
      actions: [
        {
          label: 'Hubungkan Spotify',
          primary: true,
          href: '/auth/spotify/login',
        },
      ],
    })
    return
  }

  showStatePanel({
    tone: 'error',
    title: 'Terjadi kesalahan API',
    message,
    actions: [
      {
        label: 'Coba Lagi',
        primary: true,
        onClick: () => runSearch(state.lastQuery || el.searchInput.value),
      },
      {
        label: 'Buka Demo Lokal',
        primary: false,
        onClick: () => setSource('demo', true),
      },
    ],
  })
}

// ---------------------------------------------------------------------------
// Konsol Dua Dek Terpisah (YouTube IFrame API & Spotify Embed)
// ---------------------------------------------------------------------------
function setDeckExpanded(expanded) {
  el.deckBody.hidden = !expanded
  el.btnToggleDeck.setAttribute('aria-expanded', expanded ? 'true' : 'false')
  setText(el.btnToggleDeck, expanded ? 'Tutup Dek' : 'Buka Dek')
}

function updateDeckSummary(title, meta) {
  setText(el.deckSummaryTitle, title)
  setText(el.deckSummaryMeta, meta)
}

function pauseYouTubeIfActive() {
  if (
    state.ytPlayer &&
    state.ytPlayerReady &&
    typeof state.ytPlayer.pauseVideo === 'function'
  ) {
    try {
      state.ytPlayer.pauseVideo()
    } catch {
      // abaikan bila iframe belum siap
    }
  }
}

function clearSpotifyEmbed() {
  el.spEmbedFrame.src = 'about:blank'
  el.spEmbedWrap.hidden = true
  el.spEmptyState.hidden = false
  el.spBtnClear.hidden = true
  if (state.activeDeckMode === 'spotify') {
    state.activeDeckMode = null
    updateDeckSummary(
      'Siaga — belum ada pemutar aktif',
      'YouTube IFrame & Spotify Embed beroperasi terpisah',
    )
  }
}

function loadSpotifyEmbedDeck(item) {
  if (!item || !item.embedUrl) return
  const safeEmbed = safeHref(item.embedUrl, ['open.spotify.com'])
  if (!safeEmbed) {
    showToast('URL embed Spotify tidak valid.', 'error')
    return
  }

  pauseYouTubeIfActive()
  state.activeDeckMode = 'spotify'
  el.spEmptyState.hidden = true
  el.spEmbedWrap.hidden = false
  el.spBtnClear.hidden = false
  el.spEmbedFrame.src = safeEmbed

  setText(el.spDeckTitle, item.title)
  setText(el.spDeckSubtitle, item.subtitle)
  const extUrl = safeHref(item.externalUrl, ['open.spotify.com'])
  if (extUrl) {
    el.spExternalLink.href = extUrl
    el.spExternalLink.hidden = false
  } else {
    el.spExternalLink.hidden = true
  }

  setDeckExpanded(true)
  updateDeckSummary(
    `Spotify Embed: ${item.title}`,
    'Kontrol audio langsung berada di widget resmi Spotify',
  )
  showToast(
    'Wadah Spotify Embed dimuat. Dek YouTube dijeda agar audio tidak bertumpuk.',
  )
}

function ensureYouTubeIframeApi() {
  if (window.YT && typeof window.YT.Player === 'function') {
    state.ytApiReady = true
    return
  }
  if (state.ytApiLoading) return
  state.ytApiLoading = true

  if (document.getElementById('yt-iframe-api-script')) return
  const script = document.createElement('script')
  script.id = 'yt-iframe-api-script'
  script.src = 'https://www.youtube.com/iframe_api'
  script.async = true
  script.addEventListener('error', () => {
    state.ytApiLoading = false
    setText(el.ytDeckStatus, 'GAGAL MUAT')
    setText(
      el.ytDeckNotice,
      'Skrip YouTube IFrame API tidak dapat dimuat (offline atau diblokir). Gunakan tautan "Tonton di YouTube".',
    )
  })
  document.head.appendChild(script)
}

window.onYouTubeIframeAPIReady = function onYouTubeIframeAPIReady() {
  state.ytApiReady = true
  state.ytApiLoading = false
  if (state.pendingYouTubeItem) {
    createOrLoadYouTubePlayer(state.pendingYouTubeItem)
    state.pendingYouTubeItem = null
  }
}

function startYtPolling() {
  stopYtPolling()
  state.ytPollTimer = window.setInterval(() => {
    if (!state.ytPlayer || !state.ytPlayerReady || state.ytSeeking) return
    try {
      const current = state.ytPlayer.getCurrentTime() || 0
      const duration = state.ytPlayer.getDuration() || 0
      setText(el.ytTimeCurrent, formatSeconds(current))
      setText(el.ytTimeTotal, formatSeconds(duration))
      el.ytSeek.max = duration > 0 ? String(Math.floor(duration)) : '100'
      el.ytSeek.value = String(Math.floor(current))
    } catch {
      // abaikan error transient player
    }
  }, 600)
}

function stopYtPolling() {
  if (state.ytPollTimer) {
    window.clearInterval(state.ytPollTimer)
    state.ytPollTimer = null
  }
}

function updateYouTubeStateLabel(playerState) {
  const map = {
    [-1]: ['SIAP', 'Putar'],
    0: ['SELESAI', 'Putar Ulang'],
    1: ['MEMUTAR', 'Jeda'],
    2: ['DIJEDA', 'Putar'],
    3: ['MEMUAT', 'Jeda'],
    5: ['TERMUAT', 'Putar'],
  }
  const [label, btnLabel] = map[playerState] || ['SIAGA', 'Putar']
  setText(el.ytDeckStatus, label)
  setText(el.ytBtnPlay, btnLabel)
}

function createOrLoadYouTubePlayer(item) {
  if (state.ytPlayer && state.ytPlayerReady) {
    state.ytPlayer.loadVideoById(item.id)
    setText(el.ytDeckStatus, 'MEMUAT')
    startYtPolling()
    return
  }

  state.ytPlayer = new window.YT.Player('yt-player-host', {
    host: 'https://www.youtube-nocookie.com',
    videoId: item.id,
    playerVars: {
      rel: 0,
      playsinline: 1,
      origin: window.location.origin,
    },
    events: {
      onReady: (event) => {
        state.ytPlayerReady = true
        const vol = Number.parseInt(el.ytVolume.value, 10)
        if (Number.isFinite(vol)) event.target.setVolume(vol)
        setText(el.ytDeckStatus, 'TERMUAT')
        startYtPolling()
      },
      onStateChange: (event) => {
        updateYouTubeStateLabel(event.data)
      },
      onError: (event) => {
        const codes = {
          2: 'Parameter ID video tidak valid.',
          5: 'Kesalahan pemutar HTML5 pada browser ini.',
          100: 'Video tidak ditemukan atau disetel pribadi.',
          101: 'Pemilik video tidak mengizinkan pemutaran di pemutar embed.',
          150: 'Pemilik video membatasi pemutaran embed di situs pihak ketiga.',
        }
        const msg =
          codes[event.data] ||
          `Pemutar YouTube melaporkan error (kode ${event.data}).`
        setText(el.ytDeckStatus, 'ERROR')
        setText(
          el.ytDeckNotice,
          `${msg} Gunakan tautan "Tonton di YouTube" untuk membuka langsung.`,
        )
      },
    },
  })
}

function loadYouTubeDeck(item) {
  if (!item || !/^[A-Za-z0-9_-]{11}$/.test(item.id)) {
    showToast('ID video YouTube tidak valid.', 'error')
    return
  }

  if (state.activeDeckMode === 'spotify') {
    clearSpotifyEmbed()
    showToast(
      'Wadah Spotify Embed dikosongkan agar audio tidak saling bertumpuk.',
    )
  }

  state.activeDeckMode = 'youtube'
  el.ytEmptyState.hidden = true
  el.ytPlayerHost.hidden = false
  el.ytControlsWrap.hidden = false
  setText(el.ytDeckTitle, item.title)
  setText(el.ytDeckChannel, item.subtitle)
  setText(el.ytDeckNotice, '')
  setText(el.ytDeckStatus, 'MEMUAT API')
  const extUrl = safeHref(item.externalUrl, ['www.youtube.com', 'youtu.be'])
  if (extUrl) {
    el.ytExternalLink.href = extUrl
    el.ytExternalLink.hidden = false
  }

  setDeckExpanded(true)
  updateDeckSummary(
    `YouTube: ${item.title}`,
    `${item.subtitle} · Pemutar resmi IFrame`,
  )

  if (state.ytApiReady && window.YT && typeof window.YT.Player === 'function') {
    createOrLoadYouTubePlayer(item)
  } else {
    state.pendingYouTubeItem = item
    ensureYouTubeIframeApi()
  }
}

// ---------------------------------------------------------------------------
// Pengikatan Event
// ---------------------------------------------------------------------------
function bindEvents() {
  el.btnJumpSearch.addEventListener('click', () => {
    document.getElementById('pencarian').scrollIntoView({ behavior: 'smooth' })
    el.searchInput.focus()
  })

  el.btnHeroDemo.addEventListener('click', () => {
    setSource('demo', true)
    document.getElementById('pencarian').scrollIntoView({ behavior: 'smooth' })
  })

  el.btnHeroConnect.addEventListener('click', () => {
    document
      .getElementById('status-batasan')
      .scrollIntoView({ behavior: 'smooth' })
  })

  for (const tab of el.tabs) {
    tab.addEventListener('click', () => setSource(tab.dataset.source, true))
  }

  el.searchForm.addEventListener('submit', (event) => {
    event.preventDefault()
    runSearch(el.searchInput.value)
  })

  el.filterDemoSource.addEventListener('change', () => {
    if (state.source === 'demo') renderDemoResults(el.searchInput.value)
  })

  el.quickChips.addEventListener('click', (event) => {
    const btn = event.target.closest('.chip-btn')
    if (!btn) return
    el.searchInput.value = btn.dataset.query || ''
    runSearch(el.searchInput.value)
  })

  el.btnRefreshStatus.addEventListener('click', fetchStatus)
  el.btnDisconnectSpotify.addEventListener('click', disconnectSpotify)

  el.btnToggleDeck.addEventListener('click', () => {
    const expanded = el.btnToggleDeck.getAttribute('aria-expanded') === 'true'
    setDeckExpanded(!expanded)
  })

  el.spBtnClear.addEventListener('click', clearSpotifyEmbed)

  el.ytBtnPlay.addEventListener('click', () => {
    if (!state.ytPlayer || !state.ytPlayerReady) return
    if (state.ytPlayer.getPlayerState() === 1) {
      state.ytPlayer.pauseVideo()
    } else {
      state.ytPlayer.playVideo()
    }
  })

  el.ytBtnMute.addEventListener('click', () => {
    if (!state.ytPlayer || !state.ytPlayerReady) return
    if (state.ytPlayer.isMuted()) {
      state.ytPlayer.unMute()
      setText(el.ytBtnMute, 'Bisukan')
    } else {
      state.ytPlayer.mute()
      setText(el.ytBtnMute, 'Bunyikan')
    }
  })

  el.ytVolume.addEventListener('input', () => {
    if (!state.ytPlayer || !state.ytPlayerReady) return
    const v = Number.parseInt(el.ytVolume.value, 10)
    if (Number.isFinite(v)) state.ytPlayer.setVolume(v)
  })

  el.ytSeek.addEventListener('input', () => {
    state.ytSeeking = true
    setText(el.ytTimeCurrent, formatSeconds(Number(el.ytSeek.value)))
  })

  el.ytSeek.addEventListener('change', () => {
    if (state.ytPlayer && state.ytPlayerReady) {
      state.ytPlayer.seekTo(Number(el.ytSeek.value), true)
    }
    state.ytSeeking = false
  })

  el.demoModalClose.addEventListener('click', () => {
    if (typeof el.demoModal.close === 'function') {
      el.demoModal.close()
    } else {
      el.demoModal.removeAttribute('open')
    }
  })

  el.demoModal.addEventListener('click', (event) => {
    if (
      event.target === el.demoModal &&
      typeof el.demoModal.close === 'function'
    ) {
      el.demoModal.close()
    }
  })
}

// ---------------------------------------------------------------------------
// Inisialisasi
// ---------------------------------------------------------------------------
function init() {
  el.heroArt.appendChild(createArtworkSvg('nadaloka-edition-01', 'youtube'))
  updateOfflineUI()
  bindEvents()
  setSource('demo', true)
  handleAuthQueryNotice()
  fetchStatus()
}

init()
