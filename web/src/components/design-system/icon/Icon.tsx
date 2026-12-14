import AccountBalanceWalletOutlined from '@mui/icons-material/AccountBalanceWalletOutlined'
import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined'
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined'
import ChatBubbleOutlineOutlined from '@mui/icons-material/ChatBubbleOutlineOutlined'
import ChatOutlined from '@mui/icons-material/ChatOutlined'
import CheckOutlined from '@mui/icons-material/CheckOutlined'
import ChecklistOutlined from '@mui/icons-material/ChecklistOutlined'
import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined'
import DraftsOutlined from '@mui/icons-material/DraftsOutlined'
import FolderOutlined from '@mui/icons-material/FolderOutlined'
import HomeOutlined from '@mui/icons-material/HomeOutlined'
import InfoOutlined from '@mui/icons-material/InfoOutlined'
import LogoutOutlined from '@mui/icons-material/LogoutOutlined'
import MenuOutlined from '@mui/icons-material/MenuOutlined'
import NotificationsOutlined from '@mui/icons-material/NotificationsOutlined'
import PeopleOutlined from '@mui/icons-material/PeopleOutlined'
import PlaceOutlined from '@mui/icons-material/PlaceOutlined'
import RequestQuoteOutlined from '@mui/icons-material/RequestQuoteOutlined'
import SearchOutlined from '@mui/icons-material/SearchOutlined'
import StarBorderOutlined from '@mui/icons-material/StarBorderOutlined'
import type { ReactElement } from 'react'

/**
 * The icons of the site, each imported by itself from the outlined set of Material, so the code carries only these and
 * not the whole set.
 */
const icons = {
  Bell: NotificationsOutlined,
  Building: ApartmentOutlined,
  Calendar: CalendarMonthOutlined,
  Chat: ChatOutlined,
  ChatBubble: ChatBubbleOutlineOutlined,
  Check: CheckOutlined,
  Checklist: ChecklistOutlined,
  Chevron: ChevronRightOutlined,
  Folder: FolderOutlined,
  Home: HomeOutlined,
  Info: InfoOutlined,
  Logout: LogoutOutlined,
  MailOpen: DraftsOutlined,
  Menu: MenuOutlined,
  People: PeopleOutlined,
  Pin: PlaceOutlined,
  Quotes: RequestQuoteOutlined,
  Search: SearchOutlined,
  Star: StarBorderOutlined,
  Wallet: AccountBalanceWalletOutlined,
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
