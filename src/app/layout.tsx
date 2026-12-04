import type { Metadata } from 'next'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap-icons/font/bootstrap-icons.css'
import 'select2/dist/css/select2.min.css'
import './globals.css'
import BootstrapClient from '@/components/BootstrapClient'
import ToastProvider from '@/components/ToastProvider'
import { AuthProvider } from '@/components/AuthContext'

export const metadata: Metadata = {
  title: 'Glenmark Live',
  description: 'Glenmark Live Enterprise Portal — Next.js + TypeScript',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="shortcut icon" type="image/png" href="/assets/images/favicon.png" />
        <link rel="stylesheet" href="/assets/css/all.min.css" />
        <link rel="stylesheet" href="/assets/css/remixicon.min.css" />
      </head>
      <body suppressHydrationWarning>
        <BootstrapClient />
        <ToastProvider />
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  )
}
