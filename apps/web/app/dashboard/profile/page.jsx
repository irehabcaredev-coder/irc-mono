'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BadgeCheck, ExternalLink, LogOut, MessageSquare } from 'lucide-react'
import { useDoctorStore } from '@/store/useDoctorStore'
import { fetchDoctorProfile, removeDoctorAvatar, updateMyProfile, uploadCredential, uploadDoctorAvatar, fetchCredentialStatus } from '@/lib/doctorApi'
import { countryOf, suggestTimezone, timezoneLabel } from '@/lib/countryConfig'
import BankDetailsTab from '@/components/doctor/profile/BankDetailsTab'
import { mapDaysFromAPI, mapDaysToAPI, mapGenderFromAPI, mapGenderToAPI, transformApiProfileToUI } from '@/lib/dataTransformers'
import { DAYS, GENDERS, SPECIALTY_OPTIONS, normalizeSpecialty, specialtyName } from '@/lib/doctorOptions'
import { AGE_OPTIONS, MODE_OPTIONS, agesText, modesText } from '@/lib/practiceOptions.mjs'
import ChoiceChips from '@/components/doctor/ChoiceChips'
import { isValidE164, PHONE_ERROR } from '@/lib/phone'
import DashboardSidebar from '@/components/doctor/DashboardSidebar'
import SectionCard, { ChipGroup, Fact, errCls, fieldCls, labelCls } from '@/components/doctor/profile/SectionCard'
import ConcernsSection from '@/components/doctor/ConcernsSection'
import ShareProfileSection from '@/components/doctor/ShareProfileSection'
import DeleteAccountSection from '@/components/doctor/DeleteAccountSection'
import FeedbackModal from '@/components/doctor/FeedbackModal'
import AvatarUpload from '@/components/AvatarUpload'
import SelectMenu from '@/components/ui/SelectMenu'
import PhoneInput from '@/components/PhoneInput'
import CityPicker from '@/components/CityPicker'
import GetVerifiedCard from '@/components/doctor/GetVerifiedCard'
import TimeSelect, { hoursSummary } from '@/components/ui/TimeSelect'
import { experienceError } from '@/lib/experience.mjs'

const timingParts = (t) => {
  const [from = '', to = ''] = String(t || '').split('-')
  return { from, to }
}
const clock = (hhmm) => {
  if (!hhmm) return ''
  const [h, m] = hhmm.split(':').map(Number)
  return new Date(2000, 0, 1, h, m).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
}
const fail = (message) => {
  throw new Error(message)
}

export default function ProfilePage() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const doctorAuth = useDoctorStore((state) => state.doctorAuth)
  const logout = useDoctorStore((state) => state.logout)
  const setOnboarded = useDoctorStore((state) => state.setOnboarded)
  const [isHydrated, setIsHydrated] = useState(false)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [tab, setTab] = useState('profile') // 'profile' | 'bank'
  const [certStatus, setCertStatus] = useState(null)
  const [certError, setCertError] = useState('')

  useEffect(() => setIsHydrated(true), [])
  useEffect(() => {
    if (!isHydrated) return
    if (!doctorAuth.isAuthed) router.push('/auth')
  }, [doctorAuth, router, isHydrated])

  const { data: profile, isLoading } = useQuery({
    queryKey: ['doctorProfile', doctorAuth.doctorId],
    queryFn: () => fetchDoctorProfile(doctorAuth.doctorId),
    select: (r) => r?.data,
    enabled: !!doctorAuth.doctorId && doctorAuth.isAuthed,
  })

  // Other screens read the name and details from the saved copy in the browser; keep it in step with the server
  useEffect(() => {
    if (profile?.country === 'USA') fetchCredentialStatus().then((r) => setCertStatus(r?.data?.status || null)).catch(() => {})
  }, [profile?.country])

  useEffect(() => {
    if (profile) {
      const ui = transformApiProfileToUI(profile)
      if (ui) setOnboarded(ui)
    }
  }, [profile, setOnboarded])

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['doctorProfile', doctorAuth.doctorId] })
  const patch = async (fields) => {
    await updateMyProfile(fields)
    await refresh()
  }

  if (!isHydrated || !doctorAuth.isAuthed) return null

  const verified = !!(profile?.rciRegistrationId || profile?.rciCardVerifiedAt || profile?.rciVerified)
  const country = profile?.country || 'IND'
  const cfg = countryOf(country)
  const usa = country === 'USA'
  const specialty = normalizeSpecialty(profile?.specialty) || profile?.specialty || ''
  // Days in week order, whatever order they were saved in
  const days = mapDaysFromAPI(profile?.availableDays || []).sort((a, b) => DAYS.indexOf(a) - DAYS.indexOf(b))
  const { from, to } = timingParts(profile?.availableTiming)
  const place = [profile?.locality, profile?.city].filter(Boolean).join(', ')

  const handleLogout = () => {
    logout()
    router.push('/')
  }

  return (
    <div className="min-h-screen bg-page">
      <DashboardSidebar />
      <div className="min-h-screen lg:ml-64">
        <div className="mx-auto max-w-[760px] px-4 pb-16 pt-4 sm:px-6 lg:px-8 lg:pt-8">
          <h1 className="text-[24px] font-bold leading-[1.2] text-ink sm:text-[28px] lg:text-[32px]">Profile</h1>

          {isLoading || !profile ? (
            <div className="mt-6 space-y-4" aria-busy="true" aria-label="Loading">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-40 animate-pulse rounded-card border border-line bg-subtle" />
              ))}
            </div>
          ) : (
            <div className="mt-5 space-y-5 sm:space-y-6">
              <div role="tablist" aria-label="Profile sections" className="flex gap-2">
                {[['profile', 'Profile'], ['bank', 'Bank details']].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    onClick={() => setTab(id)}
                    className={`min-h-[44px] rounded-control border px-4 text-[14px] font-semibold transition-colors ${tab === id ? 'border-primary bg-primary-light text-primary' : 'border-line-strong bg-surface text-ink hover:bg-subtle'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <section className="rounded-card border border-line bg-surface p-4 sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[22px] font-bold leading-[1.25] text-ink">{profile.name || 'Your name'}</p>
                  {verified ? (
                    <span className="inline-flex items-center gap-1 rounded-sm bg-success-light px-2 py-0.5 text-[13px] font-semibold text-success-text">
                      <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Verified
                    </span>
                  ) : usa ? null : (
                    <span className="rounded-sm bg-warning-light px-2 py-0.5 text-[13px] font-semibold text-warning-text">Verification pending</span>
                  )}
                </div>
                <p className="mt-1 text-[15px] text-body">{[specialtyName(specialty), place].filter(Boolean).join(' · ')}</p>
                {!verified && !usa && (
                  <p className="mt-2 text-[14px] text-body">
                    Not verified yet.{' '}
                    <a href="#verify" className="font-semibold text-primary hover:text-primary-hover">
                      How to get verified
                    </a>
                  </p>
                )}
                <Link href={`/doctor/${doctorAuth.doctorId}`} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-[44px] items-center gap-2 text-[14px] font-semibold text-primary hover:text-primary-hover">
                  See how patients see your profile
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </Link>
                {tab === 'profile' && (
                  <div className="mt-4 border-t border-line pt-5">
                    <AvatarUpload
                      name={profile.name || 'Doctor'}
                      fallback="DR"
                      src={profile.profileImageUrl || null}
                      hint="A clear, friendly photo helps patients recognize you. JPG, PNG or WebP, up to 30 MB."
                      onUpload={uploadDoctorAvatar}
                      onRemove={removeDoctorAvatar}
                      onChanged={async () => {
                        await refresh()
                        queryClient.invalidateQueries({ queryKey: ['doctors'] })
                      }}
                    />
                  </div>
                )}
              </section>

              {tab === 'bank' ? (
                <BankDetailsTab />
              ) : (
                <>
              {!verified && !usa && <GetVerifiedCard onVerified={refresh} />}

              <SectionCard
                id="personal"
                title="About you"
                hint="Your phone and WhatsApp numbers are shown on your public profile."
                view={() => (
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <Fact label="Name">{profile.name}</Fact>
                    <Fact label="Age">{profile.age}</Fact>
                    <Fact label="Gender">{mapGenderFromAPI(profile.gender || '')}</Fact>
                    <Fact label="Languages">{(profile.languages || []).join(', ')}</Fact>
                    <Fact label="Phone">{profile.contactNumber}</Fact>
                    <Fact label="WhatsApp">{profile.whatsappNumber}</Fact>
                  </dl>
                )}
                start={() => ({ name: profile.name || '', age: profile.age ?? '', gender: mapGenderFromAPI(profile.gender || ''), languages: profile.languages || [], contactNumber: profile.contactNumber || '', whatsappNumber: profile.whatsappNumber || '' })}
                form={(d, set) => (
                  <>
                    <div>
                      <label htmlFor="pf-name" className={labelCls}>
                        Name
                      </label>
                      <input id="pf-name" value={d.name} onChange={(e) => set({ name: e.target.value })} disabled={verified} aria-describedby={verified ? 'pf-name-note' : undefined} className={fieldCls} />
                      {verified && (
                        <p id="pf-name-note" className="mt-1.5 text-[13px] text-muted">
                          Your name is verified. Contact support if it needs to change.
                        </p>
                      )}
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <label htmlFor="pf-age" className={labelCls}>
                          Age
                        </label>
                        <input id="pf-age" type="number" inputMode="numeric" value={d.age} onChange={(e) => set({ age: e.target.value })} className={fieldCls} />
                      </div>
                      <div>
                        <label htmlFor="pf-gender" className={labelCls}>
                          Gender
                        </label>
                        <SelectMenu id="pf-gender" value={d.gender} onChange={(v) => set({ gender: v })} placeholder="Select" options={GENDERS.map((g) => ({ value: g, label: g }))} />
                      </div>
                    </div>
                    <ChipGroup legend="Languages you speak" options={cfg.languages} value={d.languages} onChange={(v) => set({ languages: v })} />
                    <div>
                      <label htmlFor="pf-phone" className={labelCls}>
                        Phone
                      </label>
                      <PhoneInput id="pf-phone" value={d.contactNumber} onChange={(v) => set({ contactNumber: v })} />
                    </div>
                    <div>
                      <label htmlFor="pf-wa" className={labelCls}>
                        WhatsApp
                      </label>
                      <PhoneInput id="pf-wa" value={d.whatsappNumber} onChange={(v) => set({ whatsappNumber: v })} />
                    </div>
                  </>
                )}
                save={async (d) => {
                  const age = parseInt(d.age, 10)
                  if (!verified && d.name.trim().length < 2) fail('Enter your name')
                  if (!(age >= 18 && age <= 100)) fail('Age must be between 18 and 100')
                  if (!d.gender) fail('Choose a gender')
                  if (d.languages.length === 0) fail('Choose at least one language')
                  if (!isValidE164(d.contactNumber) || !isValidE164(d.whatsappNumber)) fail(PHONE_ERROR)
                  await patch({ ...(verified ? {} : { name: d.name.trim() }), age, gender: mapGenderToAPI(d.gender), languages: d.languages, contactNumber: d.contactNumber, whatsappNumber: d.whatsappNumber })
                }}
              />

              <SectionCard
                id="professional"
                title="Professional"
                view={() => (
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <Fact label="Specialty">{specialtyName(specialty)}</Fact>
                    <Fact label="Experience">{profile.yearsOfExperience != null ? `${profile.yearsOfExperience} years` : ''}</Fact>
                    <Fact label="Qualification">{profile.latestQualification}</Fact>
                    {usa && (
                      <>
                        <Fact label="ASHA certification">
                          {[profile.certificationType === 'CCC_A' ? 'CCC-A' : profile.certificationType === 'CCC_SLP' ? 'CCC-SLP' : null, profile.certificationNumber].filter(Boolean).join(' ')}
                          {certStatus === 'APPROVED' || profile.rciVerified ? ' (verified)' : certStatus === 'PENDING' ? ' (certificate under review)' : ''}
                        </Fact>
                        <Fact label="State licence">{profile.stateLicenseNumber}</Fact>
                      </>
                    )}
                  </dl>
                )}
                start={() => ({ specialty, years: profile.yearsOfExperience ?? '', qualification: profile.latestQualification || '', certType: profile.certificationType || '', certNumber: profile.certificationNumber || '', licence: profile.stateLicenseNumber || '' })}
                form={(d, set) => (
                  <>
                    <div>
                      <label htmlFor="pf-specialty" className={labelCls}>
                        Specialty
                      </label>
                      <SelectMenu id="pf-specialty" value={d.specialty} onChange={(v) => set({ specialty: v })} placeholder="Select" options={SPECIALTY_OPTIONS} />
                      <p className="mt-1.5 text-[13px] text-muted">Changing this can remove things you ticked under &ldquo;What you treat&rdquo; that no longer fit.</p>
                    </div>
                    {usa && (
                      <div className="space-y-5 rounded-control border border-line p-4">
                        <p className="text-[14px] font-semibold text-ink">ASHA certification</p>
                        {d.specialty === 'Both' && (
                          <div>
                            <label htmlFor="pf-certtype" className={labelCls}>
                              Which certification is the number for?
                            </label>
                            <SelectMenu id="pf-certtype" value={d.certType} onChange={(v) => set({ certType: v })} placeholder="Select" options={[{ value: 'CCC_SLP', label: 'CCC-SLP' }, { value: 'CCC_A', label: 'CCC-A' }]} />
                          </div>
                        )}
                        <div>
                          <label htmlFor="pf-certno" className={labelCls}>
                            Certification number
                          </label>
                          <input id="pf-certno" value={d.certNumber} onChange={(e) => set({ certNumber: e.target.value })} className={fieldCls} />
                        </div>
                        <div>
                          <p className={labelCls}>Certificate (PDF, JPG or PNG, up to 5 MB)</p>
                          <input
                            id="pf-certfile"
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                            className="sr-only"
                            onChange={async (e) => {
                              const file = e.target.files?.[0]
                              e.target.value = ''
                              if (!file) return
                              setCertError('')
                              if (file.size > 5 * 1024 * 1024) return setCertError('This file is larger than 5 MB.')
                              try {
                                await uploadCredential(file)
                                setCertStatus('PENDING')
                              } catch (err) {
                                setCertError(err.message || 'Could not upload the file')
                              }
                            }}
                          />
                          <label htmlFor="pf-certfile" className="inline-flex min-h-[44px] cursor-pointer items-center rounded-control border border-line-strong px-4 text-[14px] font-semibold text-ink hover:bg-subtle">
                            {certStatus ? 'Replace the certificate' : 'Upload a certificate'}
                          </label>
                          {certStatus === 'PENDING' && <p className="mt-1.5 text-[13px] text-muted">Uploaded. It will be reviewed.</p>}
                          {certStatus === 'REJECTED' && <p className={errCls}>The last upload could not be verified. Upload a clearer copy.</p>}
                          {certError && <p className={errCls}>{certError}</p>}
                        </div>
                        <div>
                          <label htmlFor="pf-licence" className={labelCls}>
                            State licence number (optional)
                          </label>
                          <input id="pf-licence" value={d.licence} onChange={(e) => set({ licence: e.target.value })} className={fieldCls} />
                        </div>
                      </div>
                    )}
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <label htmlFor="pf-years" className={labelCls}>
                          Years of experience
                        </label>
                        <input id="pf-years" type="number" inputMode="numeric" value={d.years} onChange={(e) => set({ years: e.target.value })} className={fieldCls} />
                      </div>
                      <div>
                        <label htmlFor="pf-qual" className={labelCls}>
                          Qualification
                        </label>
                        <input id="pf-qual" value={d.qualification} onChange={(e) => set({ qualification: e.target.value })} placeholder="For example: BASLP (2014)" className={fieldCls} />
                      </div>
                    </div>
                  </>
                )}
                save={async (d) => {
                  const years = parseInt(d.years, 10)
                  if (!d.specialty) fail('Choose a specialty')
                  if (!(years >= 0 && years <= 50)) fail('Years of experience must be between 0 and 50')
                  if (d.qualification.trim().length < 2) fail('Enter your qualification')
                  const tooMuch = experienceError(years, d.qualification)
                  if (tooMuch) fail(tooMuch)
                  const extra = {}
                  if (usa) {
                    const no = d.certNumber.trim()
                    if (no && !/^[A-Za-z0-9-]{4,20}$/.test(no)) fail('Enter the number as shown on your ASHA certificate')
                    const derived = d.specialty === 'Audiologist' ? 'CCC_A' : d.specialty === 'Speech Therapist' ? 'CCC_SLP' : d.certType
                    if (no && !derived) fail('Choose CCC-SLP or CCC-A')
                    if (no) {
                      extra.certificationNumber = no
                      extra.certificationType = derived
                    }
                    extra.stateLicenseNumber = d.licence.trim() || null
                  }
                  await patch({ specialty: d.specialty, yearsOfExperience: years, latestQualification: d.qualification.trim(), ...extra })
                }}
              />

              <ConcernsSection />

              <SectionCard
                id="patients-you-see"
                title="Patients you see"
                hint="Patients can search by age and by online or in-person visits. Both are shown on your public profile."
                view={() => (
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <Fact label="Ages">{agesText(profile.ageGroups) || 'Not set yet'}</Fact>
                    <Fact label="How you see patients">
                      {modesText(profile.consultationModes) || 'Not set yet'}
                    </Fact>
                  </dl>
                )}
                start={() => ({ ages: profile.ageGroups || [], modes: profile.consultationModes?.length ? profile.consultationModes : ['ONLINE'] })}
                form={(d, set) => (
                  <div className="space-y-6">
                    <ChoiceChips id="pf-ages" legend="Which ages do you see?" hint="Tick everything that applies." options={AGE_OPTIONS} value={d.ages} onChange={(ages) => set({ ages })} />
                    <ChoiceChips
                      id="pf-modes"
                      legend="How do you see patients?"
                      hint="Online is by video call on this site. Choose in-person if patients can also visit you at your practice address."
                      options={MODE_OPTIONS}
                      value={d.modes}
                      onChange={(modes) => set({ modes })}
                    />
                  </div>
                )}
                save={async (d) => {
                  if (d.ages.length === 0) fail('Choose at least one age group')
                  if (d.modes.length === 0) fail('Choose how you see patients')
                  await patch({ ageGroups: d.ages, consultationModes: d.modes })
                }}
              />

              <SectionCard
                id="practice"
                title="Practice"
                view={() => (
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <Fact label="Address">{profile.address}</Fact>
                    <Fact label="City">{[profile.locality, profile.city, profile.state].filter(Boolean).join(', ')}</Fact>
                    <Fact label="Available days">{days.join(', ')}</Fact>
                    <Fact label="Hours">{from && to ? `${clock(from)} – ${clock(to)}${profile.timezone ? ` · ${timezoneLabel(country, profile.timezone)}` : ''}` : ''}</Fact>
                    {usa && <Fact label="ZIP code">{profile.postalCode}</Fact>}
                    <Fact label="Consultation fee">{profile.consultationFee != null ? `${cfg.currency.symbol}${profile.consultationFee / 100}` : ''}</Fact>
                  </dl>
                )}
                start={() => ({ address: profile.address || '', city: profile.city || '', state: profile.state || '', country: profile.country || 'IND', locality: profile.locality || '', days, from, to, postalCode: profile.postalCode || '', timezone: profile.timezone || cfg.defaultTimezone, tzTouched: false, fee: profile.consultationFee != null ? String(profile.consultationFee / 100) : '' })}
                form={(d, set) => (
                  <>
                    <div>
                      <label htmlFor="pf-address" className={labelCls}>
                        Clinic address
                      </label>
                      <input id="pf-address" value={d.address} onChange={(e) => set({ address: e.target.value })} className={fieldCls} />
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <label htmlFor="pf-city" className={labelCls}>
                          City
                        </label>
                        <CityPicker id="pf-city" value={d.city} state={d.state} onlyCountry={country} onSelect={({ name, state }) => set({ city: name, state: state || '', ...(d.tzTouched ? {} : { timezone: suggestTimezone(country, state) }) })} className={fieldCls} />
                      </div>
                      <div>
                        <label htmlFor="pf-locality" className={labelCls}>
                          Area (optional)
                        </label>
                        <input id="pf-locality" value={d.locality} onChange={(e) => set({ locality: e.target.value })} className={fieldCls} />
                      </div>
                    </div>
                    {usa && (
                      <div>
                        <label htmlFor="pf-zip" className={labelCls}>
                          ZIP code
                        </label>
                        <input id="pf-zip" inputMode="numeric" value={d.postalCode} onChange={(e) => set({ postalCode: e.target.value })} className={fieldCls} />
                      </div>
                    )}
                    <ChipGroup legend="Days you see patients" options={DAYS} value={d.days} onChange={(v) => set({ days: v })} />
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <label htmlFor="pf-from" className={labelCls}>
                          Opening time
                        </label>
                        <TimeSelect id="pf-from" value={d.from} onChange={(v) => set({ from: v })} className={fieldCls} />
                      </div>
                      <div>
                        <label htmlFor="pf-to" className={labelCls}>
                          Closing time
                        </label>
                        <TimeSelect id="pf-to" value={d.to} onChange={(v) => set({ to: v })} className={fieldCls} />
                      </div>
                    </div>
                    {hoursSummary(d.from, d.to) && <p className="-mt-2 text-[14px] text-body">{hoursSummary(d.from, d.to)} Patients see these hours.</p>}
                    <div>
                      <label htmlFor="pf-tz" className={labelCls}>
                        Time zone of your hours
                      </label>
                      {cfg.timezones.length > 1 ? (
                        <SelectMenu id="pf-tz" value={d.timezone} onChange={(v) => set({ timezone: v, tzTouched: true })} placeholder="Select" options={cfg.timezones.map((z) => ({ value: z.value, label: z.label }))} />
                      ) : (
                        <p className="rounded-control bg-subtle px-3 py-3 text-[15px] text-body">{cfg.timezones[0].label}</p>
                      )}
                      <p className="mt-1.5 text-[13px] text-muted">Patients see your hours in this time zone, and in their own time too.</p>
                    </div>
                    <div>
                      <label htmlFor="pf-fee" className={labelCls}>
                        Consultation fee ({cfg.currency.symbol})
                      </label>
                      <input id="pf-fee" type="number" min="0" inputMode="decimal" value={d.fee} onChange={(e) => set({ fee: e.target.value })} className={fieldCls} />
                    </div>
                  </>
                )}
                save={async (d) => {
                  if (usa && !/^\d{5}(-\d{4})?$/.test(d.postalCode.trim())) fail('Enter a ZIP code like 60601')
                  const fee = Number(d.fee)
                  if (d.fee === '' || isNaN(fee) || fee < 0) fail('Enter your consultation fee')
                  if (d.address.trim().length < 5) fail('Enter the clinic address')
                  if (d.city.trim().length < 2) fail('Choose your city')
                  if (d.days.length === 0) fail('Choose at least one day')
                  if (!d.from || !d.to) fail('Enter your opening and closing times')
                  if (d.from >= d.to) fail('The closing time must be after the opening time')
                  await patch({ address: d.address.trim(), city: d.city.trim(), state: d.state || null, locality: d.locality.trim() || null, availableDays: mapDaysToAPI(d.days), availableTiming: `${d.from}-${d.to}`, timezone: d.timezone, consultationFee: fee, ...(usa ? { postalCode: d.postalCode.trim() } : {}) })
                }}
              />

              <ShareProfileSection />

              <section id="account" aria-labelledby="account-title" className="rounded-card border border-line bg-surface p-4 sm:p-6">
                <h2 id="account-title" className="text-[18px] font-semibold text-ink">
                  Account
                </h2>
                <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Fact label="Email">{profile.email || doctorAuth.email}</Fact>
                  <Fact label="Sign-in method">{doctorAuth.authProvider === 'google' ? 'Google' : 'Email and password'}</Fact>
                </dl>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button type="button" onClick={() => setFeedbackOpen(true)} className="inline-flex min-h-[44px] items-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle">
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    Send feedback
                  </button>
                  <button type="button" onClick={handleLogout} className="inline-flex min-h-[44px] items-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-error-light hover:text-error">
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Log out
                  </button>
                </div>
              </section>

              <DeleteAccountSection />
                </>
              )}
            </div>
          )}
        </div>
      </div>
      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </div>
  )
}
