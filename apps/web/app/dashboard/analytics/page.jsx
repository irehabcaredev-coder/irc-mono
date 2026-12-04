'use client'

import DashboardSidebar from '@/components/doctor/DashboardSidebar'
import DoctorAnalytics from '@/components/doctor/DoctorAnalytics'

export default function AnalyticsPage() {
  return (
    <div className="min-h-screen bg-page">
      <DashboardSidebar />
      <div className="min-h-screen lg:ml-64">
        <DoctorAnalytics />
      </div>
    </div>
  )
}
