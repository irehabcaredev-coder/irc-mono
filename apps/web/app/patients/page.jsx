'use client'

import { useOAuthToken } from '@/hooks/useOAuthToken'
import { parseJwt, accountKind } from '@/lib/jwt.mjs'
import { useQuery, useInfiniteQuery } from '@tanstack/react-query'
import Header from '@/components/patients/Header'
import Sidebar from '@/components/patients/Sidebar'
import AuthModal from '@/components/patients/AuthModal'
import DoctorProfile from '@/components/patients/DoctorProfile'
import RequestAppointmentDialog from '@/components/patients/RequestAppointmentDialog'
import SelectMenu from '@/components/ui/SelectMenu'
import FilterDialog, { DOCTOR_TYPES, SORT_OPTIONS } from '@/components/patients/FilterDialog'
import { CalendarDays, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { usePatientActivity } from '@/hooks/usePatientActivity'
import AppointmentCard from '@/components/patients/AppointmentCard'
import ChangeRequestDialog from '@/components/patients/ChangeRequestDialog'
import MessageThreadDialog from '@/components/MessageThreadDialog'

import CityPicker from '@/components/CityPicker'
import DoctorCard from '@/components/patients/DoctorCard'
import DashboardOverview from '@/components/patients/DashboardOverview'
import ChatInterface from '@/components/patients/ChatInterface'
import PatientAITools from '@/components/patients/PatientAITools'
import { usePatientStore } from '@/store/usePatientStore'
import { fetchAllDoctors } from '@/lib/doctorApi'
import { transformApiDoctorToCard } from '@/lib/dataTransformers'
import { BRAND_NAME } from '@/lib/brand'

import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, useRef, useCallback } from 'react'

const languages = ['English', 'Hindi', 'Bengali', 'Assamese', 'Tamil', 'Telugu', 'Marathi', 'Gujarati', 'Kannada', 'Malayalam', 'Punjabi', 'Urdu']

import { Suspense } from 'react'
import { withTitle } from '@/lib/doctorDisplay'
import { CONCERN_OPTIONS, isConcernValue, normalizeConcern } from '@/lib/patientConcerns.mjs'
import { AGE_OPTIONS, countryInSentence, countryName } from '@/lib/practiceOptions.mjs'
import { fetchPatientProfile } from '@/lib/patientApi'
import { patientViewUrl, tabForView, viewForTab } from '@/lib/patientViews'

// Doctors are loaded a page at a time as the patient scrolls, until every doctor has been shown
const PAGE_SIZE = 12

const LANGUAGE_OPTIONS = [{ value: '', label: 'Any language' }, ...languages.map((l) => ({ value: l, label: l }))]

function PatientsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { token: tokenFromUrl, pending: oauthPending } = useOAuthToken(searchParams)
  const searchFromUrl = searchParams.get('search')
  const tabFromUrl = searchParams.get('tab')
  const viewFromUrl = searchParams.get('view')
  const [isHydrated, setIsHydrated] = useState(false)

  const activeTab = usePatientStore((state) => state.activeTab)
  const searchQuery = usePatientStore((state) => state.searchQuery)
  const selectedLanguage = usePatientStore((state) => state.selectedLanguage)
  const savedDoctorIds = usePatientStore((state) => state.savedDoctorIds)
  const setSearchQuery = usePatientStore((state) => state.setSearchQuery)
  const setActiveTab = usePatientStore((state) => state.setActiveTab)
  const setSelectedLanguage = usePatientStore((state) => state.setSelectedLanguage)
  // A concern saved by an older version (or a bad link) counts as "All concerns"
  const selectedConcern = normalizeConcern(usePatientStore((state) => state.selectedConcern))
  const selectedCity = usePatientStore((state) => state.selectedCity)
  const setSelectedConcern = usePatientStore((state) => state.setSelectedConcern)
  const setSelectedCity = usePatientStore((state) => state.setSelectedCity)
  const clearFilters = usePatientStore((state) => state.clearFilters)
  const selectedDoctorType = usePatientStore((state) => state.selectedDoctorType)
  const setSelectedDoctorType = usePatientStore((state) => state.setSelectedDoctorType)
  const selectedAge = usePatientStore((state) => state.selectedAge)
  const setSelectedAge = usePatientStore((state) => state.setSelectedAge)
  const pickedCountry = usePatientStore((state) => state.selectedCountry)
  const setSelectedCountry = usePatientStore((state) => state.setSelectedCountry)
  const myPatientId = usePatientStore((state) => state.patientProfile?.patientId)
  const sortBy = usePatientStore((state) => state.sortBy)
  const setSortBy = usePatientStore((state) => state.setSortBy)
  const verifiedOnly = usePatientStore((state) => state.verifiedOnly)
  const setVerifiedOnly = usePatientStore((state) => state.setVerifiedOnly)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [aiMode, setAiMode] = useState('chat') // 'chat' | 'tools'
  const [aiTool, setAiTool] = useState('intake') // 'intake' | 'report' | 'practice' | 'screening'
  const [practicePrefill, setPracticePrefill] = useState(null)
  const setAuthSuccess = usePatientStore((state) => state.setAuthSuccess)
  const isAuthed = usePatientStore((state) => state.isAuthed)
  const openAuthModal = usePatientStore((state) => state.openAuthModal)
  const setAuthStep = usePatientStore((state) => state.setAuthStep)
  const setTempPatientId = usePatientStore((state) => state.setTempPatientId)

  // Wait for hydration
  useEffect(() => {
    setIsHydrated(true)
  }, [])

  // Pick up the concern and city chosen in the home page search
  useEffect(() => {
    if (searchFromUrl || tabFromUrl) {
      if (searchFromUrl) setSelectedCity(searchFromUrl)
      if (tabFromUrl) {
        setSelectedConcern(tabFromUrl)
        setActiveTab('FIND_SPECIALIST')
      }
      router.replace(tabFromUrl ? patientViewUrl('FIND_SPECIALIST') : '/patients')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchFromUrl, tabFromUrl])

  // A signed-in patient who opens or reloads the page lands on their dashboard,
  // unless they arrived from the home page search or are finishing something they started signed out
  const openedDashboard = useRef(false)
  // Lists wait until the starting tab is settled, so a signed-in patient does not load a doctor list they never see
  const [tabReady, setTabReady] = useState(false)
  useEffect(() => {
    if (!isHydrated) return
    if (isAuthed && !openedDashboard.current) {
      openedDashboard.current = true
      if (tabForView(viewFromUrl)) setActiveTab(tabForView(viewFromUrl))
      else if (!searchFromUrl && !tabFromUrl && !usePatientStore.getState().pendingAction) setActiveTab('DASHBOARD')
    }
    setTabReady(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHydrated, isAuthed])

  // The address follows the section: a tap on a section adds a step to the browser history, so Back returns to the
  // section before it. The first address of a visit is replaced instead, so Back still leaves the page.
  useEffect(() => {
    if (!tabReady || !isAuthed || oauthPending || tokenFromUrl || searchFromUrl || tabFromUrl) return
    const view = viewForTab(activeTab)
    if (!view) return
    const current = new URLSearchParams(window.location.search).get('view')
    if (current === view) return
    if (current) router.push(patientViewUrl(activeTab), { scroll: false })
    else router.replace(patientViewUrl(activeTab), { scroll: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, tabReady, isAuthed])

  // ...and the section follows the address, when Back or Forward changes it
  const lastView = useRef(viewFromUrl)
  useEffect(() => {
    const previous = lastView.current
    lastView.current = viewFromUrl
    if (!tabReady || !isAuthed) return
    const tab = tabForView(viewFromUrl) || (previous ? 'DASHBOARD' : null)
    if (tab && tab !== usePatientStore.getState().activeTab) setActiveTab(tab)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewFromUrl])

  // Handle Auth
  useEffect(() => {
    if (!isHydrated || oauthPending) return

    if (tokenFromUrl) {
      const decoded = parseJwt(tokenFromUrl)

      // A doctor's sign-in can land on this page. Send them to their own dashboard instead of treating them as a patient.
      if (accountKind(decoded) === 'doctor') {
        localStorage.setItem('doctor_token', tokenFromUrl)
        router.replace('/dashboard')
        return
      }

      localStorage.setItem('patient_token', tokenFromUrl)
      if (decoded && decoded.email) {
        const pId = decoded.patientId || decoded.id

        // Check user status flags from URL
        const isNewUser = searchParams.get('isNewUser') === 'true'
        const isReturningIncompleteUser = searchParams.get('isReturningIncompleteUser') === 'true'

        console.log('Google Auth Debug:', {
          isNewUser,
          isReturningIncompleteUser,
          pId,
          email: decoded.email,
          decoded
        })

        const onboardingStep = decoded.onboardingStep
        const isIncomplete = onboardingStep && onboardingStep !== 'COMPLETE'

        if ((isNewUser || isReturningIncompleteUser || isIncomplete) && pId) {
          console.log('Google Auth: Incomplete User Flow Triggered', { onboardingStep })

          // Mark as authenticated first so profile is available
          setAuthSuccess(decoded.email, {
            patientId: pId,
            name: decoded.name,
            email: decoded.email,
            onboardingStep: onboardingStep || 'PERSONAL_INFO_COMPLETE'
          })

          // Ensure modal opens even if setAuthSuccess closed it
          setTimeout(() => {
            openAuthModal('register')
            setTempPatientId(pId)
            setAuthStep(3)
          }, 100)
        } else if (pId) {
          console.log('Google Auth: Complete User Flow Triggered')
          setAuthSuccess(decoded.email, {
            patientId: pId,
            name: decoded.name,
            email: decoded.email,
            onboardingStep: 'COMPLETE'
          })
        } else {
          console.error('Google Auth: No pId found in token', decoded)
        }

        // Clear token from URL to clean up
        // Use timeout to ensure state updates propagate
        setTimeout(() => {
          router.replace('/patients')
        }, 500)
      }
    }
  }, [isHydrated, oauthPending, tokenFromUrl, searchParams, setAuthSuccess, router, openAuthModal, setAuthStep, setTempPatientId])

  // The API turns the chosen concern into the clinical expertise it means (see concerns.ts)
  const getSpecialtyFromTab = (tab) => (isConcernValue(tab) ? tab : undefined)

  // Specialists are registered to practise in one country, so a signed-in patient starts on their own country. They can
  // pick another, or all countries (picking sets it; clearing it goes back to all, not to the default).
  const { data: myCountry } = useQuery({
    queryKey: ['patientCountry', myPatientId],
    queryFn: async () => (await fetchPatientProfile(myPatientId))?.data?.country || '',
    enabled: !!isAuthed && !!myPatientId,
    staleTime: 10 * 60 * 1000,
  })
  const selectedCountry = pickedCountry === null ? myCountry || '' : pickedCountry

  // The doctor list shows on every tab except the patient's dashboard, Ask AI and appointments
  const listShown = tabReady && activeTab !== 'APPOINTMENTS' && !(isAuthed && (activeTab === 'DASHBOARD' || activeTab === 'CHAT_AI'))
  const listSpecialty = selectedConcern || getSpecialtyFromTab(activeTab)
  const listSaved = activeTab === 'SAVED_DOCTORS' ? 'true' : undefined

  // Does the chosen city have any doctors for the other filters? If not, the list shows doctors from other cities
  // instead of an empty page.
  const specialtyForQuery = selectedConcern || getSpecialtyFromTab(activeTab)
  const { data: cityMatches, isLoading: probing } = useQuery({
    queryKey: ['cityProbe', selectedCity, specialtyForQuery, selectedDoctorType, selectedAge, selectedCountry, verifiedOnly, selectedLanguage, searchQuery],
    queryFn: async () => {
      const response = await fetchAllDoctors({
        page: 1,
        limit: 1,
        search: [selectedCity, searchQuery].filter(Boolean).join(' '),
        specialty: specialtyForQuery,
        doctorType: selectedDoctorType || undefined,
        age: selectedAge || undefined,
        country: selectedCountry || undefined,
        lang: selectedLanguage || undefined,
        verifiedOnly: verifiedOnly || undefined,
        usePatientToken: true,
      })
      return response?.meta?.total ?? response?.count ?? (Array.isArray(response?.data) ? response.data.length : 0)
    },
    enabled: !!selectedCity && listShown && activeTab !== 'SAVED_DOCTORS',
  })
  const showingOtherCities = !!selectedCity && cityMatches === 0
  const effectiveCity = showingOtherCities ? '' : selectedCity

  // Fetch all doctors from API with pagination AND filters
  const {
    data: infiniteData,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage
  } = useInfiniteQuery({
    // The key holds only what changes the request, so switching tabs or saving a doctor does not fetch the same list
    // again (the saved list is the one exception: it changes when a doctor is saved)
    queryKey: ['allDoctorsInfinite', listSpecialty, listSaved, effectiveCity, selectedDoctorType, selectedAge, selectedCountry, sortBy, verifiedOnly, searchQuery, selectedLanguage, listSaved ? savedDoctorIds : null],
    queryFn: async ({ pageParam = 1 }) => {
      const specialty = listSpecialty
      const saved = listSaved

      const response = await fetchAllDoctors({
        page: pageParam,
        limit: PAGE_SIZE,
        search: [effectiveCity, searchQuery].filter(Boolean).join(' '),
        specialty,
        doctorType: selectedDoctorType || undefined,
        age: selectedAge || undefined,
        country: selectedCountry || undefined,
        sortBy: sortBy || undefined,
        verifiedOnly: verifiedOnly || undefined,
        lang: selectedLanguage || undefined,
        saved,
        usePatientToken: true,
      })

      // Normalize response structure
      let docs = []
      let total = 0

      if (Array.isArray(response)) {
        docs = response
      } else if (response.data && Array.isArray(response.data)) {
        docs = response.data
        total = response.count || response.meta?.total || 0
      } else if (response.data) {
        // Maybe response.data IS the array (if apiGet returns body directly)
        docs = Array.isArray(response.data) ? response.data : []
      }

      return { doctors: docs, total }
    },
    getNextPageParam: (lastPage, allPages) => {
      const loadedCount = allPages.flatMap(p => p.doctors).length
      if (lastPage.total && loadedCount < lastPage.total) {
        return allPages.length + 1
      }
      // Fallback: if we got a full page, try next.
      return lastPage.doctors.length === PAGE_SIZE ? allPages.length + 1 : undefined
    },
    // With a city chosen, wait to learn whether that city has doctors before asking for the list
    enabled: listShown && (!selectedCity || !probing),
  })
  const listLoading = isLoading || probing

  // Flatten the doctors from all pages (These are ALREADY filtered by backend)
  const allDoctorsRaw = infiniteData?.pages.flatMap(page => page.doctors) || []

  // Transform API doctors to card format
  const doctors = allDoctorsRaw.map(transformApiDoctorToCard).filter(Boolean)



  const renderContent = () => {
    if (activeTab === 'DASHBOARD' && isAuthed) {
      return <DashboardOverview />
    }

    if (activeTab === 'CHAT_AI' && isAuthed) {
      return (
        <div>
          <div className="mx-auto flex max-w-[920px] flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-6 lg:px-8">
            <h1 className="text-[22px] font-bold leading-[1.2] text-ink">Ask AI</h1>
            <div role="tablist" aria-label="AI workspace mode" className="inline-flex rounded-control border border-line bg-surface p-1">
              <button
                type="button"
                role="tab"
                aria-selected={aiMode === 'chat'}
                onClick={() => setAiMode('chat')}
                className={`min-h-[36px] rounded-control px-3.5 text-[13px] font-semibold transition-colors ${
                  aiMode === 'chat' ? 'bg-primary-light text-primary' : 'text-ink hover:bg-subtle'
                }`}
              >
                Chat
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={aiMode === 'tools'}
                onClick={() => setAiMode('tools')}
                className={`min-h-[36px] rounded-control px-3.5 text-[13px] font-semibold transition-colors ${
                  aiMode === 'tools' ? 'bg-primary-light text-primary' : 'text-ink hover:bg-subtle'
                }`}
              >
                Care tools
              </button>
            </div>
          </div>
          {aiMode === 'tools' ? (
            <PatientAITools
              key={practicePrefill ? `plan-${practicePrefill.id}` : aiTool}
              initialTool={practicePrefill ? 'practice' : aiTool}
              prefillPractice={practicePrefill}
            />
          ) : (
            // Shorter than on its own page: the title and the Chat / Care tools switch sit above it
            <ChatInterface heightClass="h-[calc(100dvh-15.5rem)] lg:h-[calc(100dvh-10rem)]" />
          )}
        </div>
      )
    }

    if (activeTab === 'APPOINTMENTS') {
      return (
        <div className="mx-auto max-w-[920px] px-4 pb-16 pt-8 sm:px-6 lg:px-8">
          <h1 className="text-[28px] font-bold leading-[1.2] text-ink sm:text-[32px]">My appointments</h1>
          <div className="mt-6">
            <PatientAppointments
              openAuthModal={openAuthModal}
              isAuthed={isAuthed}
              onAskAiPlan={(apt) => {
                const plan = [
                  apt.summary && `Summary: ${apt.summary}`,
                  apt.prescription && `Prescription / exercises: ${apt.prescription}`,
                  apt.medicines && `Medicines: ${apt.medicines}`,
                ].filter(Boolean).join('\n\n')
                setPracticePrefill({ id: apt.id, plan, doctorName: withTitle(apt.doctor?.name || 'your specialist') })
                setAiMode('tools')
                setActiveTab('CHAT_AI')
              }}
            />
          </div>
        </div>
      )
    }

    // Default: Doctor Search/List View
    const total = infiniteData?.pages?.[0]?.total || 0
    const hasFilters = !!(selectedConcern || selectedCity || selectedLanguage || selectedDoctorType || selectedAge || pickedCountry || sortBy || verifiedOnly || searchQuery)
    // The Filters button counts only what lives inside it
    const extraFilterCount = [selectedLanguage, selectedDoctorType, selectedAge, selectedCountry, sortBy, verifiedOnly, searchQuery].filter(Boolean).length
    const labelOf = (options, value) => options.find((o) => o.value === value)?.label
    const activeChips = [
      selectedLanguage && { key: 'language', label: selectedLanguage, clear: () => setSelectedLanguage('') },
      selectedDoctorType && { key: 'type', label: labelOf(DOCTOR_TYPES, selectedDoctorType), clear: () => setSelectedDoctorType('') },
      selectedAge && { key: 'age', label: `Age: ${labelOf(AGE_OPTIONS, selectedAge)}`, clear: () => setSelectedAge('') },
      selectedCountry && { key: 'country', label: countryName(selectedCountry), clear: () => setSelectedCountry('') },
      verifiedOnly && { key: 'verified', label: 'Verified only', clear: () => setVerifiedOnly(false) },
      sortBy && { key: 'sort', label: labelOf(SORT_OPTIONS, sortBy), clear: () => setSortBy('') },
      searchQuery && { key: 'name', label: `Name: ${searchQuery}`, clear: () => setSearchQuery('') },
    ].filter(Boolean)
    const filterLabel = 'mb-1.5 block text-[13px] font-medium text-ink'
    const filterInput =
      'w-full min-h-[48px] rounded-control border border-line-input bg-surface px-3 text-[16px] text-ink hover:border-muted focus-visible:border-primary'

    return (
      <div className="mx-auto max-w-[920px] px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="text-[28px] font-bold leading-[1.2] text-ink sm:text-[32px]">Find a specialist</h1>
          {isAuthed && (
            <button
              type="button"
              onClick={() => {
                setPracticePrefill(null)
                setAiTool('screening')
                setAiMode('tools')
                setActiveTab('CHAT_AI')
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-semibold text-primary hover:text-primary-hover"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Not sure who to see? Quick self-check
            </button>
          )}
        </div>

        {/* The two things most people filter by sit in the row; everything else is behind the Filters button */}
        <form
          role="search"
          aria-label="Find a specialist"
          onSubmit={(e) => e.preventDefault()}
          className="mt-6 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
        >
          <div>
            <label htmlFor="filter-concern" className={filterLabel}>
              How can we help you?
            </label>
            <SelectMenu id="filter-concern" value={selectedConcern} onChange={setSelectedConcern} options={CONCERN_OPTIONS} />
          </div>
          <div>
            <label htmlFor="filter-city" className={filterLabel}>
              City
            </label>
            <CityPicker
              id="filter-city"
              value={selectedCity}
              allowAdd={false}
              onSelect={({ name }) => setSelectedCity(name)}
              onClear={() => setSelectedCity('')}
              placeholder="Any city"
              className={filterInput}
            />
          </div>
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            className="relative flex min-h-[48px] items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-5 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle"
            aria-haspopup="dialog"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Filters
            {extraFilterCount > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5 text-[13px] font-semibold text-white tabular">
                {extraFilterCount}
              </span>
            )}
          </button>
        </form>

        {/* What is switched on, each one removable */}
        {activeChips.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Active filters">
            {activeChips.map((chip) => (
              <li key={chip.key}>
                <button
                  type="button"
                  onClick={chip.clear}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-control bg-primary-light px-3 text-[13px] font-semibold text-primary transition-colors hover:brightness-95"
                  aria-label={`Remove filter: ${chip.label}`}
                >
                  {chip.label}
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {/* How many, and a way back */}
        <div className="mt-6 flex min-h-[44px] items-center justify-between gap-4 border-b border-line pb-3">
          <p className="text-[15px] text-body" aria-live="polite">
            {listLoading ? 'Finding specialists...' : total > 0 ? `${total} ${total === 1 ? 'specialist' : 'specialists'}${showingOtherCities ? ' in other cities' : selectedCity ? ` in ${selectedCity}` : ''}` : ''}
            {!listLoading && total > 1 && (
              <span className="block text-[13px] text-muted">
                Verified specialists first, then {sortBy === 'experience_asc' ? 'the least' : 'the most'} experienced.
              </span>
            )}
          </p>
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="min-h-[44px] rounded-control px-2 text-[14px] font-semibold text-primary hover:text-primary-hover">
              Clear filters
            </button>
          )}
        </div>

        <FilterDialog
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          languageOptions={LANGUAGE_OPTIONS}
          resultCount={total}
          values={{ language: selectedLanguage, doctorType: selectedDoctorType, age: selectedAge, country: selectedCountry, sortBy, verifiedOnly, name: searchQuery }}
          onChange={(change) => {
            if ('language' in change) setSelectedLanguage(change.language)
            if ('doctorType' in change) setSelectedDoctorType(change.doctorType)
            if ('age' in change) setSelectedAge(change.age)
            if ('country' in change) setSelectedCountry(change.country)
            if ('sortBy' in change) setSortBy(change.sortBy)
            if ('verifiedOnly' in change) setVerifiedOnly(change.verifiedOnly)
            if ('name' in change) setSearchQuery(change.name)
          }}
          onClear={clearFilters}
        />

        {showingOtherCities && !listLoading && total > 0 && (
          <div role="status" className="mt-6 rounded-card border border-line bg-surface p-4 sm:p-5">
            <p className="text-[15px] font-semibold text-ink">No specialists found in {selectedCity}</p>
            <p className="mt-1 text-[14px] leading-[1.5] text-body">
              Here are specialists in other cities who match your other filters.
            </p>
            <button
              type="button"
              onClick={() => setSelectedCity('')}
              className="mt-2 min-h-[44px] rounded-control px-1 text-[14px] font-semibold text-primary hover:text-primary-hover"
            >
              Clear the city
            </button>
          </div>
        )}

        <div className="mt-6">
          {listLoading ? (
            <div className="space-y-4" aria-busy="true" aria-label="Loading specialists">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-[230px] animate-pulse rounded-card border border-line bg-subtle" />
              ))}
            </div>
          ) : doctors.length > 0 ? (
            <div className="space-y-4">
              {doctors.map((doctor) => (
                <DoctorCard key={doctor.id} doctor={doctor} />
              ))}

              {/* More load by themselves as you scroll; the button is for anyone who prefers to press it */}
              <InfiniteScrollTrigger hasNextPage={hasNextPage} fetchNextPage={fetchNextPage} isFetchingNextPage={isFetchingNextPage} />
              {hasNextPage ? (
                <div className="text-center">
                  <p className="text-[14px] text-muted tabular" aria-live="polite">
                    Showing {doctors.length} of {total}
                  </p>
                  <button
                    type="button"
                    onClick={() => fetchNextPage()}
                    disabled={isFetchingNextPage}
                    className="mt-3 min-h-[48px] rounded-control border border-line-strong bg-surface px-6 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle disabled:opacity-60"
                  >
                    {isFetchingNextPage ? 'Loading...' : 'Show more specialists'}
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="rounded-card border border-line bg-surface px-6 py-12 text-center">
              <h2 className="text-[18px] font-semibold text-ink">No specialists match these filters</h2>
              <p className="mt-2 text-[15px] text-body">
                {selectedCountry
                  ? `You are looking at specialists in ${countryInSentence(selectedCountry)} only. You can also look in all countries.`
                  : 'Try a different city or language, or clear the filters to see everyone.'}
              </p>
              {selectedCountry && (
                <button
                  type="button"
                  onClick={() => setSelectedCountry('')}
                  className="mt-5 min-h-[48px] rounded-control bg-primary px-5 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed sm:mr-2"
                >
                  Look in all countries
                </button>
              )}
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-5 min-h-[44px] rounded-control border border-line-strong bg-surface px-5 text-[14px] font-semibold text-ink hover:bg-subtle"
                >
                  Clear filters
                </button>
              )}
              <InfiniteScrollTrigger hasNextPage={hasNextPage} fetchNextPage={fetchNextPage} isFetchingNextPage={isFetchingNextPage} />
            </div>
          )}
        </div>

        <p className="mt-10 border-t border-line pt-6 text-center text-[13px] text-muted">
          {BRAND_NAME} does not provide medical advice. Please consult a licensed professional.
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-page">
      <Header />
      {/* Signed-in patients get the side menu; a signed-out visitor just sees the list, full width */}
      {isHydrated && isAuthed && <Sidebar />}
      <AuthModal />
      <DoctorProfile />
      <RequestAppointmentDialog />

      <main className={`pt-16 ${isHydrated && isAuthed ? 'pb-28 lg:pb-0 lg:pl-64' : ''}`}>
        {renderContent()}
      </main>
    </div>
  )
}

export default function PatientsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-paper flex items-center justify-center">Loading...</div>}>
      <PatientsContent />
    </Suspense>
  )
}


function PatientAppointments({ isAuthed, openAuthModal, onAskAiPlan }) {
  const router = useRouter()
  const setActiveTab = usePatientStore((state) => state.setActiveTab)
  const { stage } = usePatientActivity()
  // All hooks come before the early returns below (loading, error), or React crashes when they change
  const [thread, setThread] = useState(null)
  const [changeFor, setChangeFor] = useState(null)
  // Import dynamically inside component or use a hook to avoid circular dependency issues if any
  // But standard import is fine. We need to import API function.

  const {
    data: appointmentsData,
    isLoading,
    error
  } = useQuery({
    queryKey: ['patientAppointments'],
    queryFn: async () => {
      const { getPatientAppointments } = await import('@/lib/patientApi')
      return getPatientAppointments({ page: 1, limit: 50 }) // Fetch up to 50 for now
    },
    enabled: !!isAuthed,
    retry: false
  })

  if (!isAuthed) {
    return (
      <section className="rounded-card border border-line bg-surface p-6 text-center sm:p-10">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-light text-primary">
          <CalendarDays className="h-6 w-6" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-[22px] font-bold leading-[1.25] text-ink">Log in to see your appointments</h2>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-[1.55] text-body">Your video consultations and follow-ups are kept in your account.</p>
        <button type="button" onClick={() => openAuthModal('login')} className="mt-6 min-h-[48px] rounded-control bg-primary px-6 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed">
          Log in
        </button>
      </section>
    )
  }

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2" aria-busy="true" aria-label="Loading">
        {[1, 2].map((i) => (
          <div key={i} className="h-[190px] animate-pulse rounded-card border border-line bg-subtle" />
        ))}
      </div>
    )
  }

  const appointments = appointmentsData?.data || []
  // Still to come (or live) first, soonest at the top; then finished ones, newest first
  const endOf = (a) => new Date(a.scheduledEnd || a.scheduledAt).getTime()
  const upcomingList = appointments.filter((a) => a.status !== 'CANCELLED' && endOf(a) > Date.now()).sort((x, y) => new Date(x.scheduledAt) - new Date(y.scheduledAt))
  const pastList = appointments.filter((a) => !upcomingList.includes(a)).sort((x, y) => new Date(y.scheduledAt) - new Date(x.scheduledAt))

  if (appointments.length === 0) {
    // A new patient has no separate "Find doctors" place; their dashboard is the search
    const findDoctors = () => setActiveTab(stage === 'ACTIVE' ? 'FIND_SPECIALIST' : 'DASHBOARD')
    return (
      <section className="rounded-card border border-line bg-surface p-6 text-center sm:p-10">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-light text-primary">
          <CalendarDays className="h-6 w-6" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-[22px] font-bold leading-[1.25] text-ink">No appointments yet</h2>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-[1.55] text-body">
          Find a specialist and request an appointment. When the specialist confirms a time, it shows up here.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <button type="button" onClick={findDoctors} className="min-h-[48px] rounded-control bg-primary px-6 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed">
            Find a specialist
          </button>
          <button type="button" onClick={() => setActiveTab('CHAT_AI')} className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-6 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Ask AI
          </button>
        </div>
      </section>
    )
  }

  return (
    <div className="space-y-10">
      {[['Upcoming', upcomingList], ['Past', pastList]].map(([title, list]) =>
        list.length === 0 ? null : (
          <section key={title} aria-labelledby={`apts-${title}`}>
            <h2 id={`apts-${title}`} className="text-[20px] font-semibold text-ink">
              {title}
            </h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {list.map((apt) => (
                <AppointmentCard
                  key={apt.id}
                  appointment={apt}
                  onJoin={(id) => router.push(`/meeting/${id}`)}
                  onNote={(a, tab) => setThread({ id: a.doctorId, name: withTitle(a.doctor?.name || 'your specialist'), tab })}
                  onChange={setChangeFor}
                  onAskAiPlan={onAskAiPlan}
                />
              ))}
            </div>
          </section>
        ),
      )}
      {thread && <MessageThreadDialog otherId={thread.id} otherName={thread.name} initialTab={thread.tab} asPatient onClose={() => setThread(null)} />}
      {changeFor && <ChangeRequestDialog appointment={changeFor} doctorName={withTitle(changeFor.doctor?.name || 'your specialist')} onClose={() => setChangeFor(null)} />}
    </div>
  )
}

function InfiniteScrollTrigger({ hasNextPage, fetchNextPage, isFetchingNextPage }) {
  const sentinelRef = useRef(null)

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || !hasNextPage) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isFetchingNextPage) {
          fetchNextPage()
        }
      },
      { threshold: 0, rootMargin: '300px' }
    )

    observer.observe(sentinel)

    return () => {
      if (sentinel) observer.unobserve(sentinel)
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  if (!hasNextPage) return null

  // Invisible: when it scrolls near the screen, the next page loads. The visible controls are in the list footer.
  return <div ref={sentinelRef} className="h-px w-full" aria-hidden="true" />
}
