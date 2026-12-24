// Keeps what the doctor wrote when the AI writes over it. A draft is { own, ai }: the doctor's notes, and the text the AI put in
// their place. Both are { summary, prescription }.

const same = (a, b) => a.summary === b.summary && a.prescription === b.prescription

/**
 * The doctor's own notes: what is in the form, unless that is an AI draft nobody has touched. Once they edit a draft it is
 * their text. The AI always starts from these, so pressing its buttons again never feeds it its own words.
 */
export const ownNotes = (form, draft) => (draft && same(form, draft.ai) ? draft.own : form)

/** Which way the button goes: 'back' to the doctor's notes, 'again' to the AI draft they put away, or '' for no button. */
export const draftButton = (form, draft) => (!draft || same(draft.own, draft.ai) ? '' : same(form, draft.own) ? 'again' : 'back')
