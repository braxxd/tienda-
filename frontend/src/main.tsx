import React from 'react'
import ReactDOM from 'react-dom/client'
import { AuthProvider } from './auth/auth-context'
import { DepartamentosProvider } from './departamentos/departamentos-context'
import { AppRouter } from './app/router'
import './styles/index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <DepartamentosProvider>
        <AppRouter />
      </DepartamentosProvider>
    </AuthProvider>
  </React.StrictMode>,
)
