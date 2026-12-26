import AccountBalanceWalletOutlined from '@mui/icons-material/AccountBalanceWalletOutlined'
import AddOutlined from '@mui/icons-material/AddOutlined'
import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined'
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined'
import ArrowUpwardOutlined from '@mui/icons-material/ArrowUpwardOutlined'
import AttachFileOutlined from '@mui/icons-material/AttachFileOutlined'
import MoreHorizOutlined from '@mui/icons-material/MoreHorizOutlined'
import BadgeOutlined from '@mui/icons-material/BadgeOutlined'
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined'
import CameraAltOutlined from '@mui/icons-material/CameraAltOutlined'
import ChatBubbleOutlineOutlined from '@mui/icons-material/ChatBubbleOutlineOutlined'
import ChatOutlined from '@mui/icons-material/ChatOutlined'
import CheckOutlined from '@mui/icons-material/CheckOutlined'
import ChecklistOutlined from '@mui/icons-material/ChecklistOutlined'
import ChevronLeftOutlined from '@mui/icons-material/ChevronLeftOutlined'
import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined'
import CloseOutlined from '@mui/icons-material/CloseOutlined'
import DeckOutlined from '@mui/icons-material/DeckOutlined'
import DraftsOutlined from '@mui/icons-material/DraftsOutlined'
import FilterListOutlined from '@mui/icons-material/FilterListOutlined'
import FolderOutlined from '@mui/icons-material/FolderOutlined'
import HelpOutlineOutlined from '@mui/icons-material/HelpOutlineOutlined'
import HomeOutlined from '@mui/icons-material/HomeOutlined'
import InfoOutlined from '@mui/icons-material/InfoOutlined'
import LogoutOutlined from '@mui/icons-material/LogoutOutlined'
import MenuOutlined from '@mui/icons-material/MenuOutlined'
import NotificationsOutlined from '@mui/icons-material/NotificationsOutlined'
import OpenInFullOutlined from '@mui/icons-material/OpenInFullOutlined'
import PauseOutlined from '@mui/icons-material/PauseOutlined'
import PeopleOutlined from '@mui/icons-material/PeopleOutlined'
import PersonOutlineOutlined from '@mui/icons-material/PersonOutlineOutlined'
import PlaceOutlined from '@mui/icons-material/PlaceOutlined'
import PlayArrowOutlined from '@mui/icons-material/PlayArrowOutlined'
import PollOutlined from '@mui/icons-material/PollOutlined'
import RefreshOutlined from '@mui/icons-material/RefreshOutlined'
import RequestQuoteOutlined from '@mui/icons-material/RequestQuoteOutlined'
import SearchOutlined from '@mui/icons-material/SearchOutlined'
import Send from '@mui/icons-material/Send'
import SentimentSatisfiedAltOutlined from '@mui/icons-material/SentimentSatisfiedAltOutlined'
import ShieldOutlined from '@mui/icons-material/ShieldOutlined'
import ContrastOutlined from '@mui/icons-material/ContrastOutlined'
import StarBorderOutlined from '@mui/icons-material/StarBorderOutlined'
import UnfoldMoreOutlined from '@mui/icons-material/UnfoldMoreOutlined'
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined'
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined'
import WhatsApp from '@mui/icons-material/WhatsApp'
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined'
import ErrorIcon from '@mui/icons-material/Error'
import PriorityHighOutlined from '@mui/icons-material/PriorityHighOutlined'
import RadioButtonUncheckedOutlined from '@mui/icons-material/RadioButtonUncheckedOutlined'
import ReplyOutlined from '@mui/icons-material/ReplyOutlined'
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined'
import SwapVertOutlined from '@mui/icons-material/SwapVertOutlined'
import type { ReactElement } from 'react'

/**
 * The icons of the site, each imported by itself from the outlined set of Material, so the code carries only these and
 * not the whole set.
 */
const icons = {
  Add: AddOutlined,
  Alert: ErrorIcon,
  ArrowUp: ArrowUpwardOutlined,
  Attachment: AttachFileOutlined,
  Back: ChevronLeftOutlined,
  Badge: BadgeOutlined,
  Bell: NotificationsOutlined,
  Building: ApartmentOutlined,
  Calendar: CalendarMonthOutlined,
  Camera: CameraAltOutlined,
  Chat: ChatOutlined,
  ChatBubble: ChatBubbleOutlineOutlined,
  Check: CheckOutlined,
  Checklist: ChecklistOutlined,
  Chevron: ChevronRightOutlined,
  Circle: RadioButtonUncheckedOutlined,
  Clock: ScheduleOutlined,
  Close: CloseOutlined,
  Done: CheckCircleOutlined,
  Exclamation: PriorityHighOutlined,
  Expand: OpenInFullOutlined,
  Eye: VisibilityOutlined,
  EyeOff: VisibilityOffOutlined,
  Emoji: SentimentSatisfiedAltOutlined,
  Filter: FilterListOutlined,
  Folder: FolderOutlined,
  Help: HelpOutlineOutlined,
  Home: HomeOutlined,
  Info: InfoOutlined,
  Kiosk: DeckOutlined,
  Logout: LogoutOutlined,
  MailOpen: DraftsOutlined,
  Menu: MenuOutlined,
  More: MoreHorizOutlined,
  Pause: PauseOutlined,
  People: PeopleOutlined,
  Person: PersonOutlineOutlined,
  Pin: PlaceOutlined,
  Play: PlayArrowOutlined,
  Poll: PollOutlined,
  Quotes: RequestQuoteOutlined,
  Refresh: RefreshOutlined,
  Reply: ReplyOutlined,
  Search: SearchOutlined,
  Send,
  Shield: ShieldOutlined,
  Sort: SwapVertOutlined,
  Sparkle: AutoAwesomeOutlined,
  Star: StarBorderOutlined,
  Switch: UnfoldMoreOutlined,
  Theme: ContrastOutlined,
  Wallet: AccountBalanceWalletOutlined,
  WhatsApp,
} as const

/** The name of an icon of the site, such as Home or Bell. */
export type IconName = keyof typeof icons

/** Every icon of the site, by name, as the reference screen shows them. */
export const iconNames = Object.keys(icons) as IconName[]

export type IconProps = {
  name: IconName
  /** The side in pixels: 16 beside a word, 22 in the menu. */
  size?: number
}

/** An icon of the site, in the colour of the text around it. It is hidden from screen readers: the words beside it say what it is. */
export function Icon({ name, size = 22 }: IconProps): ReactElement {
  const Svg = icons[name]
  return <Svg aria-hidden sx={{ fontSize: size }} />
}
