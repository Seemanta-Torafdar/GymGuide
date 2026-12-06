import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Dumbbell,
  Filter,
  Play,
  Heart,
  ExternalLink,
} from 'lucide-react';
import { InteractiveMuscleMap } from './InteractiveMuscleMap';
import { ExerciseWorkoutSimulator } from '../exercises/ExerciseWorkoutSimulator';
import { AnatomicalPerformerCanvas } from '../exercises/AnatomicalPerformerCanvas';
import {
  SUB_MUSCLE_CATALOG,
  matchesSubMuscleKeywords,
} from '../../data/characterHitRegions';
import { gymGuideApi } from '../../services/api.service';
import {
  useGymGuide,
  DEFAULT_PRESELECTED_EQUIPMENT,
} from '../../context/GymGuideContext';
import {
  formatDifficultyLabel,
  getDifficultyBadgeClasses,
  getEquipmentDisplayLabel,
  getCategoryNameForMuscleSlug,
} from '../../utils/formatters';

export function MuscleExplorerSection({
  showFullExerciseGrid = true,
  modelOnly = false,
  navigateOnSelect = false,
}) {
  const navigate = useNavigate();
  const {
    muscles,
    selectedMuscleSlug,
    selectedSubMuscleId,
    hasActiveSelection,
    selectMuscle,
    clearMuscleSelection,
    bodyView,
    setBodyView,
    setDiscoveryFilters,
    isExerciseSaved,
    toggleSavedExercise,
  } = useGymGuide();

  const [muscleDetail, setMuscleDetail] = useState(null);
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [equipmentFilter, setEquipmentFilter] = useState('ALL');
  const [loadingMuscle, setLoadingMuscle] = useState(false);

  const [activeExerciseSlug, setActiveExerciseSlug] = useState(null);
  const [fullExerciseDetail, setFullExerciseDetail] = useState(null);
  const [performTrigger, setPerformTrigger] = useState(0);
  const workoutListRef = useRef(null);
  const simulatorRef = useRef(null);

  const muscleStatsMap = useMemo(() => {
    const map = {};
    for (const m of muscles) {
      map[m.slug] = m.stats || {
        primaryExerciseCount: 0,
        secondaryExerciseCount: 0,
        totalExerciseCount: 0,
      };
    }
    return map;
  }, [muscles]);

  // Load selected body part / muscle details and related exercises
  useEffect(() => {
    let active = true;
    async function fetchSelectedMuscle() {
      if (!selectedMuscleSlug) return;
      setLoadingMuscle(true);
      try {
        const data = await gymGuideApi.getMuscleExercises(selectedMuscleSlug, 'ALL');
        if (active) {
          setMuscleDetail(data);
          setEquipmentFilter('ALL');
          setRoleFilter('ALL');
        }
      } catch (err) {
        console.error('Error loading muscle details:', err);
      } finally {
        if (active) setLoadingMuscle(false);
      }
    }
    fetchSelectedMuscle();
    return () => {
      active = false;
    };
  }, [selectedMuscleSlug]);

  const activeMuscle = muscleDetail?.muscle;
  const primaryExercises = muscleDetail?.primaryExercises || [];
  const secondaryExercises = muscleDetail?.secondaryExercises || [];

  // Exercises matching selected role (All / Primary / Secondary) and prioritized by sub-muscle head
  const selectedSubMuscleMeta = selectedSubMuscleId
    ? SUB_MUSCLE_CATALOG[selectedSubMuscleId]
    : null;

  const roleMatchedExercises = useMemo(() => {
    const base =
      roleFilter === 'PRIMARY'
        ? primaryExercises
        : roleFilter === 'SECONDARY'
        ? secondaryExercises
        : [...primaryExercises, ...secondaryExercises];

    if (!selectedSubMuscleId) return base;

    const headMatches = [];
    const otherGroup = [];
    for (const ex of base) {
      if (matchesSubMuscleKeywords(ex, selectedSubMuscleId)) {
        headMatches.push({ ...ex, _exactHeadMatch: true });
      } else {
        otherGroup.push(ex);
      }
    }

    return [...headMatches, ...otherGroup];
  }, [roleFilter, primaryExercises, secondaryExercises, selectedSubMuscleId]);

  // Dynamically discover ALL equipment usable for this body part / muscle
  const availableEquipmentOptions = useMemo(() => {
    const eqMap = new Map();
    for (const ex of roleMatchedExercises) {
      for (const eq of ex.equipment || []) {
        const existing = eqMap.get(eq.slug) || {
          slug: eq.slug,
          name: getEquipmentDisplayLabel(eq.slug || eq.name),
          rawName: eq.name,
          category: eq.category,
          count: 0,
        };
        existing.count += 1;
        eqMap.set(eq.slug, existing);
      }
    }
    return Array.from(eqMap.values()).sort((a, b) => b.count - a.count);
  }, [roleMatchedExercises]);

  // Exercises filtered by selected equipment
  const displayedExercises = useMemo(() => {
    if (equipmentFilter === 'ALL') return roleMatchedExercises;
    return roleMatchedExercises.filter((ex) =>
      (ex.equipment || []).some((eq) => eq.slug === equipmentFilter)
    );
  }, [roleMatchedExercises, equipmentFilter]);

  // Keep active exercise automatically synced with muscle + equipment filter
  useEffect(() => {
    if (displayedExercises.length === 0) {
      setActiveExerciseSlug(null);
      return;
    }
    const stillVisible = displayedExercises.some((e) => e.slug === activeExerciseSlug);
    if (!stillVisible) {
      setActiveExerciseSlug(displayedExercises[0].slug);
    }
  }, [displayedExercises, activeExerciseSlug]);

  const selectedExerciseBase = useMemo(() => {
    return (
      displayedExercises.find((e) => e.slug === activeExerciseSlug) ||
      displayedExercises[0] ||
      null
    );
  }, [displayedExercises, activeExerciseSlug]);

  // Fetch full exercise details (to include custom attached videos from Admin Studio)
  useEffect(() => {
    let active = true;
    async function loadFullExercise() {
      if (!activeExerciseSlug) {
        setFullExerciseDetail(null);
        return;
      }
      try {
        const detail = await gymGuideApi.getExerciseById(activeExerciseSlug);
        if (active) setFullExerciseDetail(detail);
      } catch (_) {
        if (active) setFullExerciseDetail(null);
      }
    }
    loadFullExercise();
    return () => {
      active = false;
    };
  }, [activeExerciseSlug]);

  const activeExercise =
    fullExerciseDetail && fullExerciseDetail.slug === activeExerciseSlug
      ? {
          ...selectedExerciseBase,
          ...fullExerciseDetail,
          primaryMuscles:
            selectedExerciseBase?.primaryMuscles || fullExerciseDetail.primaryMuscles,
          secondaryMuscles:
            selectedExerciseBase?.secondaryMuscles || fullExerciseDetail.secondaryMuscles,
        }
      : selectedExerciseBase;

  const handleOpenInSimulator = (exSlug) => {
    setActiveExerciseSlug(exSlug);
    setPerformTrigger((prev) => prev + 1);
    if (simulatorRef.current) {
      simulatorRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const visibleExercises = showFullExerciseGrid
    ? displayedExercises
    : displayedExercises.slice(0, 6);

  const navigateToMuscleExercises = (slug, subId = null) => {
    const categoryName = getCategoryNameForMuscleSlug(slug);
    setDiscoveryFilters((prev) => ({
      ...prev,
      category: categoryName,
      muscleSlug: slug,
      subRegion: 'ALL',
      equipment:
        prev.equipment && prev.equipment.length > 0
          ? prev.equipment
          : DEFAULT_PRESELECTED_EQUIPMENT,
      savedOnly: false,
    }));
    const params = new URLSearchParams();
    params.set('category', categoryName);
    if (slug) params.set('muscle', slug);
    if (subId) params.set('subMuscle', subId);
    navigate(`/exercises?${params.toString()}`);
  };

  return (
    <div className="w-full space-y-6">
      {/* STEP 1: Interactive 3D Character Anatomy Map */}
      <InteractiveMuscleMap
        selectedMuscleSlug={selectedMuscleSlug}
        selectedSubMuscleId={selectedSubMuscleId}
        hasActiveSelection={hasActiveSelection}
        onClearSelection={clearMuscleSelection}
        onSelectMuscle={(slug, side, category, subId) => {
          const isSameAlreadySelected =
            hasActiveSelection &&
            selectedMuscleSlug === slug &&
            (selectedSubMuscleId || null) === (subId || null);

          const resolvedCategory = category || getCategoryNameForMuscleSlug(slug);
          selectMuscle(slug, side, resolvedCategory, subId);

          if (navigateOnSelect || isSameAlreadySelected) {
            navigateToMuscleExercises(slug, subId);
          }
        }}
        viewMode={bodyView}
        onChangeViewMode={setBodyView}
        muscleStatsMap={muscleStatsMap}
        onMuscleChosenJump={() =>
          navigateToMuscleExercises(selectedMuscleSlug, selectedSubMuscleId)
        }
        modelOnly={modelOnly}
      />
    </div>
  );
}
