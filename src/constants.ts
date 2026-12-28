import type {
  ActivityType,
  AdminDesignation,
  IssueCategoryName,
  IssuePriority,
  IssueStatus,
  TipCategoryName,
  WorkerField,
} from './types';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'ramchaitanya1813@gmail.com';

export const ISSUE_CATEGORIES: IssueCategoryName[] = [
  'Water Leakage',
  'Electricity Wastage',
  'Waste Management',
  'Poor Green Space Maintenance',
  'Environmental Pollution',
  'Other Environmental Issues',
];

export const ISSUE_PRIORITIES: IssuePriority[] = [
  'Low',
  'Medium',
  'High',
  'Urgent',
];

export const ISSUE_STATUSES: IssueStatus[] = [
  'Pending',
  'In Progress',
  'Resolved',
];

export const TIP_CATEGORIES: TipCategoryName[] = [
  'Save Water',
  'Save Electricity',
  'Waste Management',
  'Reduce Pollution',
  'Protect Green Spaces',
];

export const CAMPUS_NAME = 'LBRCE (Lakireddy Bali Reddy College of Engineering), Mylavaram';

export const CAMPUS_LOCATIONS = [
  'LBRCE Campus (General)',
  'LBRCE Canteen',
  'LBRCE Central Library',
  'LBRCE Campus Garden',
  'CSE / AIML / Data Science Block',
  'IT Department Block',
  'ECE Department Block',
  'EEE Department Block',
  'Mechanical Engineering Block',
  'Civil Engineering Block',
  'Administrative Block',
  'Auditorium & Seminar Halls',
  'Hostels & Residential Area',
  'Sports Ground & Gym',
  'Main Gate & Parking Area',
];

export const CAMPUS_LOCATION_SHORT_LABELS: Record<string, string> = {
  'LBRCE Canteen': 'Canteen',
  'LBRCE Central Library': 'Library',
  'LBRCE Campus Garden': 'Garden',
  'CSE / AIML / Data Science Block': 'CSE / AIML / DS',
  'IT Department Block': 'IT Block',
  'ECE Department Block': 'ECE Block',
  'EEE Department Block': 'EEE Block',
  'Mechanical Engineering Block': 'Mechanical',
  'Civil Engineering Block': 'Civil',
  'Administrative Block': 'Admin Block',
  'Sports Ground & Gym': 'Sports',
  'Main Gate & Parking Area': 'Main Gate',
};

export const LBRCE_QUICK_PLACES = [
  'LBRCE Canteen',
  'LBRCE Central Library',
  'LBRCE Campus Garden',
  'CSE / AIML / Data Science Block',
  'IT Department Block',
  'ECE Department Block',
  'EEE Department Block',
  'Mechanical Engineering Block',
  'Civil Engineering Block',
];

export const CAMPUS_LOCATION_SEARCH_QUERIES: Record<string, string> = {
  'LBRCE Campus (General)': 'Lakireddy Bali Reddy College of Engineering Mylavaram',
  'LBRCE Canteen': 'LBRCE Canteen Mylavaram',
  'LBRCE Central Library': 'LBRCE Central Library Mylavaram',
  'LBRCE Campus Garden': 'LBRCE Garden Park Mylavaram',
  'CSE / AIML / Data Science Block': 'LBRCE CSE Department Block Mylavaram',
  'IT Department Block': 'LBRCE IT Department Block Mylavaram',
  'ECE Department Block': 'LBRCE ECE Department Block Mylavaram',
  'EEE Department Block': 'LBRCE EEE Department Block Mylavaram',
  'Mechanical Engineering Block': 'LBRCE Mechanical Engineering Block Mylavaram',
  'Civil Engineering Block': 'LBRCE Civil Engineering Block Mylavaram',
  'Administrative Block': 'LBRCE Administrative Block Mylavaram',
  'Auditorium & Seminar Halls': 'LBRCE Auditorium Mylavaram',
  'Hostels & Residential Area': 'LBRCE Hostel Mylavaram',
  'Sports Ground & Gym': 'LBRCE Playground Mylavaram',
  'Main Gate & Parking Area': 'LBRCE Main Gate Mylavaram',
};

export const STUDENT_DEPARTMENTS = [
  { label: 'Computer Science and Engineering (CSE)', value: 'CSE' },
  { label: 'CSE – Artificial Intelligence and Machine Learning (AIML)', value: 'AIML' },
  { label: 'CSE – Data Science (DS)', value: 'Data Science' },
  { label: 'Information Technology (IT)', value: 'IT' },
  { label: 'Electronics and Communication Engineering (ECE)', value: 'ECE' },
  { label: 'Electrical and Electronics Engineering (EEE)', value: 'EEE' },
  { label: 'Mechanical Engineering', value: 'Mechanical' },
  { label: 'Civil Engineering', value: 'Civil' },
  { label: 'Other', value: 'Other' },
] as const;

export const LEADERBOARD_DEPARTMENTS = [
  'CSE',
  'AIML',
  'Data Science',
  'IT',
  'ECE',
  'EEE',
  'Mechanical',
  'Civil',
] as const;

export const ADMIN_DEPARTMENTS = [
  'CSE',
  'AIML',
  'Data Science',
  'IT',
  'ECE',
  'EEE',
  'Mechanical',
  'Civil',
  'Administration',
  'Maintenance',
  'All Departments',
] as const;

export const ACADEMIC_YEARS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
] as const;

export const SECTIONS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;

export const ADMIN_DESIGNATIONS: AdminDesignation[] = [
  'Principal',
  'Vice Principal',
  'Head of Department (HOD)',
  'Faculty',
  'Campus Administrator',
  'Maintenance Staff',
  'Sustainability Coordinator',
  'Other',
];

export const ACTIVITY_POINTS: Record<ActivityType, number> = {
  'Environmental Report': 10,
  'Green Activity': 20,
  'Sustainability Challenge': 15,
};

export const WORKER_FIELDS: WorkerField[] = [
  'Plumber',
  'Electrician',
  'Gardener',
  'Waste Management',
  'Environmental Specialist',
  'General Maintenance',
];

export const CATEGORY_DEFAULT_WORKER_FIELD: Record<IssueCategoryName, WorkerField> = {
  'Water Leakage': 'Plumber',
  'Electricity Wastage': 'Electrician',
  'Poor Green Space Maintenance': 'Gardener',
  'Waste Management': 'Waste Management',
  'Environmental Pollution': 'Environmental Specialist',
  'Other Environmental Issues': 'General Maintenance',
};

export const FAKE_REPORT_BLOCK_THRESHOLD = 3;

export const DEPARTMENTS = STUDENT_DEPARTMENTS.map((d) => d.value);

export const STUDENT_ROLL_REGEX = /^2[0-9]761A0[A-Z0-9]{3}$/;
export const STUDENT_ROLL_ERROR_MESSAGE = 'Student not found';

export const DUPLICATE_ISSUE_ERROR_MESSAGE = 'problem is already reported';

const slugifyKeyPart = (raw: string): string =>
  raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const shortHash36 = (input: string): string => {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
};

export const buildIssueDedupeKey = (
  location: string,
  building: string,
  category: string,
): string => {
  const loc = slugifyKeyPart(location) || 'unknown-place';
  const bld = slugifyKeyPart(building) || 'general';
  const cat = slugifyKeyPart(category) || 'other';
  const full = `${loc}__${bld}__${cat}`;
  if (full.length <= 120) return full;
  const hash = shortHash36(full);
  return `${full.slice(0, 120 - hash.length - 1)}-${hash}`;
};

export const normalizeRollNumber = (raw: string): string =>
  raw.trim().toUpperCase();

export const isValidStudentRollNumber = (raw: string): boolean =>
  STUDENT_ROLL_REGEX.test(normalizeRollNumber(raw));

export const PHONE_REGEX = /^[0-9]{10}$/;
export const PHONE_ERROR_MESSAGE = 'Phone number must be exactly 10 digits.';

export const normalizePhoneNumber = (raw: string): string =>
  raw.replace(/\D/g, '').slice(0, 10);

export const isValidPhoneNumber = (raw: string, allowEmpty = true): boolean => {
  const trimmed = raw.trim();
  if (allowEmpty && trimmed === '') return true;
  return PHONE_REGEX.test(trimmed);
};

export const normalizeDepartmentKey = (raw?: string): string => {
  if (!raw) return 'Other';
  const s = raw.trim().toLowerCase();
  if (s === 'cse' || s.includes('computer science and engineering (cse)')) return 'CSE';
  if (s.includes('aiml') || s.includes('artificial intelligence')) return 'AIML';
  if (s.includes('data science') || s === 'ds') return 'Data Science';
  if (s === 'it' || s.includes('information technology')) return 'IT';
  if (s === 'ece' || s.includes('electronics and communication')) return 'ECE';
  if (s === 'eee' || s.includes('electrical and electronics')) return 'EEE';
  if (s.includes('mechanical')) return 'Mechanical';
  if (s.includes('civil')) return 'Civil';
  if (s.includes('administration')) return 'Administration';
  if (s.includes('maintenance')) return 'Maintenance';
  if (s.includes('all')) return 'All Departments';
  return raw;
};

export const ASSETS = {
  heroCampus: '/src/assets/images/hero_green_campus_1798434064769.jpg',
  missionAerial: '/src/assets/images/campus_mission_aerial_1798434063354.jpg',
  tipWater: '/src/assets/images/tip_water_conservation_1798434066034.jpg',
  tipSolar: '/src/assets/images/tip_solar_energy_1798434064960.jpg',
  tipWaste: '/src/assets/images/tip_waste_recycling_1798434064021.jpg',
  tipGreen: '/src/assets/images/tip_green_spaces_1798434065016.jpg',
};

export const TIP_CATEGORY_IMAGE: Record<TipCategoryName, string | null> = {
  'Save Water': ASSETS.tipWater,
  'Save Electricity': ASSETS.tipSolar,
  'Waste Management': ASSETS.tipWaste,
  'Protect Green Spaces': ASSETS.tipGreen,
  'Reduce Pollution': null,
};

export const SEED_SUSTAINABILITY_TIPS: Array<{
  tipId: string;
  title: string;
  description: string;
  category: TipCategoryName;
  impactNote: string;
}> = [
  {
    tipId: 'tip-lights-off',
    title: 'Power down empty classrooms',
    description:
      'Switch off overhead lights, ceiling fans, and projectors when leaving lecture halls or study rooms, even for short breaks.',
    category: 'Save Electricity',
    impactNote: 'Immediate reduction in idle classroom electricity draw.',
  },
  {
    tipId: 'tip-report-leaks',
    title: 'Report dripping taps immediately',
    description:
      'A single slow leak in a restroom or hostel corridor wastes substantial potable water every day. Log it in Green Campus as soon as you spot it.',
    category: 'Save Water',
    impactNote: 'Faster maintenance response curbs avoidable water loss.',
  },
  {
    tipId: 'tip-reusable-bottle',
    title: 'Carry a reusable water bottle',
    description:
      'Use filtered campus refill stations across academic blocks and residences instead of purchasing single-use plastic bottles.',
    category: 'Waste Management',
    impactNote: 'Cuts daily single-use plastic waste across cafeterias.',
  },
  {
    tipId: 'tip-separate-waste',
    title: 'Sort dry recyclables and compost',
    description:
      'Place clean paper, cans, and plastics into recycling compartments and organic food scraps into compost bins before disposal.',
    category: 'Waste Management',
    impactNote: 'Improves recycling purity and reduces landfill dumping.',
  },
  {
    tipId: 'tip-cycle-or-walk',
    title: 'Walk, cycle, or share rides',
    description:
      'Choose pedestrian paths, campus bicycles, or shared shuttles for short commutes between residences and academic buildings.',
    category: 'Reduce Pollution',
    impactNote: 'Lowers tailpipe emissions and congestion near campus quads.',
  },
  {
    tipId: 'tip-tree-planting',
    title: 'Join native tree-planting drives',
    description:
      'Volunteer during seasonal landscaping drives and avoid trampling newly mulched lawns or saplings along walkways.',
    category: 'Protect Green Spaces',
    impactNote: 'Strengthens shade canopy and local biodiversity.',
  },
  {
    tipId: 'tip-natural-daylight',
    title: 'Use daylight before artificial lighting',
    description:
      'Open blinds in libraries and studio spaces during morning hours and keep HVAC doors closed when cooling is active.',
    category: 'Save Electricity',
    impactNote: 'Balances indoor comfort with lower peak cooling load.',
  },
  {
    tipId: 'tip-water-labs',
    title: 'Turn off lab and sink valves tightly',
    description:
      'Check laboratory faucets, hose bibs, and garden sprinklers after practical sessions to ensure valves close fully.',
    category: 'Save Water',
    impactNote: 'Prevents overnight overflow in labs and green beds.',
  },
  {
    tipId: 'tip-no-idling',
    title: 'Avoid idling engines in parking zones',
    description:
      'Turn off delivery vans and personal vehicles while waiting near drop-off points, library entrances, or hostel gates.',
    category: 'Reduce Pollution',
    impactNote: 'Keeps ground-level air cleaner for walking students.',
  },
];

export const SEED_CATEGORIES = [
  {
    categoryId: 'cat-water-leakage',
    name: 'Water Leakage',
    description: 'Leaking taps, burst pipes, dripping coolers, and restroom fixture faults.',
    targetResolutionHours: 24,
    active: true,
  },
  {
    categoryId: 'cat-electricity-wastage',
    name: 'Electricity Wastage',
    description: 'Lights, fans, air conditioning, or lab equipment running in unoccupied spaces.',
    targetResolutionHours: 24,
    active: true,
  },
  {
    categoryId: 'cat-waste-management',
    name: 'Waste Management',
    description: 'Overflowing bins, improper recycling segregation, or litter accumulation.',
    targetResolutionHours: 18,
    active: true,
  },
  {
    categoryId: 'cat-green-spaces',
    name: 'Poor Green Space Maintenance',
    description: 'Damaged gardens, dry irrigation lines, broken benches, or neglected lawns.',
    targetResolutionHours: 72,
    active: true,
  },
  {
    categoryId: 'cat-pollution',
    name: 'Environmental Pollution',
    description: 'Air quality hazards, noise disturbances, chemical spills, or smoke emissions.',
    targetResolutionHours: 12,
    active: true,
  },
  {
    categoryId: 'cat-other',
    name: 'Other Environmental Issues',
    description: 'Any campus sustainability concern outside the standard categories.',
    targetResolutionHours: 48,
    active: true,
  },
];

export const SEED_ANNOUNCEMENTS = [
  {
    announcementId: 'ann-campus-launch',
    title: 'Green Campus portal is now active across all blocks',
    body: 'Students and faculty can report water, energy, waste, and green-space issues directly to facilities operations and track progress transparently.',
    category: 'Platform Update',
  },
  {
    announcementId: 'ann-segregation-drive',
    title: 'Weekly waste segregation review every Friday',
    body: 'Please ensure clean recyclables and compostables are placed in designated timber courtyard stations before 4:00 PM collection.',
    category: 'Waste Initiative',
  },
];

export type ReductionTopic =
  | 'Water Wastage'
  | 'Electricity Wastage'
  | 'Construction Pollution'
  | 'Environmental Pollution'
  | 'Other Pollutions';

export interface ReductionSuggestionGroup {
  topic: ReductionTopic;
  summary: string;
  tipCategory: TipCategoryName;
  actions: Array<{
    title: string;
    detail: string;
  }>;
}

export const CAMPUS_REDUCTION_SUGGESTIONS: ReductionSuggestionGroup[] = [
  {
    topic: 'Water Wastage',
    summary: 'Cut avoidable potable water loss across washrooms, hostels, labs, and gardens.',
    tipCategory: 'Save Water',
    actions: [
      {
        title: 'Install low-flow aerators and push-taps',
        detail: 'Fit aerators on restroom and canteen sinks so handwashing uses less flow without losing pressure.',
      },
      {
        title: 'Report and fix leaks fast',
        detail: 'Log dripping taps, overflowing overhead tanks, and pipe bursts immediately in Green Campus for plumber dispatch.',
      },
      {
        title: 'Use drip irrigation and early-morning watering',
        detail: 'Water the Campus Garden at dawn or dusk with drip lines to sharply reduce evaporation losses.',
      },
      {
        title: 'Harvest rainwater and reuse RO reject water',
        detail: 'Route roof runoff into recharge pits and collect AC/RO reject water for mopping corridors and landscaping.',
      },
      {
        title: 'Place stainless refill stations near blocks',
        detail: 'Encourage reusable bottles and monitor drinking-water coolers for stuck float valves or dripping nozzles.',
      },
    ],
  },
  {
    topic: 'Electricity Wastage',
    summary: 'Lower idle power draw in classrooms, labs, hostels, and outdoor lighting.',
    tipCategory: 'Save Electricity',
    actions: [
      {
        title: 'Daylight-first classrooms and LED retrofits',
        detail: 'Open blinds during morning lectures, switch off perimeter lights, and replace tube lights with efficient LEDs.',
      },
      {
        title: 'Add occupancy and daylight sensors',
        detail: 'Automate lights and fans in corridors, washrooms, library stacks, and stairwells so empty zones turn off.',
      },
      {
        title: 'Enforce computer lab shutdown checklists',
        detail: 'Power down monitors, projectors, and UPS banks after practical sessions and enable aggressive sleep timers.',
      },
      {
        title: 'Set ACs to 24°C and seal doors',
        detail: 'Keep classroom and seminar hall doors closed when cooling is on, and clean AC filters regularly for efficiency.',
      },
      {
        title: 'Expand rooftop solar and smart sub-metering',
        detail: 'Generate clean daytime power on academic block roofs and track per-block loads to spot abnormal spikes.',
      },
    ],
  },
  {
    topic: 'Construction Pollution',
    summary: 'Control dust, runoff, noise, and debris during campus renovation and building work.',
    tipCategory: 'Reduce Pollution',
    actions: [
      {
        title: 'Enclose active sites with green dust nets',
        detail: 'Wrap scaffolding and site boundaries in fine mesh sheeting to keep cement and sand dust away from classrooms.',
      },
      {
        title: 'Mist exposed soil and cover stockpiles',
        detail: 'Sprinkle water on dusty haul paths and keep sand, gravel, and cement bags covered with tarpaulins.',
      },
      {
        title: 'Cover material trucks and wash tires',
        detail: 'Require covered loads for entering/exiting vehicles so mud and aggregate do not spill onto campus roads.',
      },
      {
        title: 'Segregate and reuse construction debris',
        detail: 'Sort brick, concrete, metal, and wood scrap; crush clean rubble for pathway sub-bases instead of dumping.',
      },
      {
        title: 'Schedule noisy work outside exam hours',
        detail: 'Restrict drilling, cutting, and heavy machinery to approved daytime windows away from quiet academic periods.',
      },
      {
        title: 'Add silt traps near storm drains',
        detail: 'Filter muddy runoff before it enters campus drainage channels to prevent soil siltation and drain blockages.',
      },
    ],
  },
  {
    topic: 'Environmental Pollution',
    summary: 'Protect campus air, soil, and waterways from everyday emissions and contamination.',
    tipCategory: 'Protect Green Spaces',
    actions: [
      {
        title: 'Ban open burning of leaves and trash',
        detail: 'Send dry leaves and canteen food scraps to compost pits or biogas units instead of burning them.',
      },
      {
        title: 'Enforce no-idling zones at gates and parking',
        detail: 'Ask buses, delivery vans, and personal vehicles to switch off engines while waiting near entrances and hostels.',
      },
      {
        title: 'Promote walking, cycling, and shared commutes',
        detail: 'Keep shaded footpaths clear and maintain cycle racks so students use fewer fuel vehicles between blocks.',
      },
      {
        title: 'Neutralize and properly dispose lab chemicals',
        detail: 'Store used acids, solvents, and dyes in labeled containers—never pour laboratory effluent into regular sinks.',
      },
      {
        title: 'Grow dense native green buffers',
        detail: 'Plant native shade trees and hedges along road edges to trap airborne dust and cool campus microclimates.',
      },
    ],
  },
  {
    topic: 'Other Pollutions',
    summary: 'Tackle noise, single-use plastics, e-waste, and light pollution across campus.',
    tipCategory: 'Waste Management',
    actions: [
      {
        title: 'Noise: Maintain silent zones and low-horn policy',
        detail: 'Mark library, seminar, and classroom corridors as silent zones and keep generator enclosures acoustic-lined.',
      },
      {
        title: 'Plastic: Go single-use free at the canteen',
        detail: 'Switch to steel plates, paper wraps, and cloth bags; use color-coded dry, wet, and recyclable bins everywhere.',
      },
      {
        title: 'E-waste: Collect electronics separately',
        detail: 'Provide locked e-waste bins for dead batteries, chargers, bulbs, and circuit boards for certified recycling.',
      },
      {
        title: 'Light: Use shielded downward outdoor LEDs',
        detail: 'Aim pathway and parking lamps downward on timers or motion dimmers to cut night glare and wasted skyglow.',
      },
      {
        title: 'Paper: Move assignments and notices digital',
        detail: 'Favor LMS submissions, QR notices, and double-sided printing to reduce ink, toner, and paper waste.',
      },
    ],
  },
];

