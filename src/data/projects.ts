import type { ImageMetadata } from 'astro';
import recon1 from '../assets/projects/devcom/reconstruction-1.png';
import belief from '../assets/projects/devcom/belief.png';
import pipeline from '../assets/projects/devcom/fig-pipeline.png';
import results from '../assets/projects/devcom/fig-results.png';
import sim from '../assets/projects/devcom/fig-simulation.png';
import ur5e from '../assets/projects/robotics/fig-ur5e-sphere.png';
import gui from '../assets/projects/robotics/fig-matlab-gui.png';
import ui from '../assets/projects/contacts/ui-contacts.png';
import erd from '../assets/projects/contacts/erd.png';
import usecase from '../assets/projects/contacts/use-case.png';
import group from '../assets/projects/techstars/group.jpg';

export type Figure = { src: ImageMetadata; alt: string; caption: string; wide?: boolean; light?: boolean };
export type Project = {
  id: string;
  no: string;
  title: string;
  kicker: string;
  when: string;
  role: string;
  partner: string;
  team: string;
  summary: string;
  cover: { kind: 'image'; src: ImageMetadata; alt: string; fit?: 'cover' | 'contain'; light?: boolean } | { kind: 'video'; src: string; poster: string; alt: string };
  sections: { h: string; body: string[] }[];
  metrics: { value: string; label: string }[];
  stack: string[];
  figures: Figure[];
  equation?: string;
};

export const projects: Project[] = [
  {
    id: 'spectrum-cartography',
    no: '01',
    title: 'Intelligent Dynamic Spectrum Cartography',
    kicker: 'Capstone · DEVCOM Army Research Laboratory',
    when: 'Jan — Aug 2026',
    role: 'Project Manager & Lead Research Engineer',
    partner: 'Sponsored by DEVCOM ARL scientists',
    team: 'Team of 3',
    summary:
      'Deep-learning radio maps from almost no data. The system reconstructs a complete radio-frequency power map from sparse receiver samples, then uses that belief to steer an unmanned ground vehicle toward an unknown emitter.',
    cover: { kind: 'image', src: recon1, alt: 'Ground-truth radio map, sparse input mask, and reconstructions from five model families', fit: 'contain', light: true },
    sections: [
      {
        h: 'Problem',
        body: [
          'In contested environments the electromagnetic spectrum is invisible terrain. Receivers only ever sample a sliver of it — often under 3% of a map — yet an autonomous vehicle needs a full picture to find a transmitter quickly.',
        ],
      },
      {
        h: 'Approach',
        body: [
          'Built a ray-traced synthetic data engine with NVIDIA Sionna RT over Blender/Mitsuba scenes spanning urban, coastal, and wooded terrain — scaled to 50,000 samples with a Parquet pipeline (≈5× smaller than CSV), cutting training time from days to hours.',
          'Benchmarked five reconstruction families: a CNN baseline, a RadioUNet-style W-Net (13.3M parameters), a Vision GNN, a ConvMAE, and a PartialConvMAE with partial convolutions, an asymmetric transformer encoder, and a cross-attention decoder.',
          'Closed the loop in simulation: the reconstructed belief map feeds heuristic and PPO reinforcement-learning path planners on a ROS 2 / ArduPilot SITL / Gazebo ground vehicle, targeting a Jetson Orin Nano with a HackRF One SDR on hardware.',
        ],
      },
      {
        h: 'Outcome',
        body: [
          'A composite deployment score (60% RMSE · 25% latency · 15% SSIM) selected the graph network for the vehicle: best composite score of 0.904 at ~6 ms inference. The simulated UGV successfully localized and tracked emitters in urban environments.',
        ],
      },
    ],
    metrics: [
      { value: '50k', label: 'ray-traced training samples' },
      { value: '0.904', label: 'GNN deployment score (best of 5)' },
      { value: '6 ms', label: 'GNN inference latency' },
      { value: '<3%', label: 'of the map observed' },
    ],
    stack: ['PyTorch', 'NVIDIA Sionna RT', 'Vision GNN', 'Masked autoencoders', 'PPO', 'ROS 2', 'ArduPilot SITL', 'Gazebo', 'Jetson Orin', 'HackRF', 'Jira / Scrum'],
    figures: [
      { src: pipeline, alt: 'System architecture from RF receiver through ROS 2, reconstruction, PPO planning and ArduPilot', caption: 'System architecture — sensing, reconstruction, planning, and simulation in one loop.', light: true },
      { src: belief, alt: 'Four panels: GNN belief map, belief error, sampled pixels, and ground truth with the rover trail', caption: 'The rover plans on its belief, never the ground truth. 6,202 pixels sampled (9.5% of the map).' },
      { src: results, alt: 'Bar chart and table ranking GNN, W-Net, CNN, PartialConvMAE and ConvMAE', caption: 'Final deployment ranking across five model families.', wide: true, light: true },
      { src: sim, alt: 'Five belief maps with the rover path converging on the emitter', caption: 'Belief evolution as the vehicle closes on the transmitter.', wide: true, light: true },
    ],
  },
  {
    id: 'spherical-path-planning',
    no: '02',
    title: 'Spherical Path Planning & Kinematic Simulation',
    kicker: 'EEL 4660 · Robotic Systems · UCF',
    when: 'Sep — Dec 2025',
    role: 'Robotics Engineer — all MATLAB code & animation',
    partner: 'University of Central Florida',
    team: 'Team of 2',
    summary:
      'A UR5e six-axis industrial arm that traces circles on the surface of a sphere while keeping its end-effector exactly tangent — with a live GUI to reshape the trajectory and see the solution in 3D.',
    cover: { kind: 'video', src: '/media/video/ur5e-path.mp4', poster: '/media/video/ur5e-path.jpg', alt: 'Simulated UR5e arm tracing a circle on a sphere' },
    equation: 'p(θ) = d·c + ρ (n cos θ + e sin θ)',
    sections: [
      {
        h: 'Problem',
        body: ['Constrained surface tracing — welding, inspection, polishing — needs position and orientation to stay coupled to curved geometry through every waypoint.'],
      },
      {
        h: 'Approach',
        body: [
          'Parameterized circles on a sphere (R = 0.25 m) from a center direction and orthonormal frame, then derived the tool pose at each θ so the end-effector stays tangent to the surface.',
          'Implemented forward kinematics from Denavit–Hartenberg parameters and solved inverse kinematics with a Levenberg–Marquardt solver; mapped the reachable workspace across latitude, longitude, and circle radius.',
          'Engineered an interactive MATLAB GUI for real-time trajectory parameterization and 3D visualization.',
        ],
      },
    ],
    metrics: [
      { value: '6-DOF', label: 'UR5e manipulator' },
      { value: 'LM', label: 'Levenberg–Marquardt IK' },
      { value: '0–45°', label: 'reachable latitude / longitude' },
    ],
    stack: ['MATLAB', 'Robotics Toolbox', 'DH kinematics', 'Inverse kinematics', 'GUI design'],
    figures: [
      { src: ur5e, alt: 'UR5e arm drawing a circle on a sphere in a MATLAB 3D plot', caption: 'UR5e drawing a circle on a sphere.', light: true },
      { src: gui, alt: 'MATLAB GUI with trajectory controls beside a 3D robot view', caption: 'Interactive trajectory GUI.' },
    ],
  },
  {
    id: 'contact-manager',
    no: '03',
    title: 'Pirate Cove — Full-Stack Contact Manager',
    kicker: 'COP 4331 · Processes for OO Software Development · UCF',
    when: 'Jan — Mar 2026',
    role: 'Project Manager & Frontend Developer',
    partner: 'University of Central Florida',
    team: 'Team of 5',
    summary:
      'A themed, accessible contact manager shipped on a LAMP stack: authenticated users create, search, edit, and delete contacts through a documented REST API.',
    cover: { kind: 'image', src: ui, alt: 'Pirate-themed contact manager interface over an illustrated ship', fit: 'cover' },
    sections: [
      {
        h: 'Approach',
        body: [
          'Coordinated a five-person team from use cases and ERD through deployment on a DigitalOcean droplet (Linux, Apache, MySQL, PHP).',
          'Architected secure PHP endpoints for login, registration, search, and CRUD, documented in SwaggerHub and tested in Postman.',
          'Built the responsive HTML/CSS/JavaScript interface to a 94% accessibility score.',
        ],
      },
    ],
    metrics: [
      { value: '94%', label: 'accessibility compliance' },
      { value: '5', label: 'engineers coordinated' },
      { value: 'LAMP', label: 'deployed on DigitalOcean' },
    ],
    stack: ['PHP', 'MySQL', 'Apache', 'Linux', 'HTML / CSS / JS', 'REST', 'SwaggerHub', 'Postman', 'GitHub'],
    figures: [
      { src: erd, alt: 'Entity relationship diagram with Users and Contacts tables', caption: 'Data model.', light: true },
      { src: usecase, alt: 'Use-case diagram: register, login, create, search, edit, delete contact', caption: 'Use cases.', light: true },
    ],
  },
  {
    id: 'convergent',
    no: '04',
    title: 'Convergent — Techstars Startup Weekend',
    kicker: 'Techstars Startup Weekend Orlando',
    when: 'Nov 2025',
    role: 'Technical team',
    partner: 'Techstars',
    team: 'Team of 6',
    summary:
      'Fifty-four hours from idea to pitch: an AI-powered platform that matches industry problems with the academic researchers best equipped to solve them.',
    cover: { kind: 'image', src: group, alt: 'Participants of Techstars Startup Weekend Orlando in a lecture hall', fit: 'cover' },
    sections: [
      {
        h: 'Problem',
        body: ['Only about 6% of U.S. university research funding comes from industry — not for lack of overlap, but because the right people rarely find each other.'],
      },
      {
        h: 'What we built',
        body: [
          'Validated the problem with 15+ customer interviews in the first 24 hours; five industry professionals said they would pay, with letters of intent in progress.',
          'Designed the matching platform and pitch: free for academia, a freemium credit model for industry, and a pilot-to-national rollout plan.',
        ],
      },
    ],
    metrics: [
      { value: '54 h', label: 'idea to pitch' },
      { value: '15+', label: 'customer interviews' },
      { value: '5', label: 'industry professionals ready to pay' },
    ],
    stack: ['Customer discovery', 'AI matching', 'Product design', 'Pitching'],
    figures: [],
  },
];
