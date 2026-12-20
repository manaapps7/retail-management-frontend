import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth.jsx'
import { Center, Spinner, ErrorNote } from './ui.jsx'
import AuthPage from './pages/Auth.jsx'
import Onboarding from './pages/Onboarding.jsx'
import Invoices from './pages/Invoices.jsx'
import Stock from './pages/Stock.jsx'
import Customers from './pages/Customers.jsx'
import Business from './pages/Business.jsx'

const icons = {
  invoices: <path d="M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6" />,
  stock: <path d="M3 8l9-5 9 5-9 5-9-5zM3 8v8l9 5 9-5V8M12 13v8" />,
  customers: <path d="M16 20v-1.5a3.5 3.5 0 00-3.5-3.5h-5A3.5 3.5 0 004 18.5V20M10 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM20 20v-1.5a3.5 3.5 0 00-2.5-3.35M15.5 4.2a3.5 3.5 0 010 6.6" />,
  business: <path d="M4 21V8l8-5 8 5v13M9 21v-6h6v6M4 21h16" />,
}
const Icon = ({ name }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {icons[name]}
  </svg>
)

function Layout() {
  const { me, logout } = useAuth()
  const links = [
    ['/invoices', 'Invoices', 'invoices'],
    ['/stock', 'Stock', 'stock'],
    ['/customers', 'Customers', 'customers'],
    ['/business', 'Business', 'business'],
  ]
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="logo">R</div>
          <span>Retail Manager</span>
        </div>
        <nav className="nav">
          {links.map(([to, label, icon]) => (
            <NavLink key={to} to={to}>
              <Icon name={icon} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidefoot">
          <div className="who">
            <b>{me.business.name}</b>
            {me.email}
          </div>
          <button className="btn sm" onClick={logout}>Log out</button>
        </div>
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<Navigate to="/invoices" replace />} />
          <Route path="/invoices" element={<Invoices />} />
          <Route path="/stock" element={<Stock />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/business" element={<Business />} />
          <Route path="*" element={<Navigate to="/invoices" replace />} />
        </Routes>
      </main>
    </div>
  )
}

export default function App() {
  const { sess, me, loading, error, reloadMe, logout } = useAuth()

  if (!sess) return <AuthPage />
  if (loading) return <Center><Spinner /></Center>
  if (error) {
    return (
      <Center>
        <div>
          <ErrorNote message={error} onRetry={reloadMe} />
          <button className="btn" onClick={logout}>Log out</button>
        </div>
      </Center>
    )
  }
  if (!me?.business) return <Onboarding />
  return <Layout />
}
