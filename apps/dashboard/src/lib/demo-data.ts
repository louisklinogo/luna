export type ConversationStatus = "Open" | "Waiting" | "Closed";

export interface ConversationMessage {
  id: string;
  sender: "customer" | "team";
  body: string;
  time: string;
}

export interface Conversation {
  id: string;
  name: string;
  initials: string;
  category: "Bespoke" | "Groomsmen" | "Kaftan";
  preview: string;
  time: string;
  status: ConversationStatus;
  unread: boolean;
  messages: ConversationMessage[];
}

export const demoConversations: Conversation[] = [
  {
    id: "thread-1",
    name: "Abeiku Mensah",
    initials: "AM",
    category: "Groomsmen",
    preview: "Could we move the groomsmen first fitting to Friday afternoon?",
    time: "4m",
    status: "Open",
    unread: true,
    messages: [
      { id: "m-1", sender: "customer", body: "Hi Edward, all 6 groomsmen have sent their measurements.", time: "10:42" },
      { id: "m-2", sender: "team", body: "Great, Maya has logged them into the Measurements Vault.", time: "10:44" },
      { id: "m-3", sender: "customer", body: "Could we move the groomsmen first fitting to Friday afternoon?", time: "10:47" },
    ],
  },
  {
    id: "thread-2",
    name: "Kwame Boateng",
    initials: "KB",
    category: "Bespoke",
    preview: "Do you still have the charcoal Italian wool for a three-piece suit?",
    time: "18m",
    status: "Open",
    unread: true,
    messages: [
      { id: "m-4", sender: "customer", body: "Do you still have the charcoal Italian wool for a three-piece suit?", time: "10:30" },
    ],
  },
  {
    id: "thread-3",
    name: "Kofi Asante",
    initials: "KA",
    category: "Kaftan",
    preview: "Thanks, Saturday at 2:30 pm works for my final fitting.",
    time: "42m",
    status: "Waiting",
    unread: false,
    messages: [
      { id: "m-5", sender: "team", body: "We have 2:30 pm available on Saturday at the East Legon studio.", time: "09:54" },
      { id: "m-6", sender: "customer", body: "Thanks, Saturday at 2:30 pm works for my final fitting.", time: "10:06" },
    ],
  },
];

export const demoContacts = [
  { id: "contact-1", name: "Abeiku Mensah", initials: "AM", phone: "+233 24 412 8890", category: "Groomsmen", visits: 4, lastSeen: "Today" },
  { id: "contact-2", name: "Kwame Boateng", initials: "KB", phone: "+233 20 884 1920", category: "Bespoke", visits: 3, lastSeen: "Today" },
  { id: "contact-3", name: "Kofi Asante", initials: "KA", phone: "+233 55 310 7741", category: "Kaftan", visits: 6, lastSeen: "Today" },
];

export type BookingStatus = "Requested" | "Confirmed" | "Completed" | "Cancelled" | "Declined";

export interface Booking {
  id: string;
  customer: string;
  initials: string;
  service: string;
  date: string;
  time: string;
  status: BookingStatus;
}

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDaysToDateKey(value: string, days: number): string {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return getLocalDateKey(date);
}

export function formatBookingDate(value: string, referenceDate = new Date()): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;

  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const dateKey = getLocalDateKey(date);
  const todayKey = getLocalDateKey(referenceDate);
  if (dateKey === todayKey) return "Today";
  if (dateKey === addDaysToDateKey(todayKey, 1)) return "Tomorrow";

  return new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(date);
}

export function formatBookingTime(value: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return value;

  const hours = Number(match[1]);
  const period = hours >= 12 ? "pm" : "am";
  const hour = hours % 12 || 12;
  return `${hour}:${match[2]} ${period}`;
}

const demoToday = getLocalDateKey();
const demoTomorrow = addDaysToDateKey(demoToday, 1);

export const demoBookings: Booking[] = [
  { id: "booking-1", customer: "Abeiku Mensah", initials: "AM", service: "Bespoke suit first fitting", date: demoToday, time: "10:00", status: "Confirmed" },
  { id: "booking-2", customer: "Kwame Boateng", initials: "KB", service: "Initial measurement & fabric consultation", date: demoToday, time: "14:00", status: "Requested" },
  { id: "booking-3", customer: "Kofi Asante", initials: "KA", service: "Kaftan final fitting", date: demoTomorrow, time: "11:30", status: "Confirmed" },
];

export interface AutomationPreset {
  id: string;
  name: string;
  trigger: string;
  action: string;
  enabled: boolean;
}

export const demoAutomationPresets: AutomationPreset[] = [
  { id: "welcome", name: "New enquiry triage", trigger: "A prospective client sends a first message", action: "Draft a tailored consultation greeting for Maya or Edward to approve", enabled: true },
  { id: "booking-confirmation", name: "Fitting confirmation", trigger: "A studio or virtual fitting is confirmed", action: "Prepare the date, studio location, and preparation checklist", enabled: true },
  { id: "booking-reminder", name: "24-hour fitting reminder", trigger: "24 hours before a scheduled fitting", action: "Queue a reminder in the inbox for staff approval", enabled: false },
  { id: "garment-ready", name: "Garment ready notice", trigger: "An order moves to Ready for pickup", action: "Notify Edward & Maya to send the balance and pickup message", enabled: true },
];
