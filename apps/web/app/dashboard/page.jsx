'use client'

import { useOAuthToken } from '@/hooks/useOAuthToken'
import { useEffect, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useDoctorStore } from '@/store/useDoctorStore'
import { fetchDoctorProfile } from '@/lib/doctorApi'
import { transformApiProfileToUI } from '@/lib/dataTransformers'
import DashboardSidebar from '@/components/doctor/DashboardSidebar'
import DoctorDashboardHome from '@/components/doctor/DoctorDashboardHome'


function DashboardContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { token: tokenFromUrl, pending: oauthPending } = useOAuthToken(searchParams)

  const doctorAuth = useDoctorStore((state) => state.doctorAuth)
  const setAuth = useDoctorStore((state) => state.setAuth)
  const doctorProfile = useDoctorStore((state) => state.doctorProfile)
  const setOnboarded = useDoctorStore((state) => state.setOnboarded)
  const [isHydrated, setIsHydrated] = useState(false)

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

  if (!isHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <p role="status" className="text-[15px] text-body">
          Loading...
        </p>
      </div>
    )
  }

  // Allow render if we have a token from URL to show something while syncing
  if ((!doctorAuth.isAuthed && !tokenFromUrl) || (doctorAuth.onboardingStep !== 'COMPLETE' && !doctorAuth.isOnboarded && !tokenFromUrl)) {
    return null
  }

  if (profileLoading) {
    return (
      <div className="min-h-screen bg-page">
        <DashboardSidebar />
        <div className="min-h-screen lg:ml-64">
          <div className="p-6 text-center text-[15px] text-body" role="status">
            Loading...
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-page">
      <DashboardSidebar />
      <div className="min-h-screen lg:ml-64">
        <DoctorDashboardHome />
      </div>
    </div>
  )
}

export default function DashboardOverview() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center bg-page">
        <p role="status" className="text-[15px] text-body">
          Loading...
        </p>
      </div>
    }>
      <DashboardContent />
    </Suspense>
  )
}
