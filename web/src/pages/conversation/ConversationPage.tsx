import type { ReactElement } from 'react'
import { useParams } from 'react-router'
import { ConversationsScreen } from '../../components/features/conversations/ConversationsScreen'

/** One conversation with the assistant: alone on a phone, and beside the list of conversations on a wide screen. */
export function ConversationPage(): ReactElement {
  const { userId = '' } = useParams()
  return <ConversationsScreen selectedId={userId} />
}
