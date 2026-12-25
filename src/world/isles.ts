/**
 * The pieces of the home page's hill, in walking order. Everything here is
 * data: the renderer reads it and nothing in this file imports three.
 */

export type Exhibit =
  | 'studio' | 'film' | 'house' | 'windows' | 'graph' | 'treemap' | 'steps'

export type Isle = {
  id: string
  name: string
  /** centre on the ground plane, and how high it floats */
  x: number
  z: number
  y: number
  r: number
  /** the sky you walk into: top, middle, low */
  sky: [string, string, string]
  text?: string
  image?: { src: string; ratio: number }
  second?: { src: string; ratio: number }
  exhibit?: Exhibit
  link?: { href: string; label: string }
  /** the recorded conversation that plays here, and where in it to start */
  part?: string
  from?: number
}

const img = (n: string, w: number, h: number) => ({ src: `/aibro/img/${n}.jpg`, ratio: w / h })

export const ISLES: Isle[] = [
  {
    id: 'hill', name: 'The hill', x: 0, z: 0, y: 0, r: 10,
    sky: ['#061328', '#0d3a5e', '#2b8094'], part: 'bridge', from: 7.44,
  },
  {
    id: 'streammess', name: 'StreamMess', x: -10, z: -26, y: 0.8, r: 10,
    sky: ['#04101f', '#0b3547', '#1f7f78'], part: 'streammess', exhibit: 'studio',
    image: img('streammess', 1400, 858),
    text: 'A live streaming and recording studio for Windows. Wide and vertical video from one scene, written in native C++.',
    link: { href: 'https://streammess.sykomess.com', label: 'Open StreamMess' },
  },
  {
    id: 'revidgen', name: 'RevidGen', x: 8, z: -51, y: -0.4, r: 10,
    sky: ['#0b1640', '#24407f', '#5f8fd0'], part: 'revidgen', exhibit: 'film',
    image: img('revidgen', 1053, 678),
    text: 'Give it an idea, a script or a recording, in any language. You approve the script, it hands back an edited video. Still being made.',
  },
  {
    id: 'projectarch', name: 'ProjectArch', x: -9, z: -76, y: 1, r: 10.5,
    sky: ['#0a1f4a', '#134a86', '#3c86bd'], part: 'projectarch', exhibit: 'house',
    image: img('arch-3d-new', 1440, 900), second: img('arch-plan-new', 1150, 760),
    text: 'Draw your land on a map, answer a few questions, and pick a floor plan. Then walk around it in 3D.',
  },
  {
    id: 'atelier', name: 'Atelier', x: 9, z: -102, y: 0.2, r: 10,
    sky: ['#131a44', '#334b8c', '#7f9cd2'], part: 'atelier', exhibit: 'windows',
    image: img('atelier-dark', 1400, 796),
    text: 'A native desktop home for Claude Code, built in C++ and Dear ImGui because a terminal was not enough.',
    link: { href: 'https://atelier.sykomess.com', label: 'Open Atelier' },
  },
  {
    id: 'repolens', name: 'RepoLens', x: -8, z: -127, y: 1.5, r: 10,
    sky: ['#030716', '#0a1a3a', '#16395e'], part: 'repolens', exhibit: 'graph',
    image: img('repolens', 1400, 876),
    text: 'Paste a GitHub repo and explore it as a map. Ask it questions in plain language.',
    link: { href: 'https://repo-lens-one.vercel.app', label: 'Open RepoLens' },
  },
  {
    id: 'disk', name: 'Disk Analyzer', x: 10, z: -152, y: 0.5, r: 10,
    sky: ['#06202c', '#0f4a58', '#3f9a96'], part: 'disk', exhibit: 'treemap',
    image: img('disk', 1420, 851),
    text: 'See what is filling your disk, clear out old caches, and manage your packages. One small native Windows app in C++.',
  },
  {
    id: 'asite', name: 'Asite', x: -8, z: -178, y: 1.6, r: 11,
    sky: ['#08182f', '#1d5270', '#64a6b4'], part: 'asite', exhibit: 'steps',
    text: 'The day job, since February 2023. Rust services for auth, payments, Kafka and search, and the Angular 19 migration. Intern to software engineer, one step at a time.',
  },
  {
    id: 'morning', name: 'Morning', x: 2, z: -206, y: 2.6, r: 11,
    sky: ['#0a2747', '#2a759a', '#8fcbd3'], part: 'end',
    text: 'That is the whole hill. If you have an idea that keeps you up till three, tell me about it.',
    link: { href: 'mailto:suraj04patel@gmail.com', label: 'Email Suraj' },
  },
]

/** The four steps on the Asite piece, lowest first. */
export const ROLES = [
  ['UI Intern', '2023'],
  ['Trainee Software Engineer', '2023'],
  ['Associate Software Engineer', '2024'],
  ['Software Engineer', '2025'],
] as const
