import { useState } from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Users, Calendar, Pill, BarChart3, Settings,
  Shield, LogOut, Bell, Menu, X, QrCode, ListOrdered, HeadphonesIcon, MonitorPlay,
} from 'lucide-react'
import { useAuthStore } from '../store/auth'
import { Badge } from './ui/badge'
import { Button } from './ui/button'

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', exact: true },
  { to: '/queue', icon: ListOrdered, label: 'Queue' },
  { to: '/patients', icon: Users, label: 'Patients' },
  { to: '/appointments', icon: Calendar, label: 'Appointments' },
  { to: '/pharmacy', icon: Pill, label: 'Pharmacy' },
  { to: '/analytics', icon: BarChart3, label: 'Analytics' },
  { to: '/signage', icon: MonitorPlay, label: 'Signage' },
  { to: '/setup', icon: Settings, label: 'Setup' },
  { to: '/admin', icon: Shield, label: 'Admin' },
  { to: '/support', icon: HeadphonesIcon, label: 'Support' },
]

function getRoleBadgeVariant(role: string) {
  if (role === 'SUPER_ADMIN') return 'destructive'
  if (role?.includes('ADMIN')) return 'default'
  return 'secondary'
}

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-4 py-5 border-b border-gray-200">
        <QrCode className="h-7 w-7 text-blue-600" />
        <span className="text-xl font-bold text-gray-900">QueueRx</span>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {navItems.map(({ to, icon: Icon, label, exact }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={exact}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  }`
                }
              >
                <Icon className="h-5 w-5 flex-shrink-0" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="border-t border-gray-200 px-3 py-4">
        <div className="mb-3 px-3">
          <p className="text-xs font-medium text-gray-500 truncate">{user?.username || user?.userId?.slice(0, 8)}</p>
          <Badge variant={getRoleBadgeVariant(user?.role || '')} className="mt-1 text-xs">
            {user?.role}
          </Badge>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>

        {/* MIGHTYSCAPE branding */}
        <div className="mt-4 px-3 pt-3 border-t border-gray-100">
          <p className="text-[10px] text-gray-400 leading-tight">Crafted with ♥ by</p>
          <a
            href="https://mightyscape.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 mt-1 group"
          >
            <img
              src="https://cdn.mightyscape.in/ms/image/Artboard%201.png"
              alt="MIGHTYSCAPE"
              className="h-4 object-contain"
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
            />
            <span className="text-[11px] font-semibold text-gray-500 group-hover:text-blue-600 transition-colors">
              MIGHTYSCAPE
            </span>
          </a>
          <p className="text-[9px] text-gray-400 mt-0.5">Kerala, India</p>
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col bg-white border-r border-gray-200 flex-shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="fixed inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <aside className="fixed left-0 top-0 h-full w-64 bg-white shadow-xl z-50">
            <div className="absolute right-3 top-3">
              <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-16 items-center justify-between border-b border-gray-200 bg-white px-4 md:px-6 flex-shrink-0">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSidebarOpen(true)}>
              <Menu className="h-5 w-5" />
            </Button>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon">
              <Bell className="h-5 w-5 text-gray-500" />
            </Button>
            <div className="hidden sm:flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-sm font-medium">
                {(user?.username || 'U')[0].toUpperCase()}
              </div>
              <div className="text-sm">
                <p className="font-medium text-gray-900">{user?.username || 'User'}</p>
                <p className="text-xs text-gray-500">{user?.role}</p>
              </div>
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
