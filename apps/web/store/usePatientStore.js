import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { clearSignedInData } from '@/lib/clearSignedInData'

export const usePatientStore = create(
  persist(
    (set, get) => ({
      // Active tab filter
      activeTab: 'FIND_SPECIALIST',

      // Search query
      searchQuery: '',

      // Consult mode filters
      selectedConsultModes: [],

      // Language filter
      selectedLanguage: '',

      // Saved doctors
      savedDoctorIds: [],

      // Viewed doctors (most recent first, max 50)
      viewedDoctors: [],

      // Intent events (for tracking)
      intentEvents: [],

      // Auth state
      isAuthed: false,
      userEmail: null,
      patientProfile: null,
      tempPatientId: null, // For multi-step signup persistence
      authModalOpen: false,
      authMode: 'login', // 'login' | 'register'
      authStep: 1, // 1: email, 2: OTP, 3: register form
      pendingAction: null, // { type: 'CALL' | 'WHATSAPP' | 'PROFILE' | 'SAVE' | 'REQUEST', doctorId }

      // Appointment requests
      requestDialogDoctorId: null, // the doctor whose request dialog is open
      requestedDoctorIds: [], // doctors asked during this visit

      // Find-doctors filters
      selectedConcern: '', // '' | AUDIOLOGIST | SPEECH_THERAPIST | CHILD_SPEECH | ADULT_SPEECH
      selectedCity: '',
      selectedDoctorType: '', // '' | AUDIOLOGIST | SPEECH_THERAPIST | BOTH
      selectedAge: '', // '' | INFANT | CHILD | ADOLESCENT | ADULT | OLDER_ADULT
      selectedMode: '', // '' | ONLINE | IN_PERSON
      selectedCountry: null, // null = the patient's own country (not chosen yet) | '' = all countries | IND | USA
      sortBy: '', // '' | experience_desc | experience_asc
      verifiedOnly: false,

      // Profile drawer state
      profileDrawerOpen: false,
      selectedDoctorId: null,

      // Actions
      setActiveTab: (tab) => set({ activeTab: tab }),

      setSearchQuery: (query) => set({ searchQuery: query }),

      setTempPatientId: (id) => set({ tempPatientId: id }),

      toggleConsultMode: (mode) =>
        set((state) => ({
          selectedConsultModes: state.selectedConsultModes.includes(mode)
            ? state.selectedConsultModes.filter((m) => m !== mode)
            : [...state.selectedConsultModes, mode],
        })),

      setSelectedLanguage: (language) => set({ selectedLanguage: language }),
      setSelectedConcern: (concern) => set({ selectedConcern: concern }),
      setSelectedCity: (city) => set({ selectedCity: city }),
      setSelectedDoctorType: (type) => set({ selectedDoctorType: type }),
      setSelectedAge: (age) => set({ selectedAge: age }),
      setSelectedMode: (mode) => set({ selectedMode: mode }),
      setSelectedCountry: (country) => set({ selectedCountry: country }),
      setSortBy: (sortBy) => set({ sortBy }),
      setVerifiedOnly: (verifiedOnly) => set({ verifiedOnly }),
      clearFilters: () => set({ selectedConcern: '', selectedCity: '', selectedLanguage: '', selectedDoctorType: '', selectedAge: '', selectedMode: '', selectedCountry: null, sortBy: '', verifiedOnly: false, searchQuery: '' }),

      // Remember what a signed-out visitor was trying to do, so it happens after they log in
      setPendingAction: (action) => set({ pendingAction: action }),

      openRequestDialog: (doctorId) => set({ requestDialogDoctorId: doctorId }),
      closeRequestDialog: () => set({ requestDialogDoctorId: null }),
      markRequested: (doctorId) =>
        set((state) => ({
          requestedDoctorIds: state.requestedDoctorIds.includes(doctorId) ? state.requestedDoctorIds : [...state.requestedDoctorIds, doctorId],
        })),

      toggleSavedDoctor: async (doctorId) => {
        const state = get()
        const isSaved = state.savedDoctorIds.includes(doctorId)
        const patientId = state.patientProfile?.patientId

        // Optimistic update
        set({
          savedDoctorIds: isSaved
            ? state.savedDoctorIds.filter((id) => id !== doctorId)
            : [...state.savedDoctorIds, doctorId],
        })

        // Call API if patient is authenticated
        if (patientId) {
          try {
            const { saveDoctor, unsaveDoctor } = await import('@/lib/patientApi')
            if (isSaved) {
              await unsaveDoctor(patientId, doctorId)
            } else {
              await saveDoctor(patientId, doctorId)
            }
            // API call successful, state already updated optimistically
          } catch (error) {
            // Revert optimistic update on error
            set({
              savedDoctorIds: state.savedDoctorIds, // Revert to original state
            })
            console.error('Failed to update saved doctors:', error)
            // Could show a toast/notification here
          }
        }
      },

      addIntentEvent: async (event) => {
        set((state) => ({
          intentEvents: [...state.intentEvents, { ...event, timestamp: Date.now() }],
        }))

        // Track event via API
        const { doctorId, type } = event
        const state = get()
        const patientId = state.patientProfile?.patientId

        try {
          const { trackLeadEvent } = await import('@/lib/doctorApi')
          // Map internal types to user-friendly types for display if needed
          let eventType = type
          if (type === 'WHATSAPP') eventType = 'Clicked WhatsApp'
          if (type === 'CALL') eventType = 'Clicked Call'
          if (type === 'VIEW_PROFILE') eventType = 'Profile View'
          if (type === 'SAVE_DOCTOR') eventType = 'Saved'

          if (eventType !== 'Saved' && eventType !== 'Profile View') { // Saved is handled by toggleSavedDoctor, Profile View by addViewedDoctor
            await trackLeadEvent(doctorId, eventType, patientId)
          }
        } catch (error) {
          console.error('Failed to track intent event:', error)
        }
      },

      // Auth actions
      openAuthModal: (mode, pendingAction) =>
        set({
          authModalOpen: true,
          authMode: mode,
          authStep: 1,
          pendingAction,
          tempPatientId: null, // Reset on open
        }),

      closeAuthModal: () =>
        set({
          authModalOpen: false,
          authStep: 1,
          pendingAction: null,
          tempPatientId: null,
        }),

      setAuthStep: (step) => set({ authStep: step }),

      setAuthMode: (mode) => set({ authMode: mode, authStep: 1 }),

      setAuthSuccess: (email, profile) => {
        if (profile?.patientId && typeof window !== 'undefined') {
          localStorage.setItem('patient_id', profile.patientId)
        }
        set({
          isAuthed: true,
          userEmail: email,
          patientProfile: profile,
          authModalOpen: false,
          authStep: 1,
          tempPatientId: null,
          activeTab: 'DASHBOARD',
        })
      },

      logout: () => {
        set({
          isAuthed: false,
          userEmail: null,
          patientProfile: null,
          savedDoctorIds: [],
          viewedDoctors: [],
          pendingAction: null,
          tempPatientId: null,
        })
        // Then wipe everything kept in the browser (Ask AI chats included) and reload the page fresh, so nothing of
        // this patient stays in memory or keeps calling the server
        clearSignedInData('/patients')
      },

      // Viewed doctors actions
      addViewedDoctor: async (doctorId) => {
        set((state) => {
          const current = state.viewedDoctors.filter((id) => id !== doctorId)
          return {
            viewedDoctors: [doctorId, ...current].slice(0, 50),
          }
        })

        // Track view via API
        const state = get()
        const patientId = state.patientProfile?.patientId

        try {
          const { trackLeadEvent } = await import('@/lib/doctorApi')
          await trackLeadEvent(doctorId, 'Profile View', patientId)
        } catch (e) {
          console.error('Failed to track view:', e)
        }
      },

      clearPendingAction: () => set({ pendingAction: null }),

      // Profile drawer actions
      openProfileDrawer: (doctorId) =>
        set({
          profileDrawerOpen: true,
          selectedDoctorId: doctorId,
        }),

      closeProfileDrawer: () =>
        set({
          profileDrawerOpen: false,
          selectedDoctorId: null,
        }),

      // Profile update
      updatePatientProfile: (profile) =>
        set({
          patientProfile: { ...get().patientProfile, ...profile },
        }),
    }),
    {
      name: 'patient-store',
      partialize: (state) => ({
        isAuthed: state.isAuthed,
        userEmail: state.userEmail,
        patientProfile: state.patientProfile,
        savedDoctorIds: state.savedDoctorIds,
        viewedDoctors: state.viewedDoctors,
        tempPatientId: state.tempPatientId,
        authModalOpen: state.authModalOpen,
        authMode: state.authMode,
        authStep: state.authStep,
        pendingAction: state.pendingAction, // finished after they sign in, even if they left to read their email
      }),
    }
  )
)
