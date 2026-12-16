export interface YouTubeLink {
  videoId: string
  /** 주소에 시작 시각(t=)이 있으면 그 초 */
  start?: number
}

const ID = /^[A-Za-z0-9_-]{11}$/

function seconds(t: string | null): number | undefined {
  if (!t) return undefined
  if (/^\d+$/.test(t)) return Number(t)
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t)
  if (!m || !m[0]) return undefined
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0)
}

/** 유튜브 주소(또는 영상 ID)에서 영상 ID 를 꺼낸다. 유튜브 주소가 아니면 null. */
export function parseYouTube(input: string): YouTubeLink | null {
  const text = input.trim()
  if (ID.test(text)) return { videoId: text }
  let url: URL
  try { url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`) } catch { return null }
  const host = url.hostname.replace(/^(www|m|music)\./, '')
  let id: string | null = null
  if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0]
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const parts = url.pathname.split('/').filter(Boolean)
    if (parts[0] === 'watch') id = url.searchParams.get('v')
    else if (['shorts', 'embed', 'live', 'v'].includes(parts[0])) id = parts[1] ?? null
  }
  if (!id || !ID.test(id)) return null
  const start = seconds(url.searchParams.get('t') ?? url.searchParams.get('start'))
  return start === undefined ? { videoId: id } : { videoId: id, start }
}
