import { createContext, useContext, useState, useEffect } from 'react'
import { authService } from '../services/api'

const AuthContext = createContext(null)

const decodeJwtPayload = (token) => {
  if (!token || typeof token !== 'string') return null
  try {
    const payloadPart = token.split('.')[1]
    if (!payloadPart) return null
    const base64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    return JSON.parse(atob(padded))
  } catch {
    return null
  }
}

const normalizeUser = (rawUser) => {
  if (!rawUser || typeof rawUser !== 'object') return null

  const nextUser = { ...rawUser }
  const rawRole = nextUser.role ?? nextUser.rol

  if (typeof rawRole === 'string') {
    nextUser.role = rawRole.toLowerCase()
  } else if (rawRole && typeof rawRole === 'object' && typeof rawRole.value === 'string') {
    nextUser.role = rawRole.value.toLowerCase()
  }

  return nextUser
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('access_token')
    const storedUser = localStorage.getItem('user')
    if (token && storedUser) {
      try {
        setUser(normalizeUser(JSON.parse(storedUser)))
        setLoading(false)
        // Verificar que el token aún es válido (sin bloquear UI)
        authService.getMe().then(res => {
          const normalized = normalizeUser(res.data)
          setUser(normalized)
          localStorage.setItem('user', JSON.stringify(normalized))
        }).catch((err) => {
          // Solo cerramos sesión automática en errores de autenticación reales.
          const status = err?.response?.status
          if (status === 401 || status === 403) {
            localStorage.removeItem('access_token')
            localStorage.removeItem('refresh_token')
            localStorage.removeItem('user')
            setUser(null)
          }
        })
      } catch {
        setLoading(false)
      }
    } else {
      setLoading(false)
    }
  }, [])

  const login = async (email, password) => {
    const res = await authService.login({ email, password })
    localStorage.setItem('access_token', res.data.access_token)
    localStorage.setItem('refresh_token', res.data.refresh_token)
    const normalizedLoginUser = normalizeUser(res.data.user)

    if (normalizedLoginUser) {
      setUser(normalizedLoginUser)
      localStorage.setItem('user', JSON.stringify(normalizedLoginUser))
    } else {
      // Algunos backends no incluyen user en /login; lo obtenemos de /me.
      try {
        const meRes = await authService.getMe()
        const normalizedMe = normalizeUser(meRes.data)
        setUser(normalizedMe)
        localStorage.setItem('user', JSON.stringify(normalizedMe))
      } catch {
        // Fallback para evitar bloquear el acceso cuando /me falla temporalmente.
        const payload = decodeJwtPayload(res.data.access_token)
        const fallbackUser = normalizeUser({
          email,
          nombre: email?.split('@')?.[0] || 'Usuario',
          role: payload?.role || 'cliente',
        })
        setUser(fallbackUser)
        localStorage.setItem('user', JSON.stringify(fallbackUser))
      }
    }

    return res.data
  }

  const logout = () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    localStorage.removeItem('user')
    setUser(null)
  }

  const hasRole = (roles) => {
    if (!user) return false
    const role = (user.role ?? user.rol)?.toLowerCase()
    return roles.includes(role)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, hasRole }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
