// Global identity. The site only ever refers to its owner as "Julian P."
export const site = {
  name: 'Julian P.',
  domain: 'julianp-cs.dev',
  tagline: 'Computer Vision · Robotics · Physical AI',
  description:
    'Julian P. — computer vision researcher and founder of Auriel Systems, building autonomous systems that perceive, reason, and act in the physical world.',
  links: {
    linkedin: 'https://www.linkedin.com/in/julian-p-cs/',
    github: 'https://github.com/Intoward',
    auriel: 'https://aurielsystems.com',
  },
  nav: [
    { href: '/#capabilities', label: 'Work', jp: '技術' },
    { href: '/projects', label: 'Projects', jp: '作品' },
    { href: '/auriel', label: 'Auriel', jp: '光' },
    { href: '/art', label: 'Art', jp: '写真' },
    { href: '/about', label: 'About', jp: '夢' },
  ],
} as const;
