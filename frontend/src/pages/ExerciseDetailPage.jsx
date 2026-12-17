import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Dumbbell,
  Target,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Repeat,
  Layers,
  GitCompare,
  Compass,
  Plus,
  Check,
  Bookmark,
  ChevronRight,
  Video,
  ExternalLink,
  History,
} from 'lucide-react';
import {
  ExerciseVisualDemo,
  getExerciseCardImage,
} from '../components/exercises/ExerciseVisualDemo';
import { FourStepVisualFormSequence } from '../components/exercises/FourStepVisualFormSequence';
import { ExerciseWorkoutSimulator } from '../components/exercises/ExerciseWorkoutSimulator';
import { MiniMuscleDiagram } from '../components/anatomy/MiniMuscleDiagram';
import { ExerciseCard } from '../components/exercises/ExerciseCard';
import {
  YouTubePlayerModal,
  extractYouTubeVideoId,
} from '../components/exercises/YouTubePlayerModal';
import {
  SecureInstructionImage,
  STEP_ROLE_LABELS,
} from '../components/common/SecureMediaComponents';
import { gymGuideApi } from '../services/api.service';
import { useGymGuide } from '../context/GymGuideContext';
import {
  formatDifficultyLabel,
  getDifficultyBadgeClasses,
  formatExerciseType,
  getEquipmentDisplayLabel,
  getChestSubRegionLabel,
} from '../utils/formatters';
import {
  isDirectVideoUrl,
  isDirectImageUrl,
} from '../utils/movementKinematics';

export default function ExerciseDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    selectMuscle,
    isExerciseInWorkout,
    toggleWorkoutExercise,
    isExerciseSaved,
    toggleSavedExercise,
    recentlyViewedExercises,
    refreshRecentlyViewed,
  } = useGymGuide();

  const [exercise, setExercise] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [useStepOneFallback, setUseStepOneFallback] = useState(false);
  const [stepOneFailed, setStepOneFailed] = useState(false);
  const [detailVideoFailed, setDetailVideoFailed] = useState(false);
  const [isYouTubeOpen, setIsYouTubeOpen] = useState(false);

  useEffect(() => {
    setUseStepOneFallback(false);
    setStepOneFailed(false);
    setDetailVideoFailed(false);
    setIsYouTubeOpen(false);
  }, [id]);

  useEffect(() => {
    let mounted = true;
    async function loadExercise() {
      setLoading(true);
      setError(null);
      try {
        const data = await gymGuideApi.getExerciseById(id);
        if (mounted) {
          setExercise(data);
          refreshRecentlyViewed();
        }
      } catch (err) {
        if (mounted) setError(err.message || 'Exercise not found.');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadExercise();
    return () => {
      mounted = false;
    };
  }, [id, refreshRecentlyViewed]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-6 animate-pulse">
        <div className="h-8 w-64 bg-[#F1F2E8] border border-[#D2D9C5] rounded-xl" />
        <div className="h-80 w-full bg-[#F1F2E8] border border-[#D2D9C5] rounded-2xl" />
      </div>
    );
  }

  if (error || !exercise) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="bg-[#F1F2E8] border border-[#D2D9C5] rounded-2xl p-8">
          <h2 className="text-2xl font-bold text-[#263B2D] mb-2">
            Exercise Not Found
          </h2>
          <p className="text-sm text-[#657565] mb-6">{error}</p>
          <Link
            to="/exercises"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#173F35] hover:bg-[#789575] text-white text-xs font-bold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Results</span>
          </Link>
        </div>
      </div>
    );
  }

  const inWorkout = isExerciseInWorkout(exercise.slug);
  const isSaved = isExerciseSaved(exercise.slug);
  const equipmentLabel = getEquipmentDisplayLabel(
    exercise.equipment?.[0]?.slug || exercise.equipment?.[0]?.name || 'bodyweight'
  );
  const subRegionLabel =
    exercise.targetMusclePart ||
    (exercise.category === 'Chest' ? getChestSubRegionLabel(exercise) : null);
  const firstSimilarSlug =
    exercise.similarExercises?.[0]?.slug ||
    (exercise.slug === 'barbell-bench-press'
      ? 'dumbbell-bench-press'
      : 'barbell-bench-press');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-7">
      {/* Top Navigation & Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[#657565]">
          <Link
            to="/exercises"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F1F2E8] hover:bg-[#789575] text-[#263B2D] hover:text-white border border-[#D2D9C5] font-bold transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Results</span>
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span>{exercise.category}</span>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-[#173F35] font-bold">{exercise.name}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => toggleSavedExercise(exercise.slug)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all ${isSaved
                ? 'bg-[#789575] text-white border-[#789575]'
                : 'bg-[#F1F2E8] text-[#263B2D] border-[#D2D9C5] hover:bg-[#789575] hover:text-white'
              }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
            <span>{isSaved ? 'Saved' : 'Save Exercise'}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleWorkoutExercise(exercise)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${inWorkout
                ? 'bg-[#789575] text-white'
                : 'bg-[#173F35] hover:bg-[#789575] text-white'
              }`}
          >
            {inWorkout ? (
              <>
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Added to Workout</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Add to Workout</span>
              </>
            )}
          </button>

          <Link
            to={`/compare?first=${exercise.slug}&second=${firstSimilarSlug}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F1F2E8] hover:bg-[#789575] text-xs font-bold text-[#263B2D] hover:text-white border border-[#D2D9C5] transition-colors"
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>Compare</span>
          </Link>
        </div>
      </div>

      {/* 1. EXERCISE NAME & OVERVIEW + 2. EXISTING EXERCISE DEMONSTRATION VIDEO */}
      <section className="bg-[#F1F2E8] border border-[#D2D9C5] rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="px-3 py-1 rounded-full bg-[#173F35] text-white text-xs font-bold">
              {equipmentLabel}
            </span>
            {subRegionLabel && (
              <span className="px-3 py-1 rounded-full bg-[#E5E8CE] text-[#263B2D] border border-[#D2D9C5] text-xs font-bold">
                {subRegionLabel}
              </span>
            )}
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold border ${getDifficultyBadgeClasses(
                exercise.difficulty
              )}`}
            >
              {formatDifficultyLabel(exercise.difficulty)}
            </span>
            <span className="px-3 py-1 rounded-full bg-[#E5E8CE] text-[#657565] border border-[#D2D9C5] text-xs font-mono">
              {formatExerciseType(exercise.exerciseType)} • {exercise.forceType}
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold font-display text-[#263B2D]">
            {exercise.name}
          </h1>
          <p className="text-sm sm:text-base text-[#657565] mt-2 leading-relaxed max-w-4xl">
            {exercise.description}
          </p>
        </div>

        {/* SINGLE EXERCISE IMAGE + "SEE VIDEO" BUTTON (PLAYS YOUTUBE INLINE IN WEBSITE) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#173F35]">
              <Video className="w-4 h-4" />
              <span>Visual Exercise Guide • {exercise.name}</span>
            </span>

            {extractYouTubeVideoId(exercise.youtubeUrl) ? (
              <button
                type="button"
                onClick={() => setIsYouTubeOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
              >
                <Video className="w-4 h-4" />
                <span>See Video</span>
              </button>
            ) : (
              <a
                href={
                  exercise.youtubeUrl ||
                  `https://www.youtube.com/results?search_query=${encodeURIComponent(
                    `${exercise.name} exercise tutorial`
                  )}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors"
              >
                <Video className="w-4 h-4" />
                <span>See Video</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {(() => {
            const hasKnownGuideImage =
              Boolean(getExerciseCardImage(exercise.slug)) ||
              (Array.isArray(exercise.fourStepImagePaths) &&
                exercise.fourStepImagePaths.length > 0);
            const directVideoSrc = exercise.videoUrl || exercise.mediaUrl || '';
            const hasDirectMp4 =
              !detailVideoFailed && isDirectVideoUrl(directVideoSrc);
            const hasDirectImage =
              !detailVideoFailed && isDirectImageUrl(directVideoSrc);
            const showFallbackMedia = !hasKnownGuideImage || stepOneFailed;

            if (hasDirectImage) {
              return (
                <div className="rounded-2xl overflow-hidden border-2 border-[#789575]/60 bg-white">
                  <img
                    key={directVideoSrc}
                    src={directVideoSrc}
                    alt={`${exercise.name} Visual Guide`}
                    onError={() => setDetailVideoFailed(true)}
                    className="w-full h-auto max-h-[640px] object-contain mx-auto block select-none"
                  />
                </div>
              );
            }

            if (!showFallbackMedia) {
              return (
                <div className="rounded-2xl overflow-hidden border-2 border-[#789575]/60 bg-[#121820]">
                  <img
                    key={exercise.slug}
                    src={
                      useStepOneFallback
                        ? `/images/exercises/${exercise.slug}/step-01-starting.webp?v=74`
                        : `/images/exercises/${exercise.slug}/four-step-grid.webp?v=74`
                    }
                    alt={`${exercise.name} Visual Guide`}
                    onError={() => {
                      if (!useStepOneFallback) {
                        setUseStepOneFallback(true);
                      } else {
                        setStepOneFailed(true);
                      }
                    }}
                    className="w-full h-auto max-h-[640px] object-contain mx-auto block select-none"
                  />
                </div>
              );
            }

            if (hasDirectMp4) {
              return (
                <div className="rounded-2xl overflow-hidden border-2 border-[#789575]/60 bg-[#0D1318]">
                  <video
                    key={directVideoSrc}
                    src={directVideoSrc}
                    controls
                    autoPlay
                    loop
                    muted
                    playsInline
                    preload="auto"
                    onError={() => setDetailVideoFailed(true)}
                    className="w-full h-auto max-h-[640px] object-contain mx-auto block"
                  />
                </div>
              );
            }

            return (
              <ExerciseVisualDemo
                exercise={exercise}
                size="hero"
                heightClass="h-80 sm:h-[420px]"
              />
            );
          })()}
        </div>
      </section>

      {/* 4. TARGET & SECONDARY MUSCLE INFORMATION + 5. EQUIPMENT INFORMATION */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-[#F1F2E8] border border-[#D2D9C5] rounded-2xl p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#173F35]">
                Anatomical Target
              </span>
              <h2 className="text-xl font-extrabold font-display text-[#263B2D]">
                Target &amp; Secondary Muscles
              </h2>
            </div>
            <Target className="w-5 h-5 text-[#173F35]" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
            <div className="sm:col-span-5">
              <MiniMuscleDiagram
                primaryMuscles={exercise.primaryMuscles}
                secondaryMuscles={exercise.secondaryMuscles}
                showBothSides={true}
              />
            </div>

            <div className="sm:col-span-7 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#173F35] flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#18C978]" />
                <span>Primary Target Muscle</span>
              </h3>
              {(exercise.primaryMuscles || []).map((pm) => (
                <button
                  key={pm.slug}
                  type="button"
                  onClick={() => {
                    selectMuscle(pm.slug, pm.bodySide, exercise.category);
                    navigate('/exercises');
                  }}
                  className="w-full p-3 rounded-xl bg-white hover:bg-[#E5E8CE] border border-[#D2D9C5] text-left transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs font-bold text-[#263B2D]">
                    <span>
                      {pm.name}
                      {subRegionLabel ? ` (${subRegionLabel})` : ''}
                    </span>
                    <span className="text-[#173F35] font-mono">
                      {pm.activationPercent || 95}%
                    </span>
                  </div>
                  <p className="text-[11px] text-[#657565] mt-0.5">
                    {pm.scientificName}
                  </p>
                  <div className="mt-2 w-full h-1.5 rounded-full bg-[#E5E8CE] overflow-hidden">
                    <div
                      className="h-full bg-[#18C978]"
                      style={{ width: `${pm.activationPercent || 95}%` }}
                    />
                  </div>
                </button>
              ))}

              {exercise.secondaryMuscles?.length > 0 && (
                <div className="pt-2 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#657565] flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#76CBB3]" />
                    <span>Secondary Muscles</span>
                  </h3>
                  {exercise.secondaryMuscles.map((sm) => (
                    <div
                      key={sm.slug}
                      className="p-2.5 rounded-xl bg-white border border-[#D2D9C5]"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-[#263B2D]">
                        <span>{sm.name}</span>
                        <span className="text-[#657565] font-mono text-[11px]">
                          {sm.activationPercent || 60}%
                        </span>
                      </div>
                      <div className="mt-1.5 w-full h-1 rounded-full bg-[#E5E8CE] overflow-hidden">
                        <div
                          className="h-full bg-[#76CBB3]"
                          style={{ width: `${sm.activationPercent || 60}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 5. EQUIPMENT INFORMATION */}
        <div className="lg:col-span-5 bg-[#F1F2E8] border border-[#D2D9C5] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#173F35]">
                Gear &amp; Setup
              </span>
              <h2 className="text-xl font-extrabold font-display text-[#263B2D]">
                Equipment Information
              </h2>
            </div>
            <Dumbbell className="w-5 h-5 text-[#173F35]" />
          </div>

          <div className="space-y-2.5">
            {(exercise.equipment && exercise.equipment.length > 0
              ? exercise.equipment
              : [
                {
                  slug: 'bodyweight',
                  name: 'Bodyweight',
                  category: 'No Machine Required',
                  description: 'Uses natural bodyweight resistance and spatial balance.',
                },
              ]
            ).map((eq) => (
              <div
                key={eq.slug || eq.name}
                className="p-3.5 rounded-xl bg-white border border-[#D2D9C5] space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#263B2D]">{eq.name}</span>
                  {eq.category && (
                    <span className="px-2 py-0.5 rounded-full bg-[#E5E8CE] text-[10px] font-bold text-[#173F35]">
                      {eq.category}
                    </span>
                  )}
                </div>
                {eq.description && (
                  <p className="text-xs text-[#657565] leading-relaxed">
                    {eq.description}
                  </p>
                )}
              </div>
            ))}
          </div>

          {exercise.movementDifferences && (
            <div className="p-3.5 rounded-xl bg-white border border-[#D2D9C5] space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#173F35]">
                Biomechanical Advantage
              </span>
              <p className="text-xs text-[#657565] leading-relaxed">
                {exercise.movementDifferences}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 6. EXERCISE INSTRUCTIONS (FULL 4-STEP BREAKDOWN) */}
      <section
        id="exercise-instructions"
        className="bg-[#F1F2E8] border border-[#D2D9C5] rounded-2xl p-6 sm:p-7 space-y-5 shadow-sm"
      >
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#173F35]">
            Correct Movement Technique
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold font-display text-[#263B2D] mt-0.5">
            Starting Position &amp; Complete 4-Step Exercise Instructions
          </h2>
        </div>

        <div className="p-4 rounded-xl bg-[#E5E8CE] border border-[#D2D9C5]">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#173F35] mb-1">
            <Compass className="w-4 h-4" />
            <span>Starting Position</span>
          </div>
          <p className="text-xs sm:text-sm text-[#263B2D] leading-relaxed">
            {exercise.startingPosition}
          </p>
        </div>

        <div className="space-y-3">
          {[1, 2, 3, 4].map((stepNum) => {
            const step = (exercise.instructions || []).find(
              (s) => Number(s.stepNumber) === stepNum
            );
            if (!step) return null;
            const stepTitle =
              step?.title || STEP_ROLE_LABELS[stepNum] || `Step ${stepNum}`;

            return (
              <div
                key={stepNum}
                className="flex flex-col sm:flex-row items-start gap-4 p-4 rounded-xl bg-white border border-[#D2D9C5]"
              >
                <div className="flex items-start gap-3.5 flex-1 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-[#173F35] text-white font-mono text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    0{stepNum}
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm sm:text-base font-bold text-[#263B2D]">
                      {stepTitle}
                    </h3>
                    {step?.instruction && (
                      <p className="text-xs sm:text-sm text-[#657565] leading-relaxed">
                        {step.instruction}
                      </p>
                    )}
                    {step?.coachingCue && (
                      <p className="text-xs text-[#173F35] font-bold pt-0.5">
                        Coaching Cue: &ldquo;{step.coachingCue}&rdquo;
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. COMMON MISTAKES & 8. SAFETY TIPS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="bg-[#F1F2E8] border border-[#D2D9C5] rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-2 text-[#263B2D] font-bold text-base mb-3">
            <AlertTriangle className="w-5 h-5 text-[#789575]" />
            <h2>Common Mistakes</h2>
          </div>
          <ul className="space-y-2.5">
            {(exercise.commonMistakes || []).map((mistake, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-xs sm:text-sm text-[#657565] leading-relaxed"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#789575] shrink-0 mt-2" />
                <span>{mistake}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-[#F1F2E8] border border-[#D2D9C5] rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-2 text-[#173F35] font-bold text-base mb-3">
            <ShieldCheck className="w-5 h-5" />
            <h2>Safety Tips &amp; Guidance</h2>
          </div>
          <ul className="space-y-2.5">
            {(exercise.safetyTips || []).map((tip, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-xs sm:text-sm text-[#657565] leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 text-[#173F35] shrink-0 mt-0.5" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* 9. SETS AND REPETITIONS */}
      <section className="bg-[#F1F2E8] border border-[#D2D9C5] rounded-2xl p-6 shadow-sm space-y-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#173F35]">
            Training Prescription
          </span>
          <h2 className="text-xl font-extrabold font-display text-[#263B2D]">
            Recommended Sets, Repetitions &amp; Rest
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-white border border-[#D2D9C5]">
            <div className="flex items-center gap-1.5 text-xs text-[#657565] mb-1">
              <Layers className="w-3.5 h-3.5 text-[#173F35]" />
              <span>Recommended Sets</span>
            </div>
            <p className="text-base font-extrabold text-[#263B2D]">
              {exercise.recommendedSets}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-white border border-[#D2D9C5]">
            <div className="flex items-center gap-1.5 text-xs text-[#657565] mb-1">
              <Repeat className="w-3.5 h-3.5 text-[#173F35]" />
              <span>Repetitions</span>
            </div>
            <p className="text-base font-extrabold text-[#173F35]">
              {exercise.recommendedReps}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-white border border-[#D2D9C5]">
            <div className="flex items-center gap-1.5 text-xs text-[#657565] mb-1">
              <Clock className="w-3.5 h-3.5 text-[#173F35]" />
              <span>Rest Guidance</span>
            </div>
            <p className="text-base font-extrabold text-[#263B2D]">
              {exercise.restDuration}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-white border border-[#D2D9C5]">
            <div className="flex items-center gap-1.5 text-xs text-[#657565] mb-1">
              <Dumbbell className="w-3.5 h-3.5 text-[#173F35]" />
              <span>Mechanics</span>
            </div>
            <p className="text-sm font-bold text-[#263B2D]">
              {formatExerciseType(exercise.exerciseType)} ({exercise.forceType})
            </p>
          </div>
        </div>
      </section>

      {/* Similar Movements */}
      {exercise.similarExercises?.length > 0 && (
        <section className="pt-6 border-t border-[#D2D9C5]">
          <div className="flex items-center justify-between mb-5">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#173F35]">
                Related Movements
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold font-display text-[#263B2D] mt-0.5">
                Similar {exercise.category} Exercises
              </h2>
            </div>
            <Link
              to="/exercises"
              className="text-xs font-bold text-[#173F35] hover:text-[#789575]"
            >
              Back to All {exercise.category} Results →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {exercise.similarExercises.map((sim) => (
              <ExerciseCard key={sim.id} exercise={sim} />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed Exercises (Persisted in Browser localStorage) */}
      {recentlyViewedExercises?.filter((r) => r.slug !== exercise.slug).length > 0 && (
        <section className="pt-6 border-t border-[#D2D9C5]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#173F35]" />
              <h2 className="text-lg sm:text-xl font-extrabold font-display text-[#263B2D]">
                Recently Viewed Exercises
              </h2>
            </div>
            <span className="text-[11px] font-medium text-[#657565]">
              Saved in this browser (localStorage)
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {recentlyViewedExercises
              .filter((r) => r.slug !== exercise.slug)
              .slice(0, 3)
              .map((rec) => (
                <ExerciseCard key={`recent-${rec.id}`} exercise={rec} />
              ))}
          </div>
        </section>
      )}
      <YouTubePlayerModal
        isOpen={isYouTubeOpen}
        onClose={() => setIsYouTubeOpen(false)}
        exercise={exercise}
        subRegionLabel={subRegionLabel}
        equipmentLabel={equipmentLabel}
        showDetailLink={false}
      />
    </div>
  );
}
