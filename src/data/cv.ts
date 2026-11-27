// Professional record shown on the landing page's technical section.
// Rules: owner is only ever "Julian P."; IST work stays deliberately general.

export const now = [
  {
    org: 'Institute for Simulation & Training',
    parent: 'University of Central Florida',
    role: 'Computer Vision Researcher',
    when: '2026 — Present',
    blurb: 'Computer vision and AI research.',
  },
  {
    org: 'Auriel Systems',
    parent: 'Orlando, Florida',
    role: 'Founder',
    when: '2026 — Present',
    blurb: 'Autonomous ground and aerial systems that replace chemical pesticides with light.',
    href: '/auriel',
  },
  {
    org: 'M.S. Computer Science',
    parent: 'University of Central Florida',
    role: 'Graduate study',
    when: 'Beginning Spring 2027',
    blurb: 'Multimodal perception, robust learning, and sensor fusion for autonomous robots, on the path to a Ph.D.',
  },
];

export const interests = [
  'Physical AI & agentic systems',
  'Robotics',
  'Computer vision',
  'Sensor fusion',
  'Decentralized, modular autonomous swarms',
];

export const capabilities = [
  {
    no: '01',
    title: 'Perception & Computer Vision',
    copy:
      'Real-time detection, segmentation, and multi-object tracking — from depth-augmented digital twins to targets tracked at 30 mph from a moving drone.',
    tools: ['YOLOv11', 'DeepSORT', 'OpenCV', 'Segmentation', 'RGB-D'],
  },
  {
    no: '02',
    title: 'Learning from Sparse Signals',
    copy:
      'Reconstructing complete fields from very little data: masked autoencoders, partial convolutions, U-Nets and graph networks trained on ray-traced synthetic data.',
    tools: ['PyTorch', 'MAE / PartialConv', 'U-Net', 'Vision GNN', 'NVIDIA Sionna RT'],
  },
  {
    no: '03',
    title: 'Robotics & Autonomy',
    copy:
      'Kinematics, planning, and learned navigation, validated in simulation before hardware: 6-DOF manipulators, PPO path planning, SITL-in-the-loop ground vehicles.',
    tools: ['ROS 2', 'ArduPilot SITL', 'Gazebo', 'PPO', 'MATLAB Robotics'],
  },
  {
    no: '04',
    title: 'Scientific Machine Learning',
    copy:
      'Treating model evaluation as a scientific question: benchmarking learned models against ab initio and experimental data in computational radiochemistry.',
    tools: ['XGBoost', 'Random Forest', 'MLPs', 'ML potentials', 'HPC'],
  },
  {
    no: '05',
    title: 'Systems & Embedded',
    copy:
      'Getting models off the notebook and onto machines — edge inference, software-defined radio, containers, and the unglamorous debugging in between.',
    tools: ['C / C++', 'Python', 'Linux', 'Docker', 'Jetson Orin', 'SDR'],
  },
  {
    no: '06',
    title: 'Technical Leadership',
    copy:
      'Project manager and lead engineer on multidisciplinary teams; founder accountable for corporate structure, funding strategy, and technical direction.',
    tools: ['Agile / Scrum', 'Jira', 'Git', 'Technical writing'],
  },
];

export type Role = {
  when: string;
  org: string;
  role: string;
  context?: string;
  points: string[];
  tag: 'Research' | 'Industry' | 'Venture' | 'Teaching';
};

export const experience: Role[] = [
  {
    when: '2026 — Present',
    org: 'Institute for Simulation & Training, UCF',
    role: 'Computer Vision Researcher',
    tag: 'Research',
    points: ['Computer vision and AI research.'],
  },
  {
    when: '2026 — Present',
    org: 'Auriel Systems',
    role: 'Founder',
    tag: 'Venture',
    points: [
      'Building autonomous ground and aerial systems that use computer vision and photonics to eliminate crop pests without chemicals.',
      'Supported by Cenfluence, a Florida technology cluster, for SBIR strategy and mentorship.',
    ],
  },
  {
    when: 'Jan — Aug 2026',
    org: 'DEVCOM Army Research Laboratory × UCF',
    role: 'Project Manager & Lead Research Engineer',
    context: 'Capstone — Intelligent Dynamic Spectrum Cartography',
    tag: 'Research',
    points: [
      'Led a deep-learning radio-map reconstruction and emitter-localization system for an unmanned ground vehicle, alongside ARL scientists.',
      'Built a 50,000-sample synthetic dataset with NVIDIA Sionna RT and cut training time from days to hours.',
    ],
  },
  {
    when: '2024 — 2026',
    org: 'CORES Lab, Department of Chemistry, UCF',
    role: 'Undergraduate Research Assistant',
    context: 'Supported by the DOE & NNSA · Advisor: Dr. Deborah Penchoff',
    tag: 'Research',
    points: [
      'Engineered an ML benchmarking pipeline predicting chemical characteristics from FTIR and XRD spectra (XGBoost, Random Forest, Ridge, MLP).',
      'Benchmarked physics-informed networks and machine-learned interatomic potentials against ab initio and experimental databases for binding and separation chemistry.',
    ],
  },
  {
    when: '2025 — 2026',
    org: 'Consortium for Nuclear Forensics',
    role: 'Undergraduate Research Fellow',
    context: 'Cross-Cutting Focus Area 1 — HPC & AI',
    tag: 'Research',
    points: ['Supported high-performance computing and AI applications and analytics across the consortium.'],
  },
  {
    when: 'Dec 2024 — Jan 2025',
    org: 'QUICKSTART Consortium, UCF',
    role: 'AI & VR Simulation Research Intern',
    context: 'Partners: Y-12 National Security Complex, DOE, NNSA',
    tag: 'Research',
    points: [
      'Built a YOLOv11 detection-and-segmentation pipeline with augmented depth to generate interactive 3D objects for an XR glovebox-training digital twin.',
    ],
  },
  {
    when: '2024 — 2025',
    org: 'Project Kestrel',
    role: 'Computer Vision Engineer',
    context: 'Sponsored by Blue Origin, AI@UCF, IEEE & ACM',
    tag: 'Research',
    points: [
      'Real-time YOLOv11 + DeepSORT pipeline tracking targets moving up to 30 mph for an autonomous videography drone; maintained the repository for 30+ engineers.',
    ],
  },
  {
    when: '2022 — 2025',
    org: 'Intoward LLC',
    role: 'Founder',
    tag: 'Venture',
    points: [
      'Japanese-inspired streetwear label; signed a licensing deal with the Netflix series Bet, adapted from the manga Kakegurui.',
      'Ran operations, design, manufacturing, marketing, and web.',
    ],
  },
  {
    when: 'Aug — Dec 2025',
    org: 'College of Engineering & Computer Science, UCF',
    role: 'Undergraduate Learning Assistant',
    tag: 'Teaching',
    points: ['Mentored engineering students from algebra through Calculus I in the Math Launch program.'],
  },
];

export const publications = [
  {
    year: '2025',
    authors: 'Julian P., C. Peterson, D. Penchoff',
    title: 'Machine Learning Methodologies for Predicting Binding and Separation Characteristics in Complex Molecular Systems',
    venue: 'ACS SERMACS / SWRM 2025 — Advancements in Nuclear Chemistry, Orlando, FL',
    kind: 'Accepted poster',
  },
  {
    year: '2025',
    authors: 'Julian P., C. Peterson, D. Penchoff',
    title: 'Multimodal Neural Networks for Chemistry Applications',
    venue: 'Institute for Nuclear Security, University of Tennessee, Knoxville',
    kind: 'Oral presentation · Presenter',
  },
  {
    year: '2025',
    authors: 'B. Stieferman, Julian P., et al.',
    title: 'Advancing Predictive Capabilities for Optimization of Radiochemical Separations',
    venue: 'DOE Defense Nuclear Nonproliferation R&D — University Program Review, Gainesville, FL',
    kind: 'Poster',
  },
  {
    year: '2025',
    authors: 'Julian P.',
    title: 'Autonomous Drones Using Photonics to Induce Mortality in Vectors',
    venue: 'LEARN Research Program, University of Central Florida',
    kind: 'Research poster & literature review',
  },
];

export const education = [
  { when: 'Spring 2027 —', what: 'M.S. Computer Science', where: 'University of Central Florida' },
  { when: '2026', what: 'B.S. Computer Science', where: 'University of Central Florida' },
  { when: '2024', what: 'A.A. General Studies', where: 'Valencia College' },
];

export const coursework = [
  'Artificial Intelligence',
  'Robot Vision',
  'Algorithms for Machine Learning',
  'Robotic Systems',
  'Systems Software',
  'Security in Computing',
  'Object-Oriented Software Development',
  'Physics I–III',
  'Calculus I–III',
  'Linear Algebra',
  'Discrete Structures I–II',
];

export const honors = [
  { what: 'MTV Nuclear Engineering Summer School', note: 'Consortium for Monitoring, Technology & Verification · 2025' },
  { what: 'UCF T-LEARN Scholar', note: 'Research preparation program' },
  { what: 'UCF EXCEL HIP Scholar', note: 'STEM high-impact practices' },
  { what: "Dean's List", note: 'UCF Spring 2025 · Valencia ×3' },
  { what: 'DTRA IIRM Student Drone Challenge', note: 'Competitor · 2025' },
  { what: 'Hack@UCF — OCPS Cyber Challenge', note: 'Collegiate cyber defense · 2026' },
];

export const toolchain = {
  Languages: ['Python', 'C', 'C++', 'Java', 'MATLAB', 'SQL', 'HTML / CSS / JS'],
  'ML & Vision': ['PyTorch', 'TensorFlow / Keras', 'scikit-learn', 'XGBoost', 'OpenCV', 'YOLO', 'NumPy / Pandas'],
  'Robotics & Sim': ['ROS 2', 'ArduPilot', 'SITL', 'Gazebo', 'NVIDIA Sionna RT', 'Robotics Toolbox'],
  'Systems': ['Linux', 'Docker', 'Git', 'Jetson', 'HackRF / SDR', 'HPC'],
};
