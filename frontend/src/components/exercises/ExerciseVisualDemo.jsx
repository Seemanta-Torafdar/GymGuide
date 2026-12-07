import React, { useState } from 'react';
import { Video, Columns, ExternalLink } from 'lucide-react';
import { getEquipmentDisplayLabel, getChestSubRegionLabel } from '../../utils/formatters';
import { parseVideoSource } from '../../utils/movementKinematics';
import { AnatomicalPerformerCanvas } from './AnatomicalPerformerCanvas';
import { SecureRangeVideoPlayer } from '../common/SecureMediaComponents';
import {
  YouTubePlayerModal,
  extractYouTubeVideoId,
} from './YouTubePlayerModal';

/**
 * Exercise Visual Demo
 * - Uses the user's real ?v=7 3D character cutout model with accurate sub-muscle crimson red staining
 *   alongside interactive MP4/YouTube/GIF angles when attached.
 */
export const UPLOADED_SINGLE_IMAGE_EXERCISES = {
  'high-to-low-cable-fly': '/images/exercises/high-to-low-cable-fly/four-step-grid.webp?v=74',
  'low-to-high-cable-fly': '/images/exercises/low-to-high-cable-fly/four-step-grid.webp?v=74',
  'cable-crossover': '/images/exercises/cable-crossover/four-step-grid.webp?v=74',
  'standing-cable-chest-press':
    '/images/exercises/standing-cable-chest-press/four-step-grid.webp?v=74',
  'incline-chest-press-machine':
    '/images/exercises/incline-chest-press-machine/four-step-grid.webp?v=74',
  'machine-chest-press': '/images/exercises/machine-chest-press/four-step-grid.webp?v=74',
  'pec-deck-machine-fly': '/images/exercises/pec-deck-machine-fly/four-step-grid.webp?v=74',
  'decline-dumbbell-press': '/images/exercises/decline-dumbbell-press/four-step-grid.webp?v=74',
  'incline-dumbbell-fly': '/images/exercises/incline-dumbbell-fly/four-step-grid.webp?v=74',
  'dumbbell-bench-press': '/images/exercises/dumbbell-bench-press/four-step-grid.webp?v=74',
  'dumbbell-chest-fly': '/images/exercises/dumbbell-chest-fly/four-step-grid.webp?v=74',
  'barbell-bench-press': '/images/exercises/barbell-bench-press/four-step-grid.webp?v=74',
  'decline-barbell-bench-press':
    '/images/exercises/decline-barbell-bench-press/four-step-grid.webp?v=74',
  'incline-barbell-bench-press':
    '/images/exercises/incline-barbell-bench-press/four-step-grid.webp?v=74',
  'chest-dip': '/images/exercises/chest-dip/four-step-grid.webp?v=74',
  'incline-push-up': '/images/exercises/incline-push-up/four-step-grid.webp?v=74',
  'decline-push-up': '/images/exercises/decline-push-up/four-step-grid.webp?v=74',
  'push-up': '/images/exercises/push-up/four-step-grid.webp?v=74',
  'wide-push-up': '/images/exercises/wide-push-up/four-step-grid.webp?v=74',
  'reverse-pec-deck-rear-delt-fly':
    '/images/exercises/reverse-pec-deck-rear-delt-fly/four-step-grid.webp?v=74',
  'front-dumbbell-raise': '/images/exercises/front-dumbbell-raise/four-step-grid.webp?v=74',
  'dumbbell-lateral-raise': '/images/exercises/dumbbell-lateral-raise/four-step-grid.webp?v=74',
  'arnold-press': '/images/exercises/arnold-press/four-step-grid.webp?v=74',
  'seated-dumbbell-shoulder-press':
    '/images/exercises/seated-dumbbell-shoulder-press/four-step-grid.webp?v=74',
  'overhead-barbell-press': '/images/exercises/overhead-barbell-press/four-step-grid.webp?v=74',
  'lat-pulldown': '/images/exercises/lat-pulldown/four-step-grid.webp?v=74',
  'face-pull': '/images/exercises/face-pull/four-step-grid.webp?v=74',
  'seated-cable-row': '/images/exercises/seated-cable-row/four-step-grid.webp?v=74',
  'single-arm-dumbbell-row': '/images/exercises/single-arm-dumbbell-row/four-step-grid.webp?v=74',
  'barbell-bent-over-row': '/images/exercises/barbell-bent-over-row/four-step-grid.webp?v=74',
  'conventional-deadlift': '/images/exercises/conventional-deadlift/four-step-grid.webp?v=74',
  'pull-up': '/images/exercises/pull-up/four-step-grid.webp?v=74',
  '45-degree-leg-press': '/images/exercises/45-degree-leg-press/four-step-grid.webp?v=74',
  'seated-leg-extension': '/images/exercises/seated-leg-extension/four-step-grid.webp?v=74',
  'lying-hamstring-leg-curl':
    '/images/exercises/lying-hamstring-leg-curl/four-step-grid.webp?v=74',
  'bulgarian-split-squat': '/images/exercises/bulgarian-split-squat/four-step-grid.webp?v=74',
  'walking-dumbbell-lunge': '/images/exercises/walking-dumbbell-lunge/four-step-grid.webp?v=74',
  'romanian-deadlift': '/images/exercises/romanian-deadlift/four-step-grid.webp?v=74',
  'barbell-back-squat': '/images/exercises/barbell-back-squat/four-step-grid.webp?v=74',
  'cable-glute-kickback': '/images/exercises/cable-glute-kickback/four-step-grid.webp?v=74',
  'barbell-hip-thrust': '/images/exercises/barbell-hip-thrust/four-step-grid.webp?v=74',
  'sumo-barbell-deadlift': '/images/exercises/sumo-barbell-deadlift/four-step-grid.webp?v=74',
  'bodyweight-glute-bridge': '/images/exercises/bodyweight-glute-bridge/four-step-grid.webp?v=74',
  'standing-machine-calf-raise':
    '/images/exercises/standing-machine-calf-raise/four-step-grid.webp?v=74',
  'seated-calf-raise': '/images/exercises/seated-calf-raise/four-step-grid.webp?v=74',
  'leg-press-calf-press': '/images/exercises/leg-press-calf-press/four-step-grid.webp?v=74',
  'single-leg-dumbbell-calf-raise':
    '/images/exercises/single-leg-dumbbell-calf-raise/four-step-grid.webp?v=74',
  'cable-bicep-curl': '/images/exercises/cable-bicep-curl/four-step-grid.webp?v=74',
  'incline-dumbbell-curl': '/images/exercises/incline-dumbbell-curl/four-step-grid.webp?v=74',
  'dumbbell-hammer-curl': '/images/exercises/dumbbell-hammer-curl/four-step-grid.webp?v=74',
  'barbell-bicep-curl': '/images/exercises/barbell-bicep-curl/four-step-grid.webp?v=74',
  'ez-bar-preacher-curl': '/images/exercises/ez-bar-preacher-curl/four-step-grid.webp?v=74',
  'tricep-rope-pushdown': '/images/exercises/tricep-rope-pushdown/four-step-grid.webp?v=74',
  'overhead-dumbbell-tricep-extension':
    '/images/exercises/overhead-dumbbell-tricep-extension/four-step-grid.webp?v=74',
  'close-grip-barbell-bench-press':
    '/images/exercises/close-grip-barbell-bench-press/four-step-grid.webp?v=74',
  'ez-bar-skull-crusher': '/images/exercises/ez-bar-skull-crusher/four-step-grid.webp?v=74',
  'parallel-bar-tricep-dip': '/images/exercises/parallel-bar-tricep-dip/four-step-grid.webp?v=74',
  'reverse-barbell-wrist-curl':
    '/images/exercises/reverse-barbell-wrist-curl/four-step-grid.webp?v=74',
  'reverse-ez-bar-curl': '/images/exercises/reverse-ez-bar-curl/four-step-grid.webp?v=74',
  'seated-barbell-wrist-curl':
    '/images/exercises/seated-barbell-wrist-curl/four-step-grid.webp?v=74',
  'kneeling-cable-crunch': '/images/exercises/kneeling-cable-crunch/four-step-grid.webp?v=74',
  'weighted-russian-twist': '/images/exercises/weighted-russian-twist/four-step-grid.webp?v=74',
  'forearm-plank': '/images/exercises/forearm-plank/four-step-grid.webp?v=74',
  'bicycle-crunch': '/images/exercises/bicycle-crunch/four-step-grid.webp?v=74',
  'hanging-leg-raise': '/images/exercises/hanging-leg-raise/four-step-grid.webp?v=74',
  'ab-wheel-rollout': '/images/exercises/ab-wheel-rollout/four-step-grid.webp?v=74',
  'incline-dumbbell-bench-press':
    '/images/exercises/incline-dumbbell-bench-press/four-step-grid.webp?v=74',
};

export function getExerciseCardImage(slug) {
  return slug ? UPLOADED_SINGLE_IMAGE_EXERCISES[slug] || null : null;
}

export function ExerciseVisualDemo({
  exercise,
  size = 'card',
  heightClass = '',
  selectedEquipmentSlug = 'ALL',
  phaseProgress = 0.72,
}) {
  if (!exercise) return null;

  const isHero = size === 'hero';
  const frontVideo = parseVideoSource(exercise.videoUrl || exercise.mediaUrl);
  const sideVideo = parseVideoSource(exercise.sideVideoUrl);
  const hasAnyVideo = Boolean(frontVideo || sideVideo);

  const [displayMode, setDisplayMode] = useState(
    hasAnyVideo && isHero ? 'VIDEO' : 'ILLUSTRATION'
  );
  const [videoAngle, setVideoAngle] = useState(
    frontVideo && sideVideo && isHero ? 'DUAL' : frontVideo ? 'FRONT' : 'SIDE'
  );
  const [videoError, setVideoError] = useState(false);
  const [isYouTubeOpen, setIsYouTubeOpen] = useState(false);

  const category = (exercise.category || 'Chest').toLowerCase();
  const equipmentLabel = getEquipmentDisplayLabel(
    selectedEquipmentSlug !== 'ALL'
      ? selectedEquipmentSlug
      : exercise.equipment?.[0]?.slug || exercise.equipment?.[0]?.name || 'bodyweight'
  );
  const subRegionLabel =
    exercise.targetMusclePart ||
    (category === 'chest'
      ? getChestSubRegionLabel(exercise)
      : exercise.primaryMuscles?.[0]?.name || exercise.category);

  const renderSingleVideoStream = (parsedSource, label, mediaId = null) => {
    if (!parsedSource) return null;

    return (
      <div className="relative w-full h-full bg-[#102E27] flex items-center justify-center overflow-hidden">
        {parsedSource.type === 'video' && (
          <SecureRangeVideoPlayer
            src={parsedSource.src}
            mediaId={mediaId}
            title={`${exercise.name} ${label}`}
            controls={isHero}
            onFallbackRequested={() => setDisplayMode('ILLUSTRATION')}
            className="w-full h-full object-contain bg-[#102E27]"
          />
        )}
        {(parsedSource.type === 'gif' || parsedSource.type === 'image') && (
          <img
            src={parsedSource.src}
            alt={`${exercise.name} ${label} demonstration`}
            onError={() => setVideoError(true)}
            className={`w-full h-full ${
              parsedSource.type === 'image' ? 'object-contain bg-white' : 'object-cover'
            }`}
          />
        )}
        {parsedSource.type === 'iframe' && (
          <iframe
            src={parsedSource.src}
            title={`${exercise.name} ${label} video`}
            className="w-full h-full border-0"
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        )}
        {label && (
          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-[#F1F2E8]/95 border border-[#D2D9C5] text-[10px] font-bold text-[#263B2D] pointer-events-none">
            {label}
          </span>
        )}
      </div>
    );
  };

  const activeShowVideo = hasAnyVideo && displayMode === 'VIDEO' && !videoError;

  return (
    <div
      className={`relative w-full overflow-hidden ${isHero
        ? `${heightClass || 'h-72 sm:h-96'} rounded-2xl bg-[#F1F2E8] border border-[#D2D9C5]`
        : `${heightClass || 'h-44'} bg-[#F1F2E8] border-b border-[#D2D9C5]`
        }`}
    >
      {/* Top Left Badges / Toggle */}
      {isHero && (
        <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E5E8CE] border border-[#D2D9C5] text-[11px] font-bold text-[#263B2D]">
            <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
            <span>{subRegionLabel}</span>
          </span>

          {hasAnyVideo && !videoError && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDisplayMode((prev) => (prev === 'VIDEO' ? 'ILLUSTRATION' : 'VIDEO'));
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${displayMode === 'VIDEO'
                ? 'bg-[#173F35] text-white border-[#173F35]'
                : 'bg-[#F1F2E8] text-[#173F35] border-[#D2D9C5] hover:bg-[#789575] hover:text-white'
                }`}
            >
              <Video className="w-3 h-3" />
              <span>{displayMode === 'VIDEO' ? '3D Form' : 'Video'}</span>
            </button>
          )}

          {activeShowVideo && frontVideo && sideVideo && isHero && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setVideoAngle((prev) => (prev === 'DUAL' ? 'FRONT' : 'DUAL'));
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F1F2E8] text-[#263B2D] border border-[#D2D9C5] text-[11px] font-bold"
            >
              <Columns className="w-3 h-3 text-[#173F35]" />
              <span>{videoAngle === 'DUAL' ? 'Single Angle' : 'Dual Angle'}</span>
            </button>
          )}
        </div>
      )}

      {!isHero && (
        <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/90 border border-[#D2D9C5] text-[10px] font-bold text-[#263B2D] shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
            <span>{subRegionLabel}</span>
          </span>
          {hasAnyVideo && !videoError && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDisplayMode((prev) => (prev === 'VIDEO' ? 'ILLUSTRATION' : 'VIDEO'));
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#173F35] text-white text-[10px] font-bold"
            >
              <Video className="w-2.5 h-2.5" />
              <span>{displayMode === 'VIDEO' ? 'Model' : 'Video'}</span>
            </button>
          )}
        </div>
      )}

      {isHero && (
        <div className="absolute top-3 right-3 z-20">
          <span className="px-2.5 py-1 rounded-full bg-[#173F35] text-white text-[11px] font-bold">
            {equipmentLabel}
          </span>
        </div>
      )}

      {activeShowVideo ? (
        <div className="w-full h-full">
          {videoAngle === 'DUAL' && frontVideo && sideVideo ? (
            <div className="grid grid-cols-2 w-full h-full divide-x divide-[#D2D9C5]">
              {renderSingleVideoStream(
                frontVideo,
                'Front Angle',
                (exercise.mediaItems || []).find((m) => m.mediaType === 'VIDEO' && m.angle !== 'side')?.id || null
              )}
              {renderSingleVideoStream(
                sideVideo,
                'Side Angle',
                (exercise.mediaItems || []).find((m) => m.mediaType === 'VIDEO' && m.angle === 'side')?.id || null
              )}
            </div>
          ) : (
            renderSingleVideoStream(
              frontVideo || sideVideo,
              `${exercise.name} Video`,
              (exercise.mediaItems || []).find((m) => m.mediaType === 'VIDEO')?.id || null
            )
          )}
        </div>
      ) : UPLOADED_SINGLE_IMAGE_EXERCISES[exercise.slug] ? (
        <div className="w-full h-full flex items-center justify-center bg-[#121820] overflow-hidden">
          <img
            src={UPLOADED_SINGLE_IMAGE_EXERCISES[exercise.slug]}
            alt={exercise.name}
            loading="lazy"
            className="w-full h-full object-contain block select-none"
          />
        </div>
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-[#F1F2E8] bg-anatomy-grid px-3 pt-6 pb-2">
          <AnatomicalPerformerCanvas
            exercise={exercise}
            equipmentSlug={selectedEquipmentSlug}
            phaseProgress={phaseProgress}
            activeIntensity={0.92}
            compact={!isHero}
            dualAngle={true}
          />
        </div>
      )}

      {isHero && exercise.youtubeUrl && (
        <div className="absolute bottom-3 right-3 z-20 flex flex-wrap items-center gap-2">
          {extractYouTubeVideoId(exercise.youtubeUrl) ? (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsYouTubeOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white shadow-sm transition-colors cursor-pointer"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Watch Video</span>
            </button>
          ) : (
            <a
              href={exercise.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white shadow-sm transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Watch on YouTube</span>
            </a>
          )}
        </div>
      )}

      <YouTubePlayerModal
        isOpen={isYouTubeOpen}
        onClose={() => setIsYouTubeOpen(false)}
        exercise={exercise}
        subRegionLabel={subRegionLabel}
        equipmentLabel={equipmentLabel}
        showDetailLink={true}
      />
    </div>
  );
}
