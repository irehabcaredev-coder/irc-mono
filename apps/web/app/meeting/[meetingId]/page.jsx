'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import nextDynamic from 'next/dynamic';
import { useDoctorStore } from '@/store/useDoctorStore';
import { usePatientStore } from '@/store/usePatientStore';
import { getMeetingDetails, getMeetingToken } from '@/lib/meetingApi';

const EARLY_JOIN_MS = 10 * 60 * 1000;

// Dynamically import the native WebRTC call UI with SSR disabled
const WebRTCVideoCall = nextDynamic(() => import('@/components/video/WebRTCVideoCall'), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-screen items-center justify-center bg-ink text-white">
      <div className="text-center" role="status">
        <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden="true" />
        <p className="text-[15px]">Starting the call...</p>
      </div>
    </div>
  ),
});

export default function MeetingPage() {
  const router = useRouter();
  const params = useParams();
  const meetingId = params.meetingId;

  const [uid, setUid] = useState(null);
  const [role, setRole] = useState(null); // 'doctor' | 'patient'; calls are for signed-in participants only
  const [authChecked, setAuthChecked] = useState(false);
  const [isJoinReady, setIsJoinReady] = useState(false);
  const [meetingDetails, setMeetingDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [tooEarly, setTooEarly] = useState(false);
  const [connection, setConnection] = useState(null); // { token, roomName, identity, name, iceServers }
  const [joinError, setJoinError] = useState(null); // { code, message }

  // Get user info from stores
  const doctorAuth = useDoctorStore((state) => state.doctorAuth);
  const doctorProfile = useDoctorStore((state) => state.doctorProfile);
  const patientProfile = usePatientStore((state) => state.patientProfile);
  const isDoctorAuthed = doctorAuth?.isAuthed;
  const isPatientAuthed = usePatientStore((state) => state.isAuthed);

  // Work out who is joining. Name and role are decided together so a logged-in user
  // is never shown the sign-in prompt just because a store hydrated late.
  useEffect(() => {
    let name = null;
    let detectedRole = null;

    if (isDoctorAuthed) {
      name = doctorAuth.name || doctorProfile?.basic?.name || 'Doctor';
      detectedRole = 'doctor';
    } else if (isPatientAuthed || patientProfile?.email) {
      name = patientProfile?.name || patientProfile?.username || 'Patient';
      detectedRole = 'patient';
    } else if (typeof window !== 'undefined') {
      // Fallback: read persisted zustand state directly if the stores are slow to hydrate
      try {
        const docStore = JSON.parse(localStorage.getItem('doctor-storage'));
        if (docStore?.state?.doctorAuth?.isAuthed) {
          name =
            docStore.state.doctorAuth.name || docStore.state.doctorProfile?.basic?.name || 'Doctor';
          detectedRole = 'doctor';
        }

        if (!name) {
          const patStore =
            JSON.parse(localStorage.getItem('patient-store')) ||
            JSON.parse(localStorage.getItem('patient-storage'));
          if (patStore?.state?.patientProfile?.name) {
            name = patStore.state.patientProfile.name;
            detectedRole = 'patient';
          }
        }
      } catch (e) {
        console.error('Error reading local storage for meeting auth', e);
      }
    }

    if (name) {
      setUid(name);
      setRole(detectedRole);
      setIsJoinReady(true);
    }
    setAuthChecked(true);
  }, [isDoctorAuthed, doctorAuth, doctorProfile, isPatientAuthed, patientProfile]);

  // From a screen that never reached the call (ended, not allowed, not started): back to where the person works
  const goBack = () => {
    if (role === 'doctor' || isDoctorAuthed) router.push('/dashboard');
    else if (role === 'patient' || isPatientAuthed) router.push('/patients');
    else router.push('/');
  };

  const handleLeave = () => {
    if (role === 'doctor' || isDoctorAuthed) {
      // The notes are fresh: go straight to the write-up form for this call
      router.push(`/dashboard/appointments?summary=${meetingId}`);
    } else if (role === 'patient' || isPatientAuthed) {
      router.push('/patients');
    } else {
      router.push('/');
    }
  };

  // Meeting details (name + schedule)
  useEffect(() => {
    if (!meetingId || !authChecked) return;
    // Not signed in: nothing to load, the page asks them to sign in
    if (!role) {
      setLoadingDetails(false);
      return;
    }
    (async () => {
      try {
        const { data } = await getMeetingDetails(meetingId, { role });
        setMeetingDetails(data);
        setTooEarly(new Date(data.scheduledAt).getTime() - Date.now() > EARLY_JOIN_MS);
      } catch (err) {
        setJoinError({
          code: err.errorCode,
          message: err.status === 404 ? 'This meeting does not exist.' : err.message,
        });
      } finally {
        setLoadingDetails(false);
      }
    })();
  }, [meetingId, authChecked, role]);

  // While waiting for the join window to open, re-check automatically
  useEffect(() => {
    if (!tooEarly || !meetingDetails) return;
    const id = setInterval(() => {
      if (new Date(meetingDetails.scheduledAt).getTime() - Date.now() <= EARLY_JOIN_MS) {
        setTooEarly(false);
      }
    }, 10000);
    return () => clearInterval(id);
  }, [tooEarly, meetingDetails]);

  // Once we know who is joining (and it is not too early), get a WebRTC token from the backend
  useEffect(() => {
    if (!isJoinReady || !uid || tooEarly || connection || joinError || loadingDetails) return;
    let cancelled = false;
    getMeetingToken(meetingId, { role })
      .then(({ data }) => {
        if (!cancelled) {
          setConnection({
            token: data.token,
            roomName: data.roomName,
            identity: data.identity,
            name: data.name,
            iceServers: data.iceServers,
          });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err.errorCode === 'MEETING_NOT_STARTED') setTooEarly(true);
        else setJoinError({ code: err.errorCode, message: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [isJoinReady, uid, tooEarly, connection, joinError, loadingDetails, meetingId, role]);

  const back = `/meeting/${meetingId}`;
  const primaryBtn =
    'flex min-h-[48px] w-full items-center justify-center rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed';
  const secondaryBtn =
    'flex min-h-[48px] w-full items-center justify-center rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle';
  const card = (children) => (
    <div className="flex min-h-screen items-center justify-center bg-page px-4">
      <div className="w-full max-w-md rounded-card border border-line bg-surface p-6 sm:p-8">{children}</div>
    </div>
  );
  const darkLoading = (text) => (
    <div className="flex min-h-screen items-center justify-center bg-ink text-white">
      <div className="text-center" role="status">
        <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden="true" />
        {text && <p className="text-[15px]">{text}</p>}
      </div>
    </div>
  );

  if (loadingDetails) return darkLoading('');

  if (joinError) {
    return card(
      <>
        <h1 className="text-[24px] font-bold leading-[1.2] text-ink">{joinError.code === 'MEETING_ENDED' ? 'This meeting has ended' : 'You cannot join this meeting'}</h1>
        <p className="mt-2 text-[15px] leading-[1.55] text-body">{joinError.message}</p>
        <button type="button" onClick={goBack} className={`${secondaryBtn} mt-6`}>
          Go back
        </button>
      </>,
    );
  }

  if (tooEarly && meetingDetails) {
    const scheduledDate = new Date(meetingDetails.scheduledAt);
    return card(
      <>
        <h1 className="text-[24px] font-bold leading-[1.2] text-ink">Not time yet</h1>
        <p className="mt-2 text-[15px] leading-[1.55] text-body">
          {meetingDetails.meetingName ? `${meetingDetails.meetingName} is` : 'Your appointment is'} scheduled for
        </p>
        <p className="mt-1 text-[20px] font-semibold text-ink tabular">
          {scheduledDate.toLocaleString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
        </p>
        <p className="mt-4 rounded-control bg-primary-light px-3 py-2.5 text-[14px] leading-[1.5] text-ink">
          You can join 10 minutes before the start. This page lets you in automatically.
        </p>
        <div className="mt-6 space-y-2.5">
          <button type="button" onClick={() => window.location.reload()} className={secondaryBtn}>
            Check again
          </button>
          <button type="button" onClick={goBack} className="inline-flex min-h-[44px] w-full items-center justify-center rounded-control text-[14px] font-semibold text-primary hover:text-primary-hover">
            Back to dashboard
          </button>
        </div>
      </>,
    );
  }

  // Not signed in: only the doctor and patient of this appointment can join
  if (!uid || !isJoinReady) {
    return card(
      <>
        <h1 className="text-[24px] font-bold leading-[1.2] text-ink">Log in to join</h1>
        <p className="mt-2 text-[15px] leading-[1.55] text-body">
          For your privacy, video consultations are open only to the doctor and the patient of the appointment. Log in with the account that booked it.
        </p>
        <div className="mt-6 space-y-3">
          <a href={`/login?next=${encodeURIComponent(back)}`} className={primaryBtn}>
            Log in as a patient
          </a>
          <a href={`/auth?next=${encodeURIComponent(back)}`} className={secondaryBtn}>
            Log in as a doctor
          </a>
        </div>
        <p className="mt-4 text-center text-[12px] text-muted">By joining, you allow this site to use your camera and microphone.</p>
      </>,
    );
  }

  if (!connection) return darkLoading('Joining...');

  return (
    <div className="min-h-screen bg-ink">
      <WebRTCVideoCall
        token={connection.token}
        roomName={connection.roomName}
        identity={connection.identity}
        name={connection.name}
        iceServers={connection.iceServers}
        role={role}
        meeting={meetingDetails}
        onLeave={handleLeave}
      />
    </div>
  );
}