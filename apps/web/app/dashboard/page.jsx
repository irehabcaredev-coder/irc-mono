'use client'

import { useOAuthToken } from '@/hooks/useOAuthToken'
import { useEffect, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useDoctorStore } from '@/store/useDoctorStore'
import { fetchDoctorProfile, fetchLeadEvents, getDoctorAppointments } from '@/lib/doctorApi'
import { transformApiProfileToUI } from '@/lib/dataTransformers'
import DashboardSidebar, { MobileMenuButton } from '@/components/doctor/DashboardSidebar'

import { Eye, Heart, MessageCircle, Phone, TrendingUp, Calendar, Video, Users, CheckCircle2, Sparkles } from 'lucide-react'
import ScheduleMeetingModal from '@/components/doctor/ScheduleMeetingModal'
import { getDoctorAvatar, getPatientAvatar, formatSpecialty } from '@/lib/avatars'

function DashboardContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { token: tokenFromUrl, pending: oauthPending } = useOAuthToken(searchParams)

  const doctorAuth = useDoctorStore((state) => state.doctorAuth)
  const setAuth = useDoctorStore((state) => state.setAuth)
  const doctorProfile = useDoctorStore((state) => state.doctorProfile)
  const setOnboarded = useDoctorStore((state) => state.setOnboarded)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [isHydrated, setIsHydrated] = useState(false)

  // Meeting Modal State
  const [meetingModalOpen, setMeetingModalOpen] = useState(false)
  const [selectedPatient, setSelectedPatient] = useState({ id: null, name: '' })

  // JWT Parser (Robust for base64url)
  const parseJwt = (token) => {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(atob(base64).split('').map(function (c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join(''));
      return JSON.parse(jsonPayload);
    } catch (e) {
      console.error("JWT Parse Error:", e);
      return null;
    }
  };

  // Wait for Zustand to hydrate from localStorage
  useEffect(() => {
    setIsHydrated(true)
  }, [])

  // Fetch doctor profile from API
  const { data: apiProfile, isLoading: profileLoading } = useQuery({
    queryKey: ['doctorProfile', doctorAuth.doctorId],
    queryFn: () => fetchDoctorProfile(doctorAuth.doctorId),
    enabled: !!doctorAuth.doctorId && doctorAuth.isAuthed,
  })

  // Update store when API profile is fetched
  useEffect(() => {
    if (apiProfile?.success && apiProfile?.data) {
      const uiProfile = transformApiProfileToUI(apiProfile.data)
      if (uiProfile) {
        setOnboarded(uiProfile)
      }
    }
  }, [apiProfile, setOnboarded])

  // Handle URL token and Auth
  useEffect(() => {
    if (!isHydrated || oauthPending) return

    const handleAuth = () => {
      // 1. Check for token in URL
      if (tokenFromUrl) {
        localStorage.setItem('doctor_token', tokenFromUrl)

        const decoded = parseJwt(tokenFromUrl)
        if (decoded && decoded.email && decoded.doctorId) {
          // Update store with initial auth info so useQuery can run
          setAuth(decoded.email, 'google', decoded.doctorId, tokenFromUrl)
          return
        }
      }

      // 2. Regular auth check
      if (!doctorAuth.isAuthed) {
        // Double check localStorage
        const localToken = localStorage.getItem('doctor_token')
        if (localToken) {
          const decoded = parseJwt(localToken)
          if (decoded) {
            setAuth(decoded.email, 'email', decoded.doctorId, localToken)
            return
          }
        }
        router.push('/auth')
      } else if (doctorAuth.onboardingStep !== 'COMPLETE' && !doctorAuth.isOnboarded) {
        // If we have a token from URL, let the profile fetch (useQuery) determine the true step
        // instead of redirecting immediately based on potentially stale local state
        if (!tokenFromUrl) {
          router.push('/onboarding')
        }
      }
    }

    handleAuth()
  }, [isHydrated, oauthPending, tokenFromUrl, doctorAuth.isAuthed, doctorAuth.onboardingStep, router, setAuth])

  // Fetch all doctor appointments for stats & upcoming patient profile
  const { data: allAppointmentsData = [] } = useQuery({
    queryKey: ['doctorUpcomingAppointments', doctorAuth.doctorId],
    queryFn: async () => {
      const response = await getDoctorAppointments({ page: 1, limit: 100 })
      return Array.isArray(response) ? response : (response.data || [])
    },
    enabled: !!doctorAuth.doctorId,
    refetchInterval: 30000,
  })

  const upcomingAppointmentsData = allAppointmentsData
    .filter((apt) => new Date(apt.scheduledEnd || apt.scheduledAt) > new Date())
    .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))

  const completedAppointmentsCount = allAppointmentsData.filter(
    (apt) => apt.status === 'COMPLETED' || new Date(apt.scheduledEnd || apt.scheduledAt) <= new Date()
  ).length

  const nextAppointment = upcomingAppointmentsData[0] || null

  // Fetch lead events from API (up to 100 for accurate showcase stats)
  const { data: apiLeadEventsData = [] } = useQuery({
    queryKey: ['leadEvents', doctorAuth.doctorId],
    queryFn: () => fetchLeadEvents(doctorAuth.doctorId, { limit: 100 }),
    enabled: !!doctorAuth.doctorId,
  })

  // Normalize data (handle both array and paginated object)
  const apiLeadEvents = Array.isArray(apiLeadEventsData)
    ? apiLeadEventsData
    : (apiLeadEventsData.leads || apiLeadEventsData.data || [])
  const totalLeadsCount = apiLeadEventsData?.pagination?.total || apiLeadEventsData?.total || apiLeadEvents.length

  // Transform API data to UI format
  const leadEvents = apiLeadEvents.map(event => ({
    eventId: event.id,
    type: event.type || 'Profile View', // Default to 'Profile View' if type is missing
    patientId: event.patientId,
    patientName: event.patient?.name,
    patientCity: event.patient?.city,
    patientPhone: event.patient?.phone,
    createdAt: event.createdAt || event.viewedAt // Use createdAt or fallback to viewedAt
  }))

  const recentEvents = leadEvents.slice(0, 5)

  const getEventIcon = (type) => {
    switch (type) {
      case 'Profile View':
        return Eye
      case 'Saved':
        return Heart
      case 'Clicked WhatsApp':
        return MessageCircle
      case 'Clicked Call':
        return Phone
      default:
        return Eye
    }
  }

  const getEventColor = (type) => {
    switch (type) {
      case 'Saved':
        return 'text-accent-red'
      default:
        return 'text-primary-blue'
    }
  }

  if (!isHydrated) {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-blue mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  // Allow render if we have a token from URL to show something while syncing
  if ((!doctorAuth.isAuthed && !tokenFromUrl) || (doctorAuth.onboardingStep !== 'COMPLETE' && !doctorAuth.isOnboarded && !tokenFromUrl)) {
    return null
  }

  if (profileLoading) {
    return (
      <div className="min-h-screen bg-paper">
        <MobileMenuButton onClick={() => setSidebarOpen(true)} isOpen={sidebarOpen} />
        <DashboardSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <div className="lg:ml-64 min-h-screen">
          <div className="p-4 sm:p-6 lg:p-8 pt-4 sm:pt-6 lg:pt-8">
            <div className="text-center py-12">
              <p className="text-gray-600">Loading dashboard...</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-paper relative">
      <MobileMenuButton
        onClick={() => setSidebarOpen(true)}
        isOpen={sidebarOpen}
      />
      <DashboardSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="lg:ml-64 min-h-screen">
        <div className="p-4 sm:p-6 lg:p-8 pt-4 sm:pt-6 lg:pt-8">
          <div className="mb-6 sm:mb-8 flex items-center gap-4">
            <img
              src={getDoctorAvatar({ name: doctorProfile.basic?.name, gender: doctorProfile.basic?.gender })}
              alt={doctorProfile.basic?.name || 'Doctor'}
              className="w-16 h-16 rounded-full object-cover ring-2 ring-blue-100 shadow-sm shrink-0"
            />
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
                Welcome back, {doctorProfile.basic?.name || 'Doctor'}
              </h1>
              <p className="text-sm sm:text-base text-gray-600">
                {formatSpecialty(doctorProfile.professional?.specialty)}
                {doctorProfile.practice?.city ? ` · ${doctorProfile.practice.city}` : ''}
              </p>
            </div>
          </div>

          {/* Pitch-ready Practice Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6 sm:mb-8">
            <div className="bg-white rounded-xl p-4 sm:p-5 border border-gray-200 shadow-sm">
              <div className="flex items-center justify-between text-gray-500 text-xs font-medium mb-2">
                <span>Total Patients / Leads</span>
                <Users className="w-4 h-4 text-primary-blue" />
              </div>
              <div className="text-2xl sm:text-3xl font-bold text-gray-900">{totalLeadsCount}</div>
              <div className="text-xs text-green-600 mt-1">Active inquiries</div>
            </div>
            <div className="bg-white rounded-xl p-4 sm:p-5 border border-gray-200 shadow-sm">
              <div className="flex items-center justify-between text-gray-500 text-xs font-medium mb-2">
                <span>Upcoming Calls</span>
                <Calendar className="w-4 h-4 text-primary-blue" />
              </div>
              <div className="text-2xl sm:text-3xl font-bold text-gray-900">{upcomingAppointmentsData.length}</div>
              <div className="text-xs text-blue-600 mt-1">Scheduled consultations</div>
            </div>
            <div className="bg-white rounded-xl p-4 sm:p-5 border border-gray-200 shadow-sm">
              <div className="flex items-center justify-between text-gray-500 text-xs font-medium mb-2">
                <span>Completed Sessions</span>
                <CheckCircle2 className="w-4 h-4 text-green-600" />
              </div>
              <div className="text-2xl sm:text-3xl font-bold text-gray-900">{completedAppointmentsCount}</div>
              <div className="text-xs text-gray-500 mt-1">Total consultations</div>
            </div>
            <div className="bg-white rounded-xl p-4 sm:p-5 border border-gray-200 shadow-sm">
              <div className="flex items-center justify-between text-gray-500 text-xs font-medium mb-2">
                <span>Profile Views</span>
                <Eye className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl sm:text-3xl font-bold text-gray-900">
                {apiProfile?.data?.viewCount || totalLeadsCount}
              </div>
              <div className="text-xs text-gray-500 mt-1">Patient discovery</div>
            </div>
          </div>

          {/* Upcoming Patient Profile Spotlight */}
          {nextAppointment && (
            <div className="bg-gradient-to-r from-blue-50 to-white rounded-xl p-5 sm:p-6 border border-blue-200 shadow-sm mb-6 sm:mb-8">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex items-start gap-4">
                  <img
                    src={getPatientAvatar(nextAppointment.patient)}
                    alt={nextAppointment.patient?.name || 'Upcoming Patient'}
                    className="w-16 h-16 rounded-full object-cover ring-2 ring-primary-blue/20 shrink-0"
                  />
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary-blue/10 px-2.5 py-0.5 text-xs font-semibold text-primary-blue mb-1">
                      Upcoming Patient Profile
                    </span>
                    <h2 className="text-lg font-bold text-gray-900">
                      {nextAppointment.patient?.name || 'Patient'}
                      {nextAppointment.patient?.age ? ` · ${nextAppointment.patient.age} yrs` : ''}
                    </h2>
                    <p className="text-sm text-gray-700 font-medium">{nextAppointment.meetingName || 'Video Consultation'}</p>
                    <p className="text-xs text-gray-600 mt-1">
                      {new Date(nextAppointment.scheduledAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                      {nextAppointment.patient?.city ? ` · ${nextAppointment.patient.city}` : ''}
                      {nextAppointment.patient?.phone ? ` · ${nextAppointment.patient.phone}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/meeting/${nextAppointment.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary-blue px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Video className="w-4 h-4" />
                    Join Video Call
                  </a>
                  <a
                    href="/dashboard/ai-chat"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-4 py-2 text-xs font-semibold text-primary-blue hover:bg-blue-50"
                  >
                    <Sparkles className="w-4 h-4" />
                    AI Pre-Visit Brief
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Upcoming Calls */}
          {upcomingAppointmentsData.length > 0 && (
            <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200 shadow-sm mb-6 sm:mb-8">
              <div className="flex items-center justify-between mb-4 sm:mb-6">
                <h2 className="text-lg sm:text-xl font-bold text-gray-900">Upcoming Calls</h2>
                <a href="/dashboard/appointments" className="text-primary-blue hover:underline text-xs sm:text-sm font-medium">
                  View all
                </a>
              </div>
              <div className="space-y-3">
                {upcomingAppointmentsData.map((apt) => {
                  const now = new Date()
                  const startTime = new Date(apt.scheduledAt)
                  const endTime = new Date(apt.scheduledEnd || apt.scheduledAt)
                  const isOngoing = startTime <= now && endTime > now
                  return (
                    <div key={apt.id} className="flex items-center justify-between p-3 sm:p-4 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${isOngoing ? 'bg-green-100' : 'bg-blue-50'}`}>
                          <Video className={`w-4 h-4 ${isOngoing ? 'text-green-600' : 'text-primary-blue'}`} />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-900 truncate">{apt.meetingName || 'Consultation'}</p>
                          <p className="text-xs text-gray-500">
                            {apt.patient?.name || 'Patient'} · {startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                      <a
                        href={`/meeting/${apt.id}`}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${isOngoing
                          ? 'bg-green-500 hover:bg-green-600 text-white'
                          : 'bg-primary-blue hover:bg-blue-700 text-white'
                        }`}
                      >
                        <Video className="w-3.5 h-3.5" />
                        {isOngoing ? 'Join Now' : 'Join Call'}
                      </a>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Recent Interest */}
          <div className="bg-white rounded-xl p-4 sm:p-6 border border-gray-200 shadow-sm mb-6 sm:mb-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 sm:mb-6 gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-gray-900">Recent Interest</h2>
              <a
                href="/dashboard/leads"
                className="text-primary-blue hover:underline text-xs sm:text-sm font-medium"
              >
                View all
              </a>
            </div>
            {recentEvents.length > 0 ? (
              <div className="space-y-3 sm:space-y-4">
                {recentEvents.map((event) => {
                  const Icon = getEventIcon(event.type)
                  const colorClass = getEventColor(event.type)
                  const timeAgo = getTimeAgo(event.createdAt)

                  return (
                    <div
                      key={event.eventId}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 sm:p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors gap-2 sm:gap-0"
                    >
                      <div className="flex items-center space-x-3 sm:space-x-4">
                        <img
                          src={getPatientAvatar({ name: event.patientName })}
                          alt={event.patientName || 'Patient'}
                          className="w-10 h-10 rounded-full object-cover flex-shrink-0 ring-1 ring-gray-200"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-sm sm:text-base text-gray-900 truncate">{event.type}</div>
                          <div className="text-xs sm:text-sm text-gray-600 truncate">
                            {event.patientName ? (
                              <>
                                {event.patientName}
                                {event.patientPhone && ` • ${event.patientPhone}`}
                                {event.patientCity && ` • ${event.patientCity}`}
                              </>
                            ) : (
                              'Anonymous visitor'
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 sm:ml-4">
                        <button
                          onClick={(e) => {
                            e.preventDefault()
                            setSelectedPatient({
                              id: event.patientId, // Ensure event has patientId
                              name: event.patientName || 'Patient'
                            })
                            setMeetingModalOpen(true)
                          }}
                          className="flex items-center space-x-1 px-3 py-1 bg-primary-blue/10 hover:bg-primary-blue/20 text-primary-blue rounded-md text-xs font-medium transition-colors"
                        >
                          <Calendar className="w-3 h-3" />
                          <span>Schedule</span>
                        </button>
                        <div className="text-xs sm:text-sm text-gray-500">{timeAgo}</div>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="text-center py-6 sm:py-8 text-gray-500">
                <TrendingUp className="w-10 h-10 sm:w-12 sm:h-12 mx-auto mb-4 text-gray-400" />
                <p className="text-sm sm:text-base">No activity yet. Your leads will appear here.</p>
              </div>
            )}
          </div>
        </div>
      </div>
      <ScheduleMeetingModal
        isOpen={meetingModalOpen}
        onClose={() => setMeetingModalOpen(false)}
        patientId={selectedPatient.id}
        patientName={selectedPatient.name}
      />
    </div>
  )
}

export default function DashboardOverview() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-paper flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-blue mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    }>
      <DashboardContent />
    </Suspense>
  )
}

function getTimeAgo(date) {
  if (!date) return ''
  const now = new Date()
  const eventDate = new Date(date)
  const diff = now - eventDate
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)

  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  if (hours < 24) return `${hours}h ago`
  return `${days}d ago`
}

