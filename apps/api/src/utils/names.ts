// Doctors often save their name with "Dr." already in it; add the title only when it is missing
export const withDoctorTitle = (name?: string | null) => {
    const n = (name ?? '').trim();
    if (!n) return 'your doctor';
    return /^(dr|prof)\.?\s/i.test(n) ? n : `Dr. ${n}`;
};
