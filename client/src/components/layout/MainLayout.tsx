import { Outlet, ScrollRestoration } from 'react-router-dom'
import { Navbar } from './Navbar'
import { Footer } from './Footer'
import { MaintenanceGate } from './MaintenanceGate'
import { SiteMetadata } from '@/components/seo/SiteMetadata'

export function MainLayout() {
  return (
    <MaintenanceGate>
      <div className="min-h-screen flex flex-col bg-[#FFFDF8] text-[#25232B] font-sans antialiased selection:bg-[#FFD84D]/50 selection:text-[#25232B]">
        <SiteMetadata />
        <ScrollRestoration />
        <Navbar />
        <main className="flex-1">
          <Outlet />
        </main>
        <Footer />
      </div>
    </MaintenanceGate>
  )
}
