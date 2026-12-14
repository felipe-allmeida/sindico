import { Navigate } from 'react-router'

/** The deadlines of the building are a tab of Commitments; the address stays for links already sent. */
export function ObligationsPage() {
  return <Navigate to="/commitments?tab=deadlines" replace />
}
