// Each section of the signed-in patient page has its own address (/patients?view=appointments), so the browser's
// Back button, a page refresh and links from other pages open the section the patient was on.
const VIEWS = {
  DASHBOARD: 'dashboard',
  FIND_SPECIALIST: 'find-doctors',
  APPOINTMENTS: 'appointments',
  CHAT_AI: 'ask-ai',
}

export const viewForTab = (tab) => VIEWS[tab] || null

export const tabForView = (view) => Object.keys(VIEWS).find((tab) => VIEWS[tab] === view) || null

export const patientViewUrl = (tab) => (viewForTab(tab) ? `/patients?view=${viewForTab(tab)}` : '/patients')
