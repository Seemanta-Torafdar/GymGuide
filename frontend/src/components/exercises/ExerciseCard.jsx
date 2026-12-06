import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Heart,
  Dumbbell,
  Video,
} from 'lucide-react';
import ReadingMorphCard from '../ui/ReadingMorphCard';
import {
  ExerciseVisualDemo,
  getExerciseCardImage,
} from './ExerciseVisualDemo';
import {
  formatDifficultyLabel,
  getEquipmentDisplayLabel,
  getChestSubRegionLabel,
} from '../../utils/formatters';
import { useGymGuide } from '../../context/GymGuideContext';

/**
 * Spring-Morphing Exercise Card powered by ReadingMorphCard:
 * - Rest face: dark full-bleed exercise image with top/bottom contrast scrims,
 *   light-ink title + target subtitle, persistent favorite Heart button, and bottom action row.
 * - Hover / Focus / Tap face: image smoothly insets into a rounded frame on the
 *   #F1F2E8 GymGuide surface while title/subtitle travel down with dual-ink clip-path,
 *   revealing equipment pills and exercise description above the exact same action buttons.
 */
export function ExerciseCard({ exercise, onQuickPreview, onPerformInStudio }) {
  const navigate = useNavigate();
  const { isExerciseSaved, toggleSavedExercise } = useGymGuide();

  if (!exercise) return null;

  const isSaved = isExerciseSaved(exercise.slug);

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
    <div className="flex items-center justify-between gap-1.5 w-full">
      <span className="px-2.5 py-1 rounded-full bg-[#D3E3CC] text-[#173F35] text-xs font-bold shrink-0">
        {formatDifficultyLabel(exercise.difficulty)}
      </span>

      <div className="flex items-center gap-1.5 shrink-0">
        {exercise.youtubeUrl && (
          <a
            href={exercise.youtubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-bold transition-colors"
          >
            <Video className="w-3 h-3" />
            <span>See Video</span>
          </a>
        )}
        {onPerformInStudio && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPerformInStudio(exercise);
            }}
            className="px-2.5 py-1 rounded-full bg-[#173F35] hover:bg-[#789575] text-white text-[11px] font-bold transition-colors"
          >
            Select
          </button>
        )}
        <Link
          to={`/exercises/${exercise.slug}`}
          onClick={(e) => e.stopPropagation()}
          aria-label={`View ${exercise.name} details`}
          className="w-7 h-7 rounded-full flex items-center justify-center bg-[#F1F2E8]/90 text-[#263B2D] group-hover:bg-[#173F35] group-hover:text-white transition-colors"
        >
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );

  return (
    <ReadingMorphCard
      title={exercise.name}
      subtitle={`${subRegionLabel} · ${equipmentList[0]}`}
      synopsis={exercise.description || ''}
      scenes={
        cardImageUrl
          ? [{ src: cardImageUrl, alt: exercise.name }]
          : []
      }
      mediaContent={
        !cardImageUrl ? (
          <ExerciseVisualDemo
            exercise={exercise}
            size="card"
            heightClass="h-full"
          />
        ) : null
      }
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
  );
}
