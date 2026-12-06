import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Heart,
  Dumbbell,
  Play,
  Check,
  Plus,
} from 'lucide-react';
import ReadingMorphCard from '../ui/ReadingMorphCard';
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

function getDifficultyVisualMeta(difficulty = 'BEGINNER') {
  const upper = String(difficulty || 'BEGINNER').toUpperCase();
  if (upper === 'ADVANCED') {
    return {
      bars: 3,
      pillClass: 'bg-[#FBE4E4]/95 text-[#7F1D1D] border-[#F1BABA]',
      barActiveClass: 'bg-[#DC2626]',
    };
  }
  if (upper === 'INTERMEDIATE') {
    return {
      bars: 2,
      pillClass: 'bg-[#FBF0D9]/95 text-[#6B440B] border-[#E8CF9C]',
      barActiveClass: 'bg-[#D97706]',
    };
  }
  return {
    bars: 1,
    pillClass: 'bg-[#DFF0D8]/95 text-[#173F35] border-[#BBD8B3]',
    barActiveClass: 'bg-[#16A34A]',
  };
}

export function ExerciseCard({
  exercise,
  onQuickPreview,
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
  const [isYouTubeOpen, setIsYouTubeOpen] = useState(false);

  useEffect(() => {
    setVideoFailed(false);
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

  const cardImageUrl = getExerciseCardImage(exercise.slug);
  const directVideoSrc = exercise.videoUrl || exercise.mediaUrl || '';
  const hasDirectMp4 =
    !videoFailed &&
    typeof directVideoSrc === 'string' &&
    /\.(mp4|webm|mov)(\?.*)?$/i.test(directVideoSrc);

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
  const prescriptionHint = `${formatDifficultyLabel(exercise.difficulty)}${
    exercise.recommendedSets && exercise.recommendedReps
      ? ` · ${exercise.recommendedSets} sets × ${exercise.recommendedReps}`
      : ''
  }`;

  const heartButton = (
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
      className={`w-8 h-8 rounded-full flex items-center justify-center transition-all shadow-sm ${
        isSaved
          ? 'bg-[#173F35] text-white'
          : 'bg-[#F1F2E8]/90 text-[#263B2D] hover:bg-[#789575] hover:text-white'
      }`}
    >
      <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
    </button>
  );

  const topLeftBadge = (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/90 border border-[#D2D9C5] text-[10px] font-bold text-[#263B2D] shadow-sm">
      <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
      <span>{subRegionLabel}</span>
    </span>
  );

  const equipmentPills = (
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
  );

  const footerActions = (
    <div className="flex items-center justify-between gap-2 w-full">
      {/* Smart Difficulty + Intensity Meter Pill */}
      <span
        title={prescriptionHint}
        className={`inline-flex items-center gap-1.5 px-2.5 h-7 rounded-full border text-[11px] font-extrabold shrink-0 shadow-sm backdrop-blur-sm ${diffMeta.pillClass}`}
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

      {/* Unified Smart Action Dock */}
      <div className="inline-flex items-center gap-1 p-0.5 rounded-full bg-[#F1F2E8]/90 border border-[#D2D9C5]/90 shadow-sm backdrop-blur-md shrink-0">
        <button
          type="button"
          onClick={handleOpenYouTube}
          title={`Watch ${exercise.name} tutorial`}
          className="inline-flex items-center gap-1 px-2.5 h-6 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-bold transition-colors cursor-pointer"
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
            className={`inline-flex items-center gap-1 px-2.5 h-6 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
              isActiveInStudio
                ? 'bg-[#18C978] text-[#072015] shadow-sm'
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
            className={`inline-flex items-center gap-1 px-2.5 h-6 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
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
          className="w-6 h-6 rounded-full flex items-center justify-center text-[#263B2D] hover:bg-[#173F35] hover:text-white group-hover:bg-[#173F35] group-hover:text-white transition-all"
        >
          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </div>
  );

  // Show local MP4 animation FIRST on the card when available; otherwise show the infographic image
  const mediaContent = hasDirectMp4 ? (
    <div className="relative w-full h-full bg-[#0D1318] overflow-hidden flex items-center justify-center">
      {cardImageUrl && (
        <img
          src={cardImageUrl}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover blur-xl opacity-45 scale-110 pointer-events-none select-none"
        />
      )}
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
        className="relative z-[1] w-full h-full object-contain block pointer-events-none select-none"
      />
    </div>
  ) : !cardImageUrl ? (
    <ExerciseVisualDemo
      exercise={exercise}
      size="card"
      heightClass="h-full"
    />
  ) : null;

  return (
    <>
      <ReadingMorphCard
        title={exercise.name}
        subtitle={`${subRegionLabel} · ${equipmentList[0]}`}
        synopsis={exercise.description || ''}
        scenes={cardImageUrl && !hasDirectMp4 ? [{ src: cardImageUrl, alt: exercise.name }] : []}
        mediaContent={mediaContent}
        imageFit="contain"
        frameAspectRatio="16 / 9"
        topLeftBadge={topLeftBadge}
        topRightAction={heartButton}
        bodyExtra={equipmentPills}
        footerContent={footerActions}
        onCardClick={() => navigate(`/exercises/${exercise.slug}`)}
        height="auto"
        titleSizeRest={16}
        titleSizeOpen={17}
      />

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
