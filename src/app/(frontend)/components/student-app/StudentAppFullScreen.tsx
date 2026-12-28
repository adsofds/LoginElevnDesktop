'use client'

import { useEffect, useState } from 'react'
import { demoNotificationHistory, type StudentNotification } from '@/lib/student-notifications'
import { cx } from '../ui/cx'
import StudentApp from './StudentApp'
import type { AppThemeMode } from './ui'

/** Phone-width app, full height. On a desktop browser it stays centred at phone width. */
export default function StudentAppFullScreen() {
  const [notifications, setNotifications] = useState<StudentNotification[]>([])
  useEffect(() => setNotifications(demoNotificationHistory(new Date())), [])

  // The browser bar and the area around the app follow the theme on screen.
  const [mode, setMode] = useState<AppThemeMode>('light')
  useEffect(() => {
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', mode === 'dark' ? '#0b0a12' : '#f7f5f0')
  }, [mode])

  return (
    <div className={cx('min-h-dvh', mode === 'dark' ? 'bg-[#0b0a12]' : 'bg-canvas')}>
      <div className="mx-auto h-dvh max-w-[480px] pt-[env(safe-area-inset-top)]">
        <StudentApp notifications={notifications} onThemeMode={setMode} />
      </div>
    </div>
  )
}
