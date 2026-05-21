import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { QrCode, Eye, EyeOff } from 'lucide-react'
import { useAuthStore } from '../store/auth'
import { login, decodeJwtPayload } from '../lib/api/auth'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card'
import ErrorBanner from '../components/ErrorBanner'

const LS_KEY = 'queuerx-login-remember'

export default function Login() {
  const navigate = useNavigate()
  const { login: storeLogin, accessToken } = useAuthStore()
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [rememberMe, setRememberMe] = useState(false)

  const [form, setForm] = useState({ email: '', password: '', tenantId: '' })

  useEffect(() => {
    if (accessToken) navigate('/', { replace: true })
    const saved = localStorage.getItem(LS_KEY)
    if (saved) {
      try {
        const { tenantId } = JSON.parse(saved)
        setForm((f) => ({ ...f, tenantId: tenantId || '' }))
        setRememberMe(true)
      } catch {}
    }
  }, [accessToken, navigate])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!form.email || !form.password || !form.tenantId) {
      setError('Email, password, and Tenant ID are required.')
      return
    }
    setLoading(true)
    try {
      const tokens = await login({ email: form.email, password: form.password, tenantId: form.tenantId })
      const payload = decodeJwtPayload(tokens.accessToken)
      if (rememberMe) {
        localStorage.setItem(LS_KEY, JSON.stringify({ tenantId: form.tenantId }))
      } else {
        localStorage.removeItem(LS_KEY)
      }
      storeLogin(tokens, {
        userId: String(payload.userId || ''),
        role: String(payload.role || ''),
        tenantId: String(payload.tenantId || form.tenantId),
        hospitalId: String(payload.hospitalId || ''),
        branchId: payload.branchId ? String(payload.branchId) : undefined,
        username: form.email,
      })
      navigate('/', { replace: true })
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { error?: string; message?: string } } }
      const msg =
        apiErr?.response?.data?.error ||
        apiErr?.response?.data?.message ||
        'Login failed. Check your credentials and try again.'
      setError(typeof msg === 'string' ? msg : 'Login failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-8">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl bg-blue-600 flex items-center justify-center">
              <QrCode className="h-7 w-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">QueueRx</h1>
              <p className="text-sm text-gray-500">Hospital Queue Management</p>
            </div>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Sign In</CardTitle>
            <CardDescription>Enter your credentials to access the dashboard</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email" name="email" type="email"
                  placeholder="you@hospital.com"
                  value={form.email} onChange={handleChange}
                  autoComplete="email"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password" name="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter password"
                    value={form.password} onChange={handleChange}
                    autoComplete="current-password" className="pr-10"
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="tenantId">Tenant ID</Label>
                <Input
                  id="tenantId" name="tenantId"
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  value={form.tenantId} onChange={handleChange}
                />
                <p className="text-xs text-gray-400">Your organisation's tenant UUID</p>
              </div>

              <div className="flex items-center gap-2">
                <input type="checkbox" id="rememberMe" checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600" />
                <Label htmlFor="rememberMe" className="font-normal cursor-pointer">
                  Remember Tenant ID
                </Label>
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Signing in...
                  </span>
                ) : 'Sign In'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="mt-4 text-center text-xs text-gray-400">
          Crafted by{' '}
          <a href="https://mightyscape.com" target="_blank" rel="noopener noreferrer"
            className="text-blue-500 hover:underline font-medium">
            MIGHTYSCAPE
          </a>
          {' '}· Kerala, India
        </p>
      </div>
    </div>
  )
}
