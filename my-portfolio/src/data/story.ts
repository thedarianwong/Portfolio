export type PanelType = 'static' | 'video';
// Frame shape drives the panel's crop/size, matched to the shot type the
// art was generated for -- a wide establishing shot and a tight close-up
// should never render in the same box. Shape only, not width: a panel's
// width comes from whether it's solo (full content width) or sharing a
// PanelRow (half width) -- see Panel.tsx's FRAME_STYLES.
export type PanelFrame = 'wide' | 'tall' | 'square' | 'medium' | 'hero';

export interface Panel {
  id: string;
  type: PanelType;
  art: string;
  poster?: string;
  alt: string;
  frame: PanelFrame;
}

// A chapter's beats are pure art (SoloPanel/PanelRow), narration
// (Monologue), or a skill-tree beat (StatBeat) -- never a mix of art and
// text in the same beat. Captions/monologue lines never get baked into
// generated art; they render as their own floating text between panels.
export interface SoloPanel {
  kind: 'panel';
  panel: Panel;
}

export interface PanelRow {
  kind: 'row';
  panels: [Panel, Panel];
}

export interface Monologue {
  kind: 'text';
  line: string;
  sourceRef?: string; // e.g. "experience:work-1" -- renders a DataCard beneath
  cta?: boolean; // renders the resume/contact block (finale only)
  category?: string; // small uppercase eyebrow above the line, e.g. "SOFTWARE"
  mentions?: string[]; // sourceRefs -- renders a row of compact MentionCards beneath
  link?: { label: string; href: string }; // renders a CTA pill (e.g. "View full inventory")
}

export interface StatBeat {
  kind: 'stat';
  skillCategory: string;
  caption: string;
}

// Two stat cards sharing a row -- e.g. Frontend + Backend, read as two
// halves of the same build rather than sequential solo beats.
export interface StatRow {
  kind: 'statRow';
  items: [{ skillCategory: string; caption: string }, { skillCategory: string; caption: string }];
}

export type Beat = SoloPanel | PanelRow | Monologue | StatBeat | StatRow;

export interface Chapter {
  id: string;
  title: string;
  navLabel: string;
  subtitle?: string;
  bg: string;
  glow: string;
  beats: Beat[];
}

export const chapters: Chapter[] = [
  {
    id: 'prologue',
    title: 'Prologue',
    navLabel: 'Prologue',
    bg: '#0d0a1a',
    glow: 'rgba(120,90,220,0.25)',
    beats: [
      {
        kind: 'panel',
        panel: {
          id: 'prologue-watch',
          type: 'static',
          art: '/story/ch0/PROLOGUE_01.jpeg',
          alt: 'Back three-quarter silhouette of Darian at a rooftop railing at night, a glowing chart line arcing up beside him over the city skyline.',
          frame: 'tall',
        },
      },
      {
        kind: 'text',
        line: 'Everyone else sees a skyline. I see a pattern about to break.',
      },
      {
        kind: 'panel',
        panel: {
          id: 'prologue-tell',
          type: 'static',
          art: '/story/ch0/PROLOGUE_02.jpeg',
          alt: "Close-up on Darian's hand resting on the rooftop railing, the chart line passing close beside it, city lights blurred below.",
          frame: 'square',
        },
      },
      {
        kind: 'text',
        line: "Somewhere under all this noise, there's always a signal.",
      },
      {
        kind: 'panel',
        panel: {
          id: 'prologue-gather',
          type: 'static',
          art: '/story/ch0/PROLOGUE_03.jpeg',
          alt: 'Wide shot of drifting code and chart-line particles converging above the rooftop, Darian small and distant below.',
          frame: 'wide',
        },
      },
      {
        kind: 'text',
        line: "But this didn't start on a rooftop. It started three years earlier.",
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
    beats: [
      {
        kind: 'panel',
        panel: {
          id: 'origins-walk',
          type: 'static',
          art: '/story/ch1/ORIGIN_01.jpeg',
          alt: 'Back three-quarter silhouette of Darian walking across the SFU campus quad at golden hour, backpack over one shoulder.',
          frame: 'wide',
        },
      },
      {
        kind: 'panel',
        panel: {
          id: 'origins-stride',
          type: 'static',
          art: '/story/ch1/ORIGIN_02.jpeg',
          alt: "Close-up on Darian's hand adjusting a backpack strap mid-stride, campus buildings blurred behind.",
          frame: 'square',
        },
      },
      {
        kind: 'text',
        line: 'Math and Computing Science. This is where the spark starts.',
        sourceRef: 'education:edu-1',
      },
      {
        kind: 'panel',
        panel: {
          id: 'origins-drive',
          type: 'static',
          art: '/story/ch1/ORIGIN_03.jpeg',
          alt: 'Silhouette of Darian mid-dribble on an outdoor basketball court at night, floodlights overhead.',
          frame: 'wide',
        },
      },
      {
        kind: 'panel',
        panel: {
          id: 'origins-rise',
          type: 'static',
          art: '/story/ch1/ORIGIN_04.jpeg',
          alt: "Silhouette of Darian fully extended mid-air during a jump shot, ball trailing light.",
          frame: 'tall',
        },
      },
      {
        kind: 'panel',
        panel: {
          id: 'origins-net',
          type: 'static',
          art: '/story/ch1/ORIGIN_05.jpeg',
          alt: 'Close-up of a basketball dropping through the net, light particles scattering.',
          frame: 'square',
        },
      },
      {
        kind: 'text',
        line: "Some problems you can't debug your way out of. You just have to keep taking the shot.",
      },
      {
        kind: 'panel',
        panel: {
          id: 'origins-glow',
          type: 'static',
          art: '/story/ch1/ORIGIN_06.jpeg',
          alt: 'Silhouette of Darian at a desk past midnight, candlestick charts glowing across multiple monitors.',
          frame: 'wide',
        },
      },
      {
        kind: 'panel',
        panel: {
          id: 'origins-pattern',
          type: 'static',
          art: '/story/ch1/ORIGIN_07.jpeg',
          alt: "Close-up on Darian's hands typing on a keyboard, chart data reflected on the desk.",
          frame: 'square',
        },
      },
      {
        kind: 'text',
        line: "Everyone thinks this is gambling. It's not — it's just another data pipeline. Signal in, noise out.",
      },
      {
        kind: 'panel',
        panel: {
          id: 'origins-group',
          type: 'static',
          art: '/story/ch1/ORIGIN_08.jpeg',
          alt: 'A small group of friends around an outdoor table at dusk under warm string lights.',
          frame: 'wide',
        },
      },
      {
        kind: 'panel',
        panel: {
          id: 'origins-laugh',
          type: 'static',
          art: '/story/ch1/ORIGIN_09.jpeg',
          alt: 'Close-up reveal of Darian laughing, warmly lit by string lights at the outdoor table.',
          frame: 'medium',
        },
      },
      {
        kind: 'text',
        line: "None of this — the grades, the grind, the charts — means anything if there's no one to come back to at the end of it.",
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
    beats: [
      {
        kind: 'panel',
        panel: {
          id: 'guild-lean-in',
          type: 'static',
          art: '/story/ch2/GUILD_01.jpeg',
          alt: 'Darian leaning across a study table explaining something to two nervous first-year students, warm desk lamp glow.',
          frame: 'wide',
        },
      },
      {
        kind: 'panel',
        panel: {
          id: 'guild-notes',
          type: 'static',
          art: '/story/ch2/GUILD_02.jpeg',
          alt: "Close-up on Darian's hand pointing at a diagram on a notebook page, a glowing annotation circle tracing part of it.",
          frame: 'square',
        },
      },
      {
        kind: 'text',
        line: "Two first-years, no script. I didn't have this when I started — wish I did.",
        sourceRef: 'experience:lead-3',
      },
      {
        kind: 'panel',
        panel: {
          id: 'guild-exchange',
          type: 'static',
          art: '/story/ch2/GUILD_03.jpeg',
          alt: 'Darian handing a laptop to an interview candidate in a bustling tech club office, monitors glowing with code behind them.',
          frame: 'wide',
        },
      },
      {
        kind: 'panel',
        panel: {
          id: 'guild-onboarding-doc',
          type: 'static',
          art: '/story/ch2/GUILD_04.jpeg',
          alt: "Close-up on Darian's hands typing, a checklist glowing on the laptop screen.",
          frame: 'square',
        },
      },
      {
        kind: 'text',
        line: "Two became fifty. Every hire's still a bet — just a bigger one now.",
        sourceRef: 'experience:lead-2',
      },
      {
        kind: 'panel',
        panel: {
          id: 'guild-address',
          type: 'static',
          art: '/story/ch2/GUILD_05.jpeg',
          alt: 'Silhouette of Darian addressing a small crowd on stage, a batik-patterned backdrop glowing gold and violet behind him.',
          frame: 'wide',
        },
      },
      {
        kind: 'panel',
        panel: {
          id: 'guild-room',
          type: 'static',
          art: '/story/ch2/GUILD_06.jpeg',
          alt: "Chest-up shot of Darian mid-gesture on stage, the batik-patterned backdrop glowing softly behind him.",
          frame: 'medium',
        },
      },
      {
        kind: 'text',
        line: "Fifty became ten I had to actually lead — not just help anymore. If this works, it's because of all of them.",
        sourceRef: 'experience:lead-1',
      },
      {
        kind: 'text',
        line: "Turns out the training montage was already underway. I just didn't call it that yet.",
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
    beats: [
      {
        kind: 'text',
        line: "Nobody posts this part. The part where it's 2am and the stack trace still doesn't make sense.",
      },
      {
        kind: 'panel',
        panel: {
          id: 'training-stack-trace',
          type: 'static',
          art: '/story/ch3/TRAINING_01.jpeg',
          alt: 'Darian at his desk past midnight, syntax-highlighted code glowing on the monitor.',
          frame: 'square',
        },
      },
      { kind: 'stat', skillCategory: 'Languages', caption: 'The languages I think in.' },
      {
        kind: 'panel',
        panel: {
          id: 'training-dashboard',
          type: 'static',
          art: '/story/ch3/TRAINING_02.jpeg',
          alt: 'Darian surrounded by monitors glowing with charts and dashboards, an open book beside the keyboard.',
          frame: 'wide',
        },
      },
      {
        kind: 'stat',
        skillCategory: 'Data & ML',
        caption: 'Turning raw data into something a business can act on.',
      },
      {
        kind: 'panel',
        panel: {
          id: 'training-pipeline',
          type: 'static',
          art: '/story/ch3/TRAINING_03.jpeg',
          alt: 'Darian looking at a tablet glowing with an abstract deployment pipeline diagram.',
          frame: 'wide',
        },
      },
      {
        kind: 'panel',
        panel: {
          id: 'training-whiteboard',
          type: 'static',
          art: '/story/ch3/TRAINING_04.jpeg',
          alt: 'Darian explaining a pipeline diagram on a whiteboard to a peer in a tech club office.',
          frame: 'medium',
        },
      },
      {
        kind: 'text',
        line: "If I can't explain it to a whiteboard, I definitely can't explain it in an interview.",
      },
      {
        kind: 'stat',
        skillCategory: 'Cloud & DevOps',
        caption: 'Shipping it, and keeping it shipped.',
      },
      {
        kind: 'row',
        panels: [
          {
            id: 'training-interface',
            type: 'static',
            art: '/story/ch3/TRAINING_05.jpeg',
            alt: "Close-up on Darian's hand sketching a UI wireframe on a tablet.",
            frame: 'square',
          },
          {
            id: 'training-foundation',
            type: 'static',
            art: '/story/ch3/TRAINING_06.jpeg',
            alt: 'A monitor glowing with a backend architecture diagram of connected services and a database.',
            frame: 'square',
          },
        ],
      },
      {
        kind: 'text',
        line: 'Every bar on this chart cost hours nobody clocked.',
      },
      {
        kind: 'statRow',
        items: [
          { skillCategory: 'Frontend', caption: 'Building the parts people actually see and touch.' },
          { skillCategory: 'Backend', caption: 'The parts that keep everything else honest.' },
        ],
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
    beats: [
      // Exhibit I -- SOFTWARE
      {
        kind: 'panel',
        panel: {
          id: 'sidequest-cafe',
          type: 'static',
          art: '/story/ch4/SIDEQUEST_01.jpeg',
          alt: 'A cozy Komeda Cafe interior in Aichi, Japan, staff behind the counter, a scheduling app glowing on a tablet.',
          frame: 'wide',
        },
      },
      {
        kind: 'panel',
        panel: {
          id: 'sidequest-counter',
          type: 'static',
          art: '/story/ch4/SIDEQUEST_02.jpeg',
          alt: 'A bubble tea shop counter, colorful drinks lined up, an order-taking tablet glowing on the counter.',
          frame: 'medium',
        },
      },
      {
        kind: 'text',
        category: 'SOFTWARE',
        line: 'Not every problem needs a research paper. Sometimes it just needs software that works.',
        sourceRef: 'project:proj-s2',
      },
      {
        kind: 'text',
        line: 'A few more side quests:',
        mentions: ['project:proj-s3', 'project:proj-s4', 'project:proj-s5'],
      },
      // Exhibit II -- DATA / AI
      {
        kind: 'panel',
        panel: {
          id: 'sidequest-platform',
          type: 'static',
          art: '/story/ch4/SIDEQUEST_03.jpeg',
          alt: 'A SkyTrain platform at dusk, commuters waiting, a ghosted overlay of transit lines and data points.',
          frame: 'wide',
        },
      },
      {
        kind: 'panel',
        panel: {
          id: 'sidequest-ticker',
          type: 'static',
          art: '/story/ch4/SIDEQUEST_04.jpeg',
          alt: 'A financial district skyline at night, a massive glowing candlestick chart arcing across the sky.',
          frame: 'wide',
        },
      },
      {
        kind: 'text',
        category: 'DATA / AI',
        line: "A whole city moves through this data every day. Somebody should make it readable.",
        sourceRef: 'project:proj-d1',
      },
      {
        kind: 'text',
        line: 'A few more side quests:',
        mentions: ['project:proj-d7', 'project:proj-d8', 'project:proj-d2'],
      },
      // Exhibit III -- OPERATIONS RESEARCH
      {
        kind: 'panel',
        panel: {
          id: 'sidequest-stage',
          type: 'static',
          art: '/story/ch4/SIDEQUEST_05.jpeg',
          alt: 'An academic conference hall, a presentation screen glowing with an optimization diagram, Darian seated among the audience.',
          frame: 'wide',
        },
      },
      {
        kind: 'text',
        category: 'OPERATIONS RESEARCH',
        line: 'Top 5 in the country, for a problem nobody thinks about until they need it.',
        sourceRef: 'project:proj-or1',
      },
      {
        kind: 'text',
        line: "That's the highlight reel. There's more in the full archive.",
        link: { label: 'View full inventory', href: '#' },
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
    beats: [
      {
        kind: 'panel',
        panel: {
          id: 'boss-platform',
          type: 'static',
          art: '/story/ch5/BOSS_01.jpeg',
          alt: 'Darian stepping off a SkyTrain and through the fare gates at morning rush hour, badge visible.',
          frame: 'wide',
        },
      },
      {
        kind: 'text',
        line: "First real job, first real deadline. The corporate world doesn't go easy on rookies.",
        sourceRef: 'experience:work-1',
      },
      {
        kind: 'panel',
        panel: {
          id: 'boss-perimeter',
          type: 'static',
          art: '/story/ch5/BOSS_02.jpeg',
          alt: 'Darian walking past a downtown construction site perimeter with a laptop bag, a crane rising behind the fence.',
          frame: 'tall',
        },
      },
      {
        kind: 'text',
        line: 'Different stack, same lesson: ship it, then make it better.',
        sourceRef: 'experience:work-2',
      },
      {
        kind: 'panel',
        panel: {
          id: 'boss-entrance',
          type: 'static',
          art: '/story/ch5/BOSS_03.jpeg',
          alt: 'Darian seated in a credit union branch lobby in profile, an ATM visible through the glass behind him.',
          frame: 'wide',
        },
      },
      {
        kind: 'text',
        line: 'Every battle leaves you better equipped for the next one.',
        sourceRef: 'experience:work-3',
      },
      {
        kind: 'panel',
        panel: {
          id: 'boss-skyline',
          type: 'static',
          art: '/story/ch5/BOSS_04.jpeg',
          alt: 'A downtown skyline at dawn, no figures, faint drifting data particles near one tower.',
          frame: 'hero',
        },
      },
      {
        kind: 'text',
        line: "This fight hasn't started yet. But I've been training for it the whole time.",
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
    beats: [
      {
        kind: 'panel',
        panel: {
          id: 'present-mountain',
          type: 'static',
          art: '/story/present/PRESENT_01.jpeg',
          alt: 'Back view of Darian in his long dark coat, standing at the edge of a vista overlooking mountains and the city.',
          frame: 'wide',
        },
      },
      {
        kind: 'text',
        line: "Still a long way to go. Wouldn't have it any other way.",
      },
      {
        kind: 'panel',
        panel: {
          id: 'present-sun',
          type: 'static',
          art: '/story/present/PRESENT_02.jpeg',
          alt: 'Darian looking up at the sky, one hand shielding his eyes from bright sunlight.',
          frame: 'hero',
        },
      },
      {
        kind: 'text',
        line: "Still leveling up. Open to what's next.",
        cta: true,
      },
      {
        kind: 'text',
        line: 'To be continued...',
      },
    ],
  },
];
