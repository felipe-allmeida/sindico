import { Navigate } from 'react-router'

/** The balance of each account is now part of the cash flow; the address stays for links already sent. */
export function FinancePanelPage() {
  return <Navigate to="/accounts" replace />
}
