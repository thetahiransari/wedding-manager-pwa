export const INVITE_PRESETS = {
  Single: 1,
  Couple: 2,
  With_Family: 6,
};

export const INVITE_TYPE_OPTIONS = [
  { value: 'Single', label: 'Single', preset: 1 },
  { value: 'Couple', label: 'Couple', preset: 2 },
  { value: 'With_Family', label: 'With Family', preset: 6 },
];

export const GUEST_CATEGORIES = ['Family', 'Relative', 'Friend', 'Neighbour', 'VIP'];

export const CARD_STATUSES = ['Pending', 'Sent', 'Delivered', 'Viewed'];

export const CARD_CHANNELS = [
  { value: 'WhatsApp', label: 'WhatsApp' },
  { value: 'Online Link', label: 'Online Link' },
  { value: 'Printed Card', label: 'Printed Card (By Hand)' },
];

export const TASK_TYPES = ['Task', 'Dispatch', 'Logistics'];
export const EVENT_PHASES = ['Pre-Wedding', 'Baraat', 'Reception'];
export const DISPATCH_STATUSES = ['Pending', 'Packed', 'Dispatched', 'Delivered', 'Done'];

export const VENDOR_CATEGORIES = [
  'Catering',
  'Hall',
  'Decoration',
  'Photography',
  'Sound',
  'Innova/Car Rentals',
  'Other',
];
export const VENDOR_STATUSES = ['Pending', 'Partial', 'Paid'];

export const PHOTO_EVENT_TAGS = ['Baraat', 'Reception', 'General'];

export const ALL_SECTIONS = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home' },
  { id: 'guests', label: 'Guests', shortLabel: 'Guests' },
  { id: 'vehicles', label: 'Baraat & Vehicles', shortLabel: 'Baraat' },
  { id: 'cards', label: 'Wedding Cards', shortLabel: 'Cards' },
  { id: 'photos', label: 'Drive Photos', shortLabel: 'Photos' },
  { id: 'tasks', label: 'Tasks & Dispatch', shortLabel: 'Tasks' },
  { id: 'vendors', label: 'Vendors & Budget', shortLabel: 'Budget' },
  { id: 'runsheet', label: 'Run-Sheet & Maps', shortLabel: 'Schedule' },
  { id: 'roles', label: 'User Roles', shortLabel: 'Roles' },
];

export const ROLES = [
  'Admin',
  'Card_Distributor',
  'Baraat_Coordinator',
  'Catering_Lead',
  'View_Only',
];

export const ROLE_META = {
  Admin: {
    label: 'Admin',
    description: 'Full access to all modules, settings, budget, and user roles.',
    defaultSections: ['dashboard', 'guests', 'vehicles', 'cards', 'photos', 'tasks', 'vendors', 'runsheet', 'roles'],
    badgeClass: 'bg-burgundy-50 text-burgundy-800 border-burgundy-200',
  },
  Card_Distributor: {
    label: 'Card Distributor',
    description: 'Assigned guest list, card status updates, and WhatsApp sharing. No budget.',
    defaultSections: ['dashboard', 'cards', 'guests', 'photos'],
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  Baraat_Coordinator: {
    label: 'Baraat Coordinator',
    description: 'Baraati guests, Innova seats, driver updates, calls, and attendance check.',
    defaultSections: ['dashboard', 'vehicles', 'guests', 'runsheet', 'photos'],
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  Catering_Lead: {
    label: 'Catering Lead',
    description: 'Summary adult headcounts only (Baraat vs Walima). No phone numbers or budget.',
    defaultSections: ['dashboard'],
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  View_Only: {
    label: 'View Only',
    description: 'Schedule, venue maps, digital card preview, and summary adult counts.',
    defaultSections: ['dashboard', 'runsheet', 'cards'],
    badgeClass: 'bg-stone-100 text-stone-700 border-stone-200',
  },
};

export const DEFAULT_WEDDING_CONFIG = {
  eventTitle: 'Walima & Wedding Celebration',
  coupleNames: 'Wedding Manager',
  groomFullName: '',
  brideFullName: '',
  hostsName: '',
  islamicDate: '',
  baraatDate: '2027-01-10T17:00',
  walimaDate: '2027-01-10T19:00',
  dinnerTime: '8:00 PM Onwards',
  baraatVenue: 'Configure in Google Sheet Settings',
  walimaVenue: 'Configure in Google Sheet Settings',
  baraatMapLink: 'https://maps.google.com',
  walimaMapLink: 'https://maps.google.com',
  cardUrl: import.meta.env.VITE_DEFAULT_CARD_URL || '',
  cardImageUrl: import.meta.env.VITE_DEFAULT_CARD_IMAGE || '',
  emergencyPhone: '',
  secondaryPhone: '',
  allowGuestPhotoUpload: true,
};
