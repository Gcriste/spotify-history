import type { Metadata } from 'next'
import Link from 'next/link'
import * as React from 'react'
import { RiAlarmWarningFill } from 'react-icons/ri'

export const metadata: Metadata = {
  title: 'Not Found'
}

const NotFound = () => {
  return (
    <main>
      <section>
        <div className="flex min-h-screen flex-col items-center justify-center text-center text-foreground">
          <RiAlarmWarningFill
            size={60}
            className="animate-flicker text-danger"
          />
          <h1 className="mt-8 text-4xl md:text-6xl">Page Not Found</h1>
          <Link href="/">Back to home</Link>
        </div>
      </section>
    </main>
  )
}

export default NotFound
