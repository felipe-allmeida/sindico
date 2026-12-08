/** One of the questions every building gets, as the team sees it: what to answer and an example of an answer. */
export interface InfoTopic {
  key: string
  group: string
  title: string
  question: string
  example: string
}

// Marks a text as one the catalog translates: the page translates it when it is shown.
const t = (text: string) => text

/** The topics every building has, in the order they are shown. The keys are the ones the API accepts. */
export const infoTopics: InfoTopic[] = [
  { key: 'internet', group: t('Services'), title: t('Internet and TV'), question: t('Which providers serve the building?'), example: t('Vivo and Claro, fiber up to the apartment. Installation is booked at the front desk.') },
  { key: 'gas', group: t('Services'), title: t('Gas'), question: t('Is the gas piped or in cylinders, and how is it charged?'), example: t('Piped gas, measured per apartment and charged with the condo fee.') },
  { key: 'water_power', group: t('Services'), title: t('Water and power'), question: t('How are water and power measured and charged?'), example: t('Water is split among the units. Power has a meter per apartment.') },
  { key: 'trash_room', group: t('Trash'), title: t('Trash'), question: t('Where does the trash go and at what times?'), example: t('Trash room on the ground floor, beside the garage. Open every day, from 7 am to 10 pm.') },
  { key: 'recycling', group: t('Trash'), title: t('Recycling'), question: t('How is recycling sorted and when is it collected?'), example: t('Dry and organic in separate bins. Recycling is collected on Tuesdays and Thursdays.') },
  { key: 'front_desk', group: t('Access'), title: t('Front desk'), question: t('What are the hours of the front desk and how to reach it?'), example: t('Open 24 hours. Extension 9 on the intercom.') },
  { key: 'visitors', group: t('Access'), title: t('Visitors'), question: t('How does a visitor get in?'), example: t('The front desk calls the apartment. Regular visitors can be registered in advance.') },
  { key: 'deliveries', group: t('Access'), title: t('Deliveries and packages'), question: t('Where do packages stay and until when?'), example: t('Packages stay at the front desk for up to 5 days. Food deliveries are picked up at the entrance.') },
  { key: 'contractors', group: t('Access'), title: t('Service providers'), question: t('When can service providers come in?'), example: t('Monday to Friday, from 8 am to 6 pm, announced at the front desk.') },
  { key: 'quiet_hours', group: t('Living together'), title: t('Quiet hours'), question: t('What are the quiet hours?'), example: t('From 10 pm to 8 am, every day.') },
  { key: 'pets', group: t('Living together'), title: t('Pets'), question: t('What are the rules for pets?'), example: t('Allowed. On a leash in the shared areas and by the service elevator.') },
  { key: 'renovations', group: t('Living together'), title: t('Renovations'), question: t('On which days and times is work allowed, and what has to be told before?'), example: t('Monday to Friday, from 9 am to 5 pm. Tell the management team before starting.') },
  { key: 'moving', group: t('Moving'), title: t('Moving in and out'), question: t('When can someone move and what has to be booked?'), example: t('Monday to Saturday, from 8 am to 6 pm, booked 3 days ahead. Use the service elevator.') },
  { key: 'parking', group: t('Garage'), title: t('Parking'), question: t('How do the parking spaces work, for residents and visitors?'), example: t('One space per apartment. There is no space for visitors.') },
  { key: 'bicycles', group: t('Garage'), title: t('Bicycles'), question: t('Where do bicycles stay?'), example: t('Bicycle room in the first basement, with the key of each resident.') },
  { key: 'ev_charging', group: t('Garage'), title: t('Electric car charging'), question: t('Can an electric car be charged in the building?'), example: t('There are 2 shared chargers in the first basement, by order of arrival.') },
  { key: 'manager', group: t('Contacts'), title: t('Building manager'), question: t('How do residents reach the building manager?'), example: t('Through this service, on WhatsApp or on the site.') },
  { key: 'caretaker', group: t('Contacts'), title: t('Caretaker'), question: t('When is the caretaker in the building and how to call?'), example: t('Monday to Friday, from 8 am to 5 pm. Ask at the front desk.') },
  { key: 'administrator', group: t('Contacts'), title: t('Administration company'), question: t('Which company handles the bills and how to reach it?'), example: t('Bills and second copies are with the administration company, on its portal.') },
  { key: 'emergencies', group: t('Contacts'), title: t('Emergencies'), question: t('Who to call when something urgent happens in the building?'), example: t('Front desk, 24 hours. Fire: 193. Police: 190.') },
]
