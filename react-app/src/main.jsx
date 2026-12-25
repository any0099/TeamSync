import '@fontsource-variable/inter'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import { Theme, presetGpnDefault } from '@consta/uikit/Theme'
import App from './App.jsx'
import './index.css'
import './team.css'

const Router = document.querySelector('meta[name=offline]') ? HashRouter : BrowserRouter
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Router>
      <Theme preset={presetGpnDefault}>
        <App />
      </Theme>
    </Router>
  </React.StrictMode>,
)
