// Signing in and the account of the person: the ways in, the profile, the password and the remembered devices.
export interface Me {
  userId: string
  name: string
  condoId: string
  condoName: string
  role: string
  permissions: string[]
  /** The address the codes to sign in go to. */
  email: string
  /** The phone that recognizes the person on WhatsApp in this building, as digits with the country code, or null. */
  phone: string | null
  /** Every building the person belongs to. The current one is not here when an administrator entered it. */
  condos: PersonCondo[]
  /** Whether the person has a password to sign in with. */
  hasPassword: boolean
}

/** A building the person belongs to, with their role in it. */
export interface PersonCondo {
  id: string
  name: string
  role: string
}

/** The ways of signing in the server offers. */
export interface SignInOptions {
  /** The public client ID of the application at Google, or null when signing in with Google is off. */
  googleClientId: string | null
  /** Whether the server sends a code by e-mail. */
  emailCode: boolean
  /** The Services ID the site gives to Apple, or null when signing in with Apple is off. */
  appleClientId: string | null
  /** The app ID the site gives to Facebook, or null when signing in with Facebook is off. */
  facebookAppId: string | null
  /** Whether the server sends a link to create or change the password, which needs e-mail and the address of the site. */
  passwordLink: boolean
}

export interface Session {
  token: string
  expiresAt: string
  /** Absent in the session of an administrator, which belongs to no building. */
  condoId: string | null
  role: string
  /** The device remembered on this sign-in, with the token that renews the session; given only once. */
  device?: { id: string; token: string } | null
}

/** A device on which the person stays signed in to the building, as the list of the account shows it. */
export interface RememberedDevice {
  id: string
  /** The browser and system, such as "Chrome · Android"; empty when the browser said nothing known. */
  name: string
  createdAt: string
  lastUsedAt: string
  expiresAt: string
}

export const Permission = {
  BuildingRead: 'building:read',
  BuildingWrite: 'building:write',
  ServiceRead: 'service:read',
  ServiceWrite: 'service:write',
  FinanceRead: 'finance:read',
  FinanceWrite: 'finance:write',
  TicketsOpen: 'tickets:open',
  TicketsHandle: 'tickets:handle',
  UnitsRead: 'units:read',
  UnitsWrite: 'units:write',
  MembersRead: 'members:read',
  MembersManage: 'members:manage',
  ContractWrite: 'contract:write',
  AuditRead: 'audit:read',
  ConversationsRead: 'conversations:read',
} as const
