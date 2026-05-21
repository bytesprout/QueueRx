import { useState, useEffect, useRef } from 'react'
import { format } from 'date-fns'
import { QrCode, Wifi, WifiOff } from 'lucide-react'
import type { DisplayQueueEvent } from '../types'

export default function Display() {
  const [now, setNow] = useState(new Date())
  const [connected, setConnected] = useState(false)
  const [calledTokens, setCalledTokens] = useState<DisplayQueueEvent[]>([])
  const [waitingTokens, setWaitingTokens] = useState<DisplayQueueEvent[]>([])
  const esRef = useRef<EventSource | null>(null)

  // Clock
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  // SSE connection
  useEffect(() => {
    let retryTimeout: ReturnType<typeof setTimeout>

    function connect() {
      const es = new EventSource('/api/v1/display/queue-stream')
      esRef.current = es

      es.onopen = () => setConnected(true)

      es.onmessage = (event) => {
        try {
          const data: DisplayQueueEvent = JSON.parse(event.data)
          if (data.state === 'CALLED' || data.state === 'ACTIVE') {
            setCalledTokens((prev) => {
              const exists = prev.find((t) => t.tokenNumber === data.tokenNumber)
              if (exists) {
                return prev.map((t) => t.tokenNumber === data.tokenNumber ? data : t)
              }
              return [data, ...prev].slice(0, 6)
            })
          } else if (data.state === 'WAITING') {
            setWaitingTokens((prev) => {
              const exists = prev.find((t) => t.tokenNumber === data.tokenNumber)
              if (exists) return prev
              return [...prev, data].slice(0, 5)
            })
          } else if (data.state === 'COMPLETED' || data.state === 'NO_SHOW') {
            setCalledTokens((prev) => prev.filter((t) => t.tokenNumber !== data.tokenNumber))
            setWaitingTokens((prev) => prev.filter((t) => t.tokenNumber !== data.tokenNumber))
          }
        } catch {}
      }

      es.onerror = () => {
        setConnected(false)
        es.close()
        retryTimeout = setTimeout(connect, 5000)
      }
    }

    connect()

    return () => {
      esRef.current?.close()
      clearTimeout(retryTimeout)
    }
  }, [])

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-8 py-5 border-b border-gray-800">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-blue-600 flex items-center justify-center">
            <QrCode className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">QueueRx</h1>
            <p className="text-sm text-gray-400">Hospital Queue Display</p>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 text-sm">
            {connected ? (
              <><Wifi className="h-4 w-4 text-green-400" /><span className="text-green-400">Live</span></>
            ) : (
              <><WifiOff className="h-4 w-4 text-red-400" /><span className="text-red-400">Reconnecting...</span></>
            )}
          </div>
          <div className="text-right">
            <p className="text-3xl font-mono font-bold text-white tabular-nums">
              {format(now, 'HH:mm:ss')}
            </p>
            <p className="text-sm text-gray-400">{format(now, 'EEEE, MMMM d, yyyy')}</p>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-0 divide-y lg:divide-y-0 lg:divide-x divide-gray-800">
        {/* Now Serving */}
        <div className="lg:col-span-2 p-8">
          <h2 className="text-sm font-semibold uppercase tracking-widest text-gray-500 mb-6">
            Now Serving
          </h2>
          {calledTokens.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-600">
              <p className="text-4xl font-bold">—</p>
              <p className="mt-2 text-sm">No patients currently being served</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {calledTokens.map((token) => (
                <div
                  key={token.tokenNumber}
                  className="rounded-xl bg-blue-600 p-6 flex flex-col items-center justify-center min-h-[140px]"
                >
                  <p className="text-6xl font-black font-mono tabular-nums text-white leading-none">
                    {token.tokenNumber}
                  </p>
                  {token.counterId && (
                    <p className="mt-3 text-blue-200 text-lg font-medium">
                      Counter {token.counterId.slice(0, 6)}
                    </p>
                  )}
                  {token.calledAt && (
                    <p className="mt-1 text-blue-300 text-sm">
                      Called at {format(new Date(token.calledAt), 'HH:mm')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Waiting */}
        <div className="p-8">
          <h2 className="text-sm font-semibold uppercase tracking-widest text-gray-500 mb-6">
            Next Up — Waiting
          </h2>
          {waitingTokens.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-gray-600">
              <p className="text-2xl font-bold">—</p>
              <p className="mt-2 text-sm text-center">Queue is empty</p>
            </div>
          ) : (
            <div className="space-y-3">
              {waitingTokens.map((token, i) => (
                <div
                  key={token.tokenNumber}
                  className={`flex items-center gap-4 rounded-lg px-5 py-4 ${
                    i === 0 ? 'bg-yellow-500/20 border border-yellow-500/40' : 'bg-gray-800'
                  }`}
                >
                  <span className="text-gray-500 text-sm w-5">{i + 1}</span>
                  <span className="text-3xl font-black font-mono text-white flex-1">
                    {token.tokenNumber}
                  </span>
                  {i === 0 && (
                    <span className="text-xs text-yellow-400 font-medium">Next</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="px-8 py-3 border-t border-gray-800 flex items-center justify-between text-xs text-gray-600">
        <span>QueueRx Hospital Queue Management System</span>
        <span>Display Screen · Real-time Updates</span>
      </footer>
    </div>
  )
}
