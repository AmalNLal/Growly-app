import Link from 'next/link';
import './globals.css';

export const metadata = {
  title: 'Growly Admin',
  description: 'Growly community administration console',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <Link className="brand" href="/">
            <span className="brand-mark">G</span>
            <span>
              <strong>growly</strong>
              <small>ADMIN CONSOLE</small>
            </span>
          </Link>
          <nav className="main-nav" aria-label="Main navigation">
            <Link href="/">Overview</Link>
            <Link href="/users-reports">Members</Link>
            <Link href="/activities">Community</Link>
            <Link href="/rewards-partners">Motivation</Link>
          </nav>
          <div className="admin-pill">
            <span className="status-dot" />
            <span>Admin</span>
          </div>
        </header>
        {children}
      </body>
    </html>
  )
}
