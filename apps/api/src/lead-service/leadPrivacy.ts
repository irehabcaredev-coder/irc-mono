type LeadPatient = {
    id: string;
    name: string | null;
    phone: string | null;
    city: string | null;
    state: string | null;
    age: number | null;
    gender: string | null;
    issues: string[];
    shareContactWithDoctors: boolean | null;
};
type Lead = { requestedAt: Date | null; patient: LeadPatient } & Record<string, any>;

/** What a specialist may see about someone who looked at their profile or asked them for an appointment. */
export const presentLead = (lead: Lead) => {
    const { shareContactWithDoctors, ...patient } = lead.patient;
    // Old AI notes name the patient's age, city and concerns, so they never leave the server, whatever the patient chose
    const { aiScore, aiSummary, aiQualifiedAt, ...own } = lead;
    // Details are shared when the patient asked this doctor for an appointment, or opted in generally
    const shared = !!lead.requestedAt || shareContactWithDoctors === true;
    return {
        ...own,
        patient: shared
            ? { ...patient, contactShared: true }
            : { id: patient.id, name: null, phone: null, city: null, state: null, age: null, gender: null, issues: [], contactShared: false },
    };
};
