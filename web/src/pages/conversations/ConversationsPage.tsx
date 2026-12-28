import type { ReactElement } from 'react'
import { ConversationsScreen } from '../../components/features/conversations/ConversationsScreen'

/** The list of conversations with the assistant; on a wide screen, with the first of them open beside it. */
export function ConversationsPage(): ReactElement {
  return <ConversationsScreen />
}
