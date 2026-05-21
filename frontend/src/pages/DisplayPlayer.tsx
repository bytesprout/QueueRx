import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { format } from 'date-fns'
import { getDisplayPlayer } from '../lib/api/signage'
import type { DisplayPlayerData, PlaylistItem } from '../lib/api/signage'
import type { DisplayQueueEvent } from '../types'

const POLL_INTERVAL = 30_000
const HEARTBEAT_INTERVAL = 30_000

export default function DisplayPlayer() {
  const { id } = useParams<{ id: string }>()
  const [playerData, setPlayerData] = useState<DisplayPlayerData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(new Date())
  const [currentIndex, setCurrentIndex] = useState(0)
  const [calledTokens, setCalledTokens] = useState<DisplayQueueEvent[]>([])
  const videoRef = useRef<HTMLVideoElement>(null)
  const imageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Clock
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  // Fetch player data
  const fetchData = useCallback(async () => {
    if (!id) return
    try {
      const data = await getDisplayPlayer(id)
      setPlayerData(data)
      setError(null)
    } catch {
      setError('Display not found or unavailable')
    }
  }, [id])

  useEffect(() => {
    fetchData()
    const interval = setInterval(fetchData, POLL_INTERVAL)
    return () => clearInterval(interval)
  }, [fetchData])

  // Heartbeat
  useEffect(() => {
    if (!id) return
    const beat = () => fetch(`/api/v1/signage/displays/${id}/heartbeat`, { method: 'POST' }).catch(() => {})
    beat()
    const interval = setInterval(beat, HEARTBEAT_INTERVAL)
    return () => clearInterval(interval)
  }, [id])

  // SSE for queue tokens
  useEffect(() => {
    const es = new EventSource('/api/v1/display/queue-stream')
    es.onmessage = (event) => {
      try {
        const data: DisplayQueueEvent = JSON.parse(event.data)
        if (data.state === 'CALLED' || data.state === 'ACTIVE') {
          setCalledTokens((prev) => {
            const exists = prev.find((t) => t.tokenNumber === data.tokenNumber)
            if (exists) return prev.map((t) => t.tokenNumber === data.tokenNumber ? data : t)
            return [data, ...prev].slice(0, 4)
          })
        } else if (data.state === 'COMPLETED' || data.state === 'NO_SHOW') {
          setCalledTokens((prev) => prev.filter((t) => t.tokenNumber !== data.tokenNumber))
        }
      } catch {}
    }
    return () => es.close()
  }, [])

  // Determine playlist to play
  const playlist = playerData?.activeSchedule?.playlist ?? playerData?.currentPlaylist ?? null
  const items: PlaylistItem[] = playlist ? [...playlist.items].sort((a, b) => a.position - b.position) : []

  // Reset index when playlist changes
  const playlistId = playlist?.id
  useEffect(() => {
    setCurrentIndex(0)
  }, [playlistId])

  const advance = useCallback(() => {
    setCurrentIndex((prev) => (items.length > 0 ? (prev + 1) % items.length : 0))
  }, [items.length])

  const currentItem = items[currentIndex] ?? null

  // Handle image duration timer
  useEffect(() => {
    if (imageTimerRef.current) clearTimeout(imageTimerRef.current)
    if (!currentItem) return
    const isImage = currentItem.media.contentType.startsWith('image/')
    if (isImage) {
      const duration = (currentItem.media.durationSeconds ?? 10) * 1000
      imageTimerRef.current = setTimeout(advance, duration)
    }
    return () => { if (imageTimerRef.current) clearTimeout(imageTimerRef.current) }
  }, [currentItem, advance])

  // Autoplay video when item changes
  useEffect(() => {
    if (videoRef.current && currentItem?.media.contentType.startsWith('video/')) {
      videoRef.current.load()
      videoRef.current.play().catch(() => {})
    }
  }, [currentItem])

  if (error) {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center">
        <p className="text-white text-xl">{error}</p>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 bg-black overflow-hidden">
      {/* Main content */}
      {!currentItem ? (
        <div className="flex h-full items-center justify-center">
          <div className="text-center">
            <div className="text-6xl text-gray-700 mb-4">📺</div>
            <p className="text-gray-500 text-xl">No content assigned</p>
            <p className="text-gray-600 text-sm mt-2">{playerData?.display.name}</p>
          </div>
        </div>
      ) : currentItem.media.contentType.startsWith('video/') ? (
        <video
          ref={videoRef}
          key={currentItem.id}
          src={currentItem.media.url}
          autoPlay
          muted
          playsInline
          onEnded={advance}
          className="w-full h-full object-contain"
        />
      ) : (
        <img
          key={currentItem.id}
          src={currentItem.media.url}
          alt={currentItem.media.name}
          className="w-full h-full object-contain"
        />
      )}

      {/* Clock overlay (top-right) */}
      <div className="absolute top-4 right-4 text-right pointer-events-none">
        <p className="text-white text-3xl font-bold drop-shadow-lg">{format(now, 'HH:mm')}</p>
        <p className="text-gray-300 text-sm drop-shadow-md">{format(now, 'EEEE, MMM d')}</p>
      </div>

      {/* Display name (bottom-left) */}
      {playerData?.display.name && (
        <div className="absolute bottom-4 left-4 pointer-events-none">
          <p className="text-white/60 text-xs">{playerData.display.name}</p>
        </div>
      )}

      {/* Queue tokens overlay (bottom-right) */}
      {calledTokens.length > 0 && (
        <div className="absolute bottom-4 right-4 space-y-1.5 pointer-events-none">
          {calledTokens.map((token) => (
            <div key={token.tokenNumber} className="bg-blue-900/80 backdrop-blur-sm border border-blue-500/40 rounded-lg px-4 py-2 text-right">
              <p className="text-blue-200 text-xs uppercase tracking-wide">Now Serving</p>
              {token.tokenNumber && <p className="text-white text-2xl font-bold">{token.tokenNumber}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
