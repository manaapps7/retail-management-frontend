import { useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './auth.jsx'
import { useTheme } from './theme.jsx'
import { Center, ErrorNote, Icon, Spinner, useConfirm } from './ui.jsx'
import AuthPage from './pages/Auth.jsx'
import Onboarding from './pages/Onboarding.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Invoices from './pages/Invoices.jsx'
import Stock from './pages/Stock.jsx'
import StockDetail from './pages/StockDetail.jsx'
import Customers from './pages/Customers.jsx'
import CustomerDetail from './pages/CustomerDetail.jsx'
import Settings from './pages/Settings.jsx'
import NotFound from './pages/NotFound.jsx'

function Layout() {
  const { logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const confirm = useConfirm()
  const [navOpen, setNavOpen] = useState(false)
  const location = useLocation()

  async function handleLogout() {
    const ok = await confirm({
      title: 'Log out of ManaBill?',
      message: 'You will need to sign in again to access your workspace.',
      confirmText: 'Log out',
      cancelText: 'Stay signed in',
      tone: 'warn',
    })
    if (!ok) return
    closeNav()
    logout()
  }

  const workspaceLinks = [
    ['/dashboard', 'Dashboard', 'dashboard'],
    ['/invoices', 'Invoices', 'invoices'],
    ['/stock', 'Stock', 'stock'],
    ['/customers', 'Customers', 'customers'],
  ]

  const closeNav = () => setNavOpen(false)

  return (
    <div className="app">
      <div className="mobile-top">
        <button type="button" className="icon-btn" onClick={() => setNavOpen(true)} aria-label="Open menu">
          <Icon name="menu" size={20} />
        </button>
        <div className="brand" style={{ padding: 0 }}>
          <img src="/logo.png" alt="ManaApps" className="brand-logo-img" style={{ width: 30, height: 30 }} />
          <span style={{ fontSize: 16 }}>ManaBill</span>
        </div>
        <div className="row" style={{ gap: 2 }}>
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
          </button>
          <Link to="/invoices?new=1" className="icon-btn" aria-label="New invoice" style={{ color: 'var(--accent)' }}>
            <Icon name="plus" size={20} />
          </Link>
        </div>
      </div>

      {navOpen && <div className="mobile-backdrop" onClick={closeNav} />}

      <aside className={'sidebar' + (navOpen ? ' open' : '')}>
        <div className="row-between" style={{ paddingRight: 4 }}>
          <div className="brand">
            <img src="/logo.png" alt="ManaApps Logo" className="brand-logo-img" />
            <div className="brand-text">
              <span>ManaBill</span>
              <small>by ManaApps</small>
            </div>
          </div>
          {navOpen && (
            <button type="button" className="icon-btn" onClick={closeNav} aria-label="Close menu">
              <Icon name="x" size={18} />
            </button>
          )}
        </div>

        <nav className="nav" aria-label="Main navigation">
          <div className="nav-section">
            {workspaceLinks.map(([to, label, icon]) => (
              <NavLink key={to} to={to} onClick={closeNav}>
                <Icon name={icon} size={18} />
                <span>{label}</span>
              </NavLink>
            ))}
            <NavLink to="/settings" onClick={closeNav} className={location.pathname === '/business' ? 'active' : undefined}>
              <Icon name="settings" size={18} />
              <span>Settings</span>
            </NavLink>
          </div>
        </nav>

        <div className="sidefoot">
          <button type="button" className="side-theme" onClick={toggleTheme}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
            <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
          </button>
          <button type="button" className="side-logout" onClick={handleLogout}>
            <Icon name="logout" size={15} />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      <main className="main">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/invoices" element={<Invoices />} />
          <Route path="/stock" element={<Stock />} />
          <Route path="/stock/:id" element={<StockDetail />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/customers/:id" element={<CustomerDetail />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/business" element={<Navigate to="/settings" replace />} />
          <Route path="/404" element={<NotFound />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  )
}

export default function App() {
  const { sess, me, loading, error, reloadMe, logout } = useAuth()
  const { pathname } = useLocation()

  if (!sess) {
    const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/'
    const authPaths = ['/', '/login', '/signup', '/forgot-password', '/reset-password']
    if (!authPaths.includes(cleanPath)) {
      return <NotFound fullScreen homeTo="/login" homeLabel="Go to Login" />
    }
    return <AuthPage />
  }
  if (loading) return <Center><Spinner /></Center>
  if (error) {
    return (
      <Center>
        <div className="card pad" style={{ maxWidth: 420 }}>
          <ErrorNote message={error} onRetry={reloadMe} />
          <button className="btn" onClick={logout}>Log out</button>
        </div>
      </Center>
    )
  }
  if (!me?.business) return <Onboarding />
  return <Layout />
}
