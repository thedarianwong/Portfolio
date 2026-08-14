export type PanelType = 'static' | 'video';
export type PanelLayout = 'full-bleed' | 'split' | 'stat-sheet';
// Frame shape drives the panel's crop/size, matched to the shot type the
// art was generated for -- a wide establishing shot and a tight close-up
// should never render in the same box. See Panel.tsx's FRAME_STYLES.
export type PanelFrame = 'wide' | 'tall' | 'square' | 'medium';

export interface Panel {
  id: string;
  type: PanelType;
  art: string;
  poster?: string;
  caption: string;
  layout: PanelLayout;
  frame?: PanelFrame;
  sourceRef?: string;
  cta?: boolean;
  skillCategory?: string;
}

export interface Chapter {
  id: string;
  title: string;
  navLabel: string;
  subtitle?: string;
  bg: string;
  glow: string;
  panels: Panel[];
}

const PLACEHOLDER = '/story/placeholder.svg';

export const chapters: Chapter[] = [
  {
    id: 'prologue',
    title: 'Prologue',
    navLabel: 'Prologue',
    bg: '#0d0a1a',
    glow: 'rgba(120,90,220,0.25)',
    panels: [
      {
        id: 'prologue-title',
        type: 'static',
        art: '/story/ch0/prologue-cutout.png',
        caption: 'Darian Wong — a story about chasing signal in the noise.',
        layout: 'full-bleed',
        frame: 'tall',
      },
    ],
  },
  {
    id: 'origins',
    title: 'Ch. 1 — Origins',
    navLabel: 'Ch.01',
    subtitle: 'Where it started, and who I am off the clock',
    bg: '#0a141c',
    glow: 'rgba(90,180,200,0.2)',
    panels: [
      {
        id: 'origins-sfu',
        type: 'static',
        art: '/story/ch1/origins-sfu.png',
        caption: 'Vancouver, 2022. Math & Computing Science at SFU — the spark that turned curiosity into code.',
        layout: 'full-bleed',
        frame: 'wide',
        sourceRef: 'education:edu-1',
      },
      {
        id: 'origins-basketball',
        type: 'static',
        art: '/story/ch1/origins-basketball.png',
        caption: 'Some problems are best solved on hardwood. The court taught me how to lose well before anything else did.',
        layout: 'full-bleed',
        frame: 'tall',
      },
      {
        id: 'origins-trading',
        type: 'static',
        art: '/story/ch1/origins-trading.png',
        caption: "Charts open at midnight, coffee going cold. Reading markets is its own kind of data pipeline.",
        layout: 'full-bleed',
        frame: 'square',
      },
      {
        id: 'origins-social',
        type: 'static',
        art: '/story/ch1/origins-social.png',
        caption: "None of this happens alone — the people around the table matter as much as the work.",
        layout: 'full-bleed',
        frame: 'medium',
      },
    ],
  },
  {
    id: 'guild',
    title: 'Ch. 2 — The Guild',
    navLabel: 'Ch.02',
    subtitle: 'Finding your party before the training montage',
    bg: '#1a130a',
    glow: 'rgba(230,170,90,0.22)',
    panels: [
      {
        id: 'guild-mentor',
        type: 'static',
        art: PLACEHOLDER,
        caption: 'First year of leading anyone: two first-year students, a lot of questions, and no script.',
        layout: 'split',
        frame: 'medium',
        sourceRef: 'experience:lead-3',
      },
      {
        id: 'guild-surge',
        type: 'static',
        art: PLACEHOLDER,
        caption: 'Recruiting and onboarding for a 50-person exec team taught me more about people than any course did.',
        layout: 'split',
        frame: 'square',
        sourceRef: 'experience:lead-2',
      },
      {
        id: 'guild-president',
        type: 'static',
        art: PLACEHOLDER,
        caption: "Ten people, one exec team, one very ambitious event. This is where I learned to lead, not just help.",
        layout: 'split',
        frame: 'wide',
        sourceRef: 'experience:lead-1',
      },
    ],
  },
  {
    id: 'training',
    title: 'Ch. 3 — Training Arc',
    navLabel: 'Ch.03',
    subtitle: 'The grind before the highlight reel',
    bg: '#0a0e1c',
    glow: 'rgba(90,130,230,0.22)',
    panels: [
      {
        id: 'training-grind-late-night',
        type: 'static',
        art: PLACEHOLDER,
        caption: 'Endless nights of tutorials, docs, and debugging. Nobody sees the grind before the highlight reel.',
        layout: 'full-bleed',
        frame: 'square',
      },
      {
        id: 'training-grind-practice',
        type: 'static',
        art: PLACEHOLDER,
        caption: 'Every skill on this list cost hours nobody clocks.',
        layout: 'full-bleed',
        frame: 'medium',
      },
      {
        id: 'training-languages',
        type: 'static',
        art: PLACEHOLDER,
        caption: 'The languages I think in.',
        layout: 'stat-sheet',
        skillCategory: 'Languages',
      },
      {
        id: 'training-data-ml',
        type: 'static',
        art: PLACEHOLDER,
        caption: 'Turning raw data into something a business can act on.',
        layout: 'stat-sheet',
        skillCategory: 'Data & ML',
      },
      {
        id: 'training-frontend',
        type: 'static',
        art: PLACEHOLDER,
        caption: 'Building the parts people actually see and touch.',
        layout: 'stat-sheet',
        skillCategory: 'Frontend',
      },
      {
        id: 'training-backend',
        type: 'static',
        art: PLACEHOLDER,
        caption: 'The parts that keep everything else honest.',
        layout: 'stat-sheet',
        skillCategory: 'Backend',
      },
      {
        id: 'training-cloud',
        type: 'static',
        art: PLACEHOLDER,
        caption: 'Shipping it, and keeping it shipped.',
        layout: 'stat-sheet',
        skillCategory: 'Cloud & DevOps',
      },
    ],
  },
  {
    id: 'side-quests',
    title: 'Ch. 4 — Side Quests',
    navLabel: 'Ch.04',
    subtitle: 'The projects that leveled me up on the side',
    bg: '#1a0f0a',
    glow: 'rgba(230,130,70,0.22)',
    panels: [
      {
        id: 'sidequest-portfolio',
        type: 'static',
        art: PLACEHOLDER,
        caption: 'Side quest: the site you\'re standing on right now.',
        layout: 'full-bleed',
        frame: 'medium',
        sourceRef: 'project:proj-w1',
      },
      {
        id: 'sidequest-transit',
        type: 'static',
        art: PLACEHOLDER,
        caption: 'Side quest: turning a city\'s worth of transit data into something legible.',
        layout: 'full-bleed',
        frame: 'wide',
        sourceRef: 'project:proj-d1',
      },
      {
        id: 'sidequest-hackathon',
        type: 'static',
        art: PLACEHOLDER,
        caption: 'Side quest: judging 800+ hackers in real time, live, with no room for bugs.',
        layout: 'full-bleed',
        frame: 'wide',
        sourceRef: 'project:proj-w4',
      },
    ],
  },
  {
    id: 'boss-battles',
    title: 'Ch. 5 — Boss Battles',
    navLabel: 'Ch.05',
    subtitle: 'Real fights, real stakes',
    bg: '#1a0a0a',
    glow: 'rgba(220,80,80,0.25)',
    panels: [
      {
        id: 'boss-work-1',
        type: 'static',
        art: PLACEHOLDER,
        caption: "First real job, first real deadline. The corporate world doesn't go easy on rookies.",
        layout: 'full-bleed',
        frame: 'medium',
        sourceRef: 'experience:work-1',
      },
      {
        id: 'boss-work-2',
        type: 'static',
        art: PLACEHOLDER,
        caption: 'Round two. Different stack, same lesson: ship it, then make it better.',
        layout: 'full-bleed',
        frame: 'square',
        sourceRef: 'experience:work-2',
      },
      {
        id: 'boss-work-3',
        type: 'static',
        art: PLACEHOLDER,
        caption: 'Every battle leaves you better equipped for the next one.',
        layout: 'full-bleed',
        frame: 'wide',
        sourceRef: 'experience:work-3',
      },
      {
        id: 'boss-work-4',
        type: 'static',
        art: PLACEHOLDER,
        caption: 'The grind rarely looks glamorous from the inside.',
        layout: 'full-bleed',
        frame: 'medium',
        sourceRef: 'experience:work-4',
      },
    ],
  },
  {
    id: 'present-day',
    title: 'Final Chapter — Present Day',
    navLabel: 'Present',
    subtitle: 'To be continued...',
    bg: '#0a1a14',
    glow: 'rgba(90,220,160,0.22)',
    panels: [
      {
        id: 'present-day-cta',
        type: 'static',
        art: PLACEHOLDER,
        caption: "Still leveling up. To be continued...",
        layout: 'full-bleed',
        frame: 'tall',
        cta: true,
      },
    ],
  },
];
