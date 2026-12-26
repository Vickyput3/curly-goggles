// Free, CORS-enabled iTunes Search API — legal 30-second song previews, no API key.

export const POPULAR_PRESETS = [
  { label: '💖 Date Night Hits', query: 'romantic pop love songs' },
  { label: '🔥 Chart Toppers', query: 'top 40 pop hits' },
  { label: '✨ Taylor Swift', query: 'Taylor Swift' },
  { label: '🌙 The Weeknd', query: 'The Weeknd' },
  { label: '💫 Billie Eilish', query: 'Billie Eilish' },
  { label: '🎧 SZA', query: 'SZA' },
  { label: '🥂 Dua Lipa', query: 'Dua Lipa' },
  { label: '💌 Ed Sheeran', query: 'Ed Sheeran' },
]

export async function searchSongs(query, signal) {
  const q = String(query || '').trim()
  if (!q) return []
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=song&limit=24&country=US`
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error('Could not reach the song catalog. Try again in a moment.')
  const data = await res.json()
  return (data.results || [])
    .filter((r) => r.previewUrl && r.trackName && r.artistName)
    .map((r) => ({
      id: String(r.trackId),
      title: r.trackName,
      artist: r.artistName,
      album: r.collectionName || '',
      artwork: (r.artworkUrl100 || '').replace('100x100bb', '300x300bb'),
      previewUrl: r.previewUrl,
      genre: r.primaryGenreName || 'Music',
    }))
}
