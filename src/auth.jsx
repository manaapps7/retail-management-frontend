import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, session } from './api.js'

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }) {
  const [sess, setSess] = useState(session.get())
  const [me, setMe] = useState(null)
  const [loading, setLoading] = useState(!!session.get())
  const [error, setError] = useState('')

  const loadMe = useCallback(async () => {
    setLoading(true)
    setError('')
    try { setMe(await api.me()) } catch (e) { if (e.status !== 401) setError(e.message) } finally { setLoading(false) }
  }, [])

  useEffect(() => {
    if (sess) loadMe()
    else { setMe(null); setLoading(false) }
  }, [sess, loadMe])

  useEffect(() => {
    const f = () => setSess(null)
    window.addEventListener('rms:logout', f)
    return () => window.removeEventListener('rms:logout', f)
  }, [])

  const login = async (email, password) => {
    const s = await api.login(email, password)
    session.set(s)
    setSess(s)
  }
  const logout = () => { session.clear(); setSess(null) }

  return (
    <AuthCtx.Provider value={{ sess, me, loading, error, login, logout, reloadMe: loadMe }}>
      {children}
    </AuthCtx.Provider>
  )
}
