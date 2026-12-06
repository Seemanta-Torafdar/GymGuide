import React from 'react';
import { Dumbbell } from 'lucide-react';
import { WordmarkRevealFooter } from '../components/ui/WordmarkRevealFooter';
import { useGymGuide } from '../context/GymGuideContext';

/**
 * GymGuide Wordmark Reveal Footer
 * Uses WordmarkRevealFooter with real GymGuide routes, muscle group shortcuts,
 * pulsing live platform indicator, and rising GYMGUIDE wordmark with glossy reflection.
 */
export function Footer() {
  const { selectMuscle } = useGymGuide();

  const columns = [
    {
      title: 'Platform',
      links: [
        { label: 'Home', href: '/' },
        {
          label: 'Exercises',
          href: '/exercises',
          onClick: () => selectMuscle('chest', 'FRONT', 'Chest'),
        },
        { label: 'Muscle Explorer', href: '/explorer' },
        { label: 'Beginner Workouts', href: '/workout-plans' },
        { label: 'Compare Exercises', href: '/compare' },
      ],
    },
    {
      title: 'Muscle Groups',
      links: [
        {
          label: 'Chest',
          href: '/exercises?category=Chest&muscle=chest',
          onClick: () => selectMuscle('chest', 'FRONT', 'Chest'),
        },
        {
          label: 'Back & Lats',
          href: '/exercises?category=Back&muscle=latissimus-dorsi',
          onClick: () => selectMuscle('latissimus-dorsi', 'BACK', 'Back'),
        },
        {
          label: 'Shoulders',
          href: '/exercises?category=Shoulders&muscle=front-deltoids',
          onClick: () => selectMuscle('front-deltoids', 'FRONT', 'Shoulders'),
        },
        {
          label: 'Legs & Glutes',
          href: '/exercises?category=Legs&muscle=quadriceps',
          onClick: () => selectMuscle('quadriceps', 'FRONT', 'Legs'),
        },
        {
          label: 'Arms & Abs',
          href: '/exercises?category=Biceps&muscle=biceps',
          onClick: () => selectMuscle('biceps', 'FRONT', 'Biceps'),
        },
      ],
    },
    {
      title: 'Training Tools',
      links: [
        { label: '3D Interactive Anatomy', href: '/explorer' },
        { label: 'Workout Routines', href: '/workout-plans' },
        { label: 'Exercise Comparison', href: '/compare' },
        { label: 'Saved Favorites', href: '/exercises?saved=true' },
      ],
    },
  ];

  const highlights = [
    { value: '10', label: 'Muscle Groups' },
    { value: '4-Angle', label: '3D Muscle Map' },
    { value: '65+', label: 'Visual Form Guides' },
  ];

  return (
    <WordmarkRevealFooter
      wordmark="GYMGUIDE"
      brand={{
        name: 'GymGuide',
        mark: <Dumbbell className="w-4 h-4 stroke-[2.4]" />,
        blurb:
          'Train Smarter. Understand Every Muscle. Explore interactive 3D anatomy, step-by-step form guides, and beginner workout routines.',
      }}
      columns={columns}
      status={{
        label: 'Interactive 3D Muscle Map & Form Library Ready',
        tone: 'ok',
      }}
      highlights={highlights}
      showCopyright={false}
      reflection={true}
      reveal="inView"
    />
  );
}
