import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import '@fontsource-variable/onest/wght.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/vision.css'
import './styles/shell.css'
import './styles/landing.css'
import './styles/auth.css'
import './styles/home.css'
import './styles/learning.css'
import { AuthProvider } from './auth'
import { Layout } from './components/Layout'
import { Activities } from './pages/Activities'
import { ActivityPage } from './pages/ActivityPage'
import { AttemptPage } from './pages/AttemptPage'
import { AuthPage } from './pages/AuthPage'
import { Home } from './pages/Home'
import { Landing } from './pages/landing/Landing'
import { Progress } from './pages/Progress'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<AuthPage key="login" mode="login" />} />
          <Route path="/register" element={<AuthPage key="register" mode="register" />} />
          <Route element={<Layout />}>
            <Route path="/home" element={<Home />} />
            <Route path="/activities" element={<Activities />} />
            <Route path="/activities/:id" element={<ActivityPage />} />
            <Route path="/attempts/:id" element={<AttemptPage />} />
            <Route path="/progress" element={<Progress />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
