// The members of the building and the directory of employees.
export type Role = 'Resident' | 'Counselor' | 'DeputyManager' | 'Staff' | 'Manager'

export const employeeFunctions = ['Caretaker', 'Cleaning', 'Doorman'] as const

export type EmployeeFunction = (typeof employeeFunctions)[number]

export interface Member {
  userId: string
  name: string
  email: string
  role: Role
  /** The phone that recognizes the person on WhatsApp, as digits with the country code, or null. */
  phone: string | null
}

export interface EmployeeContact {
  id: string
  name: string
  phone: string | null
  jobFunction: EmployeeFunction
}

export interface EmployeeDetails extends EmployeeContact {
  email: string
  unitId: string | null
  showContact: boolean
}
