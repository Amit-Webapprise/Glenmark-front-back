import type { Metadata } from 'next'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap-icons/font/bootstrap-icons.css'
import './globals.css'
import BootstrapClient from '@/components/BootstrapClient'
import { AuthProvider } from '@/components/AuthContext'

export const metadata: Metadata = {
  title: 'Glenmark Live',
  description: 'Glenmark Live Enterprise Portal — Next.js + TypeScript',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <BootstrapClient />
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  )
}
