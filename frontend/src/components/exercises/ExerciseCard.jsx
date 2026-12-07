import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Heart,
  Dumbbell,
  Play,
  Check,
  Plus,
  Repeat,
} from 'lucide-react';
import {
  ExerciseVisualDemo,
  getExerciseCardImage,
} from './ExerciseVisualDemo';
import {
  YouTubePlayerModal,
  extractYouTubeVideoId,
} from './YouTubePlayerModal';
import {
  formatDifficultyLabel,
  getEquipmentDisplayLabel,
  getChestSubRegionLabel,
} from '../../utils/formatters';
import { useGymGuide } from '../../context/GymGuideContext';
import {
  isDirectVideoUrl,
  isDirectImageUrl,
} from '../../utils/movementKinematics';

function getDifficultyVisualMeta(difficulty = 'BEGINNER') {
  const upper = String(difficulty || 'BEGINNER').toUpperCase();
  if (upper === 'ADVANCED') {
    return {
      bars: 3,
      pillClass: 'bg-[#FBE4E4] text-[#7F1D1D] border-[#F1BABA]',
      barActiveClass: 'bg-[#DC2626]',
    };
  }
  if (upper === 'INTERMEDIATE') {
    return {
      bars: 2,
      pillClass: 'bg-[#FBF0D9] text-[#6B440B] border-[#E8CF9C]',
      barActiveClass: 'bg-[#D97706]',
    };
  }
  return {
    bars: 1,
    pillClass: 'bg-[#DFF0D8] text-[#173F35] border-[#BBD8B3]',
    barActiveClass: 'bg-[#16A34A]',
  };
}

function formatPrescriptionSets(recommendedSets = '') {
  const raw = String(recommendedSets || '').trim();
  if (!raw) return '';
  return /\bsets?\b/i.test(raw) ? raw : `${raw} sets`;
}

export function ExerciseCard({
  exercise,
  onQuickPreview: _onQuickPreview,
  onPerformInStudio,
  isActiveInStudio = false,
}) {
  const navigate = useNavigate();
  const {
    isExerciseSaved,
    toggleSavedExercise,
    isExerciseInWorkout,
    toggleWorkoutExercise,
  } = useGymGuide();

  const [videoFailed, setVideoFailed] = useState(false);
  const [cardImgFailed, setCardImgFailed] = useState(false);
  const [isYouTubeOpen, setIsYouTubeOpen] = useState(false);

  useEffect(() => {
    setVideoFailed(false);
    setCardImgFailed(false);
    setIsYouTubeOpen(false);
  }, [exercise?.slug, exercise?.videoUrl, exercise?.mediaUrl]);

  if (!exercise) return null;

  const isSaved = isExerciseSaved(exercise.slug);
  const inWorkout = isExerciseInWorkout(exercise.slug);

  const equipmentList =
    exercise.equipment && exercise.equipment.length > 0
      ? Array.from(
          new Set(
            exercise.equipment.map((eq) =>
              getEquipmentDisplayLabel(eq.slug || eq.name || 'bodyweight')
            )
          )
        )
      : ['Bodyweight'];

  const category = (exercise.category || 'Chest').toLowerCase();
  const subRegionLabel =
    exercise.targetMusclePart ||
    (category === 'chest'
      ? getChestSubRegionLabel(exercise)
      : exercise.primaryMuscles?.[0]?.name || exercise.category);

  const cardImageUrl = !cardImgFailed ? getExerciseCardImage(exercise.slug) : null;
  const directVideoSrc = exercise.videoUrl || exercise.mediaUrl || '';
  const hasDirectMp4 = !videoFailed && isDirectVideoUrl(directVideoSrc);
  const hasDirectImage = !videoFailed && isDirectImageUrl(directVideoSrc);

  const youtubeHref =
    exercise.youtubeUrl ||
    `https://www.youtube.com/results?search_query=${encodeURIComponent(
      `${exercise.name} exercise tutorial`
    )}`;
  const hasEmbeddableYouTube = Boolean(extractYouTubeVideoId(youtubeHref));

  const handleOpenYouTube = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (hasEmbeddableYouTube) {
      setIsYouTubeOpen(true);
    } else {
      window.open(youtubeHref, '_blank', 'noopener,noreferrer');
    }
  };

  const diffMeta = getDifficultyVisualMeta(exercise.difficulty);
  const formattedSets = formatPrescriptionSets(exercise.recommendedSets);
  const prescriptionSummary =
    formattedSets && exercise.recommendedReps
      ? `${formattedSets} × ${exercise.recommendedReps}`
      : formattedSets || exercise.recommendedReps || '';
  const prescriptionHint = `${formatDifficultyLabel(exercise.difficulty)}${
    prescriptionSummary ? ` · ${prescriptionSummary}` : ''
  }`;

  const openExerciseDetail = () => {
    navigate(`/exercises/${exercise.slug}`);
  };

  return (
    <>
      <article
        onClick={openExerciseDetail}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            openExerciseDetail();
          }
        }}
        tabIndex={0}
        aria-label={`${exercise.name}, ${subRegionLabel} · ${equipmentList[0]}`}
        className={`h-full flex flex-col rounded-2xl overflow-hidden bg-[#F1F2E8] border cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35] ${
          isActiveInStudio
            ? 'border-[#18C978] ring-2 ring-[#18C978]/70 shadow-md'
            : 'border-[#D2D9C5] hover:border-[#789575] shadow-sm'
        }`}
      >
        {/* Clean 16:9 Media Stage (Video first, or Guide Image, no scrim or hover morphing) */}
        <div className="relative aspect-video w-full bg-[#0D1318] border-b border-[#D2D9C5] overflow-hidden shrink-0">
          {hasDirectMp4 ? (
            <video
              key={directVideoSrc}
              src={directVideoSrc}
              poster={cardImageUrl || undefined}
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
              onError={() => setVideoFailed(true)}
              className="w-full h-full object-contain block pointer-events-none select-none"
            />
          ) : hasDirectImage ? (
            <img
              src={directVideoSrc}
              alt={exercise.name}
              loading="lazy"
              decoding="async"
              draggable={false}
              onError={() => setVideoFailed(true)}
              className="w-full h-full object-contain bg-white block pointer-events-none select-none"
            />
          ) : cardImageUrl ? (
            <img
              src={cardImageUrl}
              alt={exercise.name}
              loading="lazy"
              decoding="async"
              draggable={false}
              onError={() => setCardImgFailed(true)}
              className="w-full h-full object-contain block pointer-events-none select-none"
            />
          ) : (
            <ExerciseVisualDemo
              exercise={exercise}
              size="card"
              heightClass="h-full"
            />
          )}

          {/* Top-left sub-region pill */}
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/95 border border-[#D2D9C5] text-[10px] font-bold text-[#263B2D] shadow-sm max-w-[calc(100%-3.5rem)] truncate pointer-events-none">
            <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626] shrink-0" />
            <span className="truncate">{subRegionLabel}</span>
          </span>

          {/* Top-right save button */}
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleSavedExercise(exercise.slug);
            }}
            aria-label={
              isSaved
                ? `Remove ${exercise.name} from saved exercises`
                : `Save ${exercise.name}`
            }
            title={isSaved ? 'Saved in Favorites' : 'Save exercise'}
            className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center shadow-sm cursor-pointer ${
              isSaved
                ? 'bg-[#173F35] text-white'
                : 'bg-[#F1F2E8]/95 text-[#263B2D] hover:bg-[#789575] hover:text-white'
            }`}
          >
            <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Structured Card Body (Everything cleanly legible at rest) */}
        <div className="flex-1 flex flex-col p-4 gap-3">
          <div>
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-[17px] font-extrabold font-display text-[#263B2D] leading-snug line-clamp-1">
                {exercise.name}
              </h3>
              {exercise.category && (
                <span className="shrink-0 px-2 py-0.5 rounded-md bg-[#E5E8CE] border border-[#D2D9C5] text-[10px] font-bold uppercase tracking-wide text-[#173F35]">
                  {exercise.category}
                </span>
              )}
            </div>

            {prescriptionSummary && (
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#173F35] mt-1">
                <Repeat className="w-3 h-3 text-[#789575]" />
                <span>{prescriptionSummary}</span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {equipmentList.slice(0, 3).map((eqName) => (
              <span
                key={eqName}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E5E8CE] border border-[#D2D9C5] text-[11px] font-semibold text-[#263B2D]"
              >
                <Dumbbell className="w-2.5 h-2.5 text-[#657565]" />
                <span>{eqName}</span>
              </span>
            ))}
          </div>

          {exercise.description && (
            <p className="text-xs text-[#657565] leading-relaxed line-clamp-2">
              {exercise.description}
            </p>
          )}

          {/* Static Footer Action Bar */}
          <div className="mt-auto pt-3 border-t border-[#D2D9C5]/80 flex items-center justify-between gap-2">
            <span
              title={prescriptionHint}
              className={`inline-flex items-center gap-1.5 px-2.5 h-7 rounded-full border text-[11px] font-extrabold shrink-0 ${diffMeta.pillClass}`}
            >
              <span className="inline-flex items-end gap-[2px] h-2.5" aria-hidden="true">
                {[1, 2, 3].map((lvl) => (
                  <span
                    key={lvl}
                    style={{ height: `${lvl * 3 + 2}px` }}
                    className={`w-[2.5px] rounded-full ${
                      lvl <= diffMeta.bars ? diffMeta.barActiveClass : 'bg-current/20'
                    }`}
                  />
                ))}
              </span>
              <span>{formatDifficultyLabel(exercise.difficulty)}</span>
            </span>

            <div className="inline-flex items-center gap-1 p-0.5 rounded-full bg-[#E5E8CE]/85 border border-[#D2D9C5] shrink-0">
              <button
                type="button"
                onClick={handleOpenYouTube}
                title={`Watch ${exercise.name} tutorial`}
                className="inline-flex items-center gap-1 px-2.5 h-6 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-bold cursor-pointer"
              >
                <Play className="w-2.5 h-2.5 fill-current" />
                <span>Video</span>
              </button>

              {onPerformInStudio ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPerformInStudio(exercise);
                  }}
                  title={
                    isActiveInStudio
                      ? 'Currently active in Interactive Studio'
                      : 'Load into Interactive Studio'
                  }
                  className={`inline-flex items-center gap-1 px-2.5 h-6 rounded-full text-[11px] font-bold cursor-pointer ${
                    isActiveInStudio
                      ? 'bg-[#18C978] text-[#072015]'
                      : 'bg-[#173F35] hover:bg-[#789575] text-white'
                  }`}
                >
                  {isActiveInStudio && <Check className="w-3 h-3 stroke-[2.6]" />}
                  <span>{isActiveInStudio ? 'Active' : 'Select'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleWorkoutExercise(exercise);
                  }}
                  title={inWorkout ? 'Added to your workout session' : 'Add to your workout session'}
                  className={`inline-flex items-center gap-1 px-2.5 h-6 rounded-full text-[11px] font-bold cursor-pointer ${
                    inWorkout
                      ? 'bg-[#18C978] text-[#072015]'
                      : 'bg-[#173F35] hover:bg-[#789575] text-white'
                  }`}
                >
                  {inWorkout ? (
                    <Check className="w-3 h-3 stroke-[2.6]" />
                  ) : (
                    <Plus className="w-3 h-3 stroke-[2.4]" />
                  )}
                  <span>{inWorkout ? 'Added' : 'Plan'}</span>
                </button>
              )}

              <Link
                to={`/exercises/${exercise.slug}`}
                onClick={(e) => e.stopPropagation()}
                aria-label={`View ${exercise.name} details`}
                title={`Open full ${exercise.name} guide`}
                className="w-6 h-6 rounded-full flex items-center justify-center text-[#263B2D] hover:bg-[#173F35] hover:text-white"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </article>

      <YouTubePlayerModal
        isOpen={isYouTubeOpen}
        onClose={() => setIsYouTubeOpen(false)}
        exercise={{ ...exercise, youtubeUrl: youtubeHref }}
        subRegionLabel={subRegionLabel}
        equipmentLabel={equipmentList[0]}
        showDetailLink={true}
      />
    </>
  );
}
