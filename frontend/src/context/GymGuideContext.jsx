import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { gymGuideApi } from '../services/api.service';

const GymGuideContext = createContext(null);

const WORKOUT_STORAGE_KEY = 'gymguide_active_workout_v1';
const WORKOUT_HISTORY_KEY = 'gymguide_workout_history_v1';
const SAVED_EXERCISES_KEY = 'gymguide_saved_exercises_v1';
const USER_PREFERENCES_KEY = 'gymguide_user_preferences_v1';

export const DEFAULT_PRESELECTED_EQUIPMENT = [
  'dumbbell',
  'barbell',
  'cable-machine',
  'machine',
  'bodyweight',
];

function loadSavedPreferences() {
  try {
    const raw = window.localStorage.getItem(USER_PREFERENCES_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

export function GymGuideProvider({ children }) {
  const initialPrefs = loadSavedPreferences();

  const [muscles, setMuscles] = useState([]);
  const [muscleGroups, setMuscleGroups] = useState([]);
  const [equipmentList, setEquipmentList] = useState([]);
  const [selectedMuscleSlug, setSelectedMuscleSlug] = useState(
    initialPrefs?.selectedMuscleSlug || 'chest'
  );
  const [selectedSubMuscleId, setSelectedSubMuscleId] = useState(null);
  const [hasActiveSelection, setHasActiveSelection] = useState(false);
  const [bodyView, setBodyView] = useState(initialPrefs?.bodyView || 'FRONT'); // 'FRONT' | 'BACK' | 'DUAL'
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isWorkoutDrawerOpen, setIsWorkoutDrawerOpen] = useState(false);
  const [compareSlugs, setCompareSlugs] = useState(
    Array.isArray(initialPrefs?.compareSlugs) && initialPrefs.compareSlugs.length === 2
      ? initialPrefs.compareSlugs
      : ['barbell-bench-press', 'dumbbell-bench-press']
  );
  const [recentlyViewedExercises, setRecentlyViewedExercises] = useState([]);
  const [loadingInitial, setLoadingInitial] = useState(true);

  // Persistent Discovery Filter State (Stored in localStorage across reloads)
  const [discoveryFilters, setDiscoveryFilters] = useState(() => ({
    category: initialPrefs?.discoveryFilters?.category || 'Chest',
    muscleSlug: initialPrefs?.discoveryFilters?.muscleSlug || 'chest',
    subRegion: initialPrefs?.discoveryFilters?.subRegion || 'ALL',
    equipment:
      Array.isArray(initialPrefs?.discoveryFilters?.equipment) &&
      initialPrefs.discoveryFilters.equipment.length > 0
        ? initialPrefs.discoveryFilters.equipment
        : DEFAULT_PRESELECTED_EQUIPMENT,
    searchQuery: '',
    sortBy: initialPrefs?.discoveryFilters?.sortBy || 'popular',
    difficulty: initialPrefs?.discoveryFilters?.difficulty || 'ALL',
    savedOnly: Boolean(initialPrefs?.discoveryFilters?.savedOnly),
  }));

  // Persist user preferences in localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(
        USER_PREFERENCES_KEY,
        JSON.stringify({
          selectedMuscleSlug,
          bodyView,
          compareSlugs,
          discoveryFilters: {
            category: discoveryFilters.category,
            muscleSlug: discoveryFilters.muscleSlug,
            subRegion: discoveryFilters.subRegion,
            equipment: discoveryFilters.equipment,
            sortBy: discoveryFilters.sortBy,
            difficulty: discoveryFilters.difficulty,
            savedOnly: discoveryFilters.savedOnly,
          },
        })
      );
    } catch (_) {}
  }, [selectedMuscleSlug, bodyView, compareSlugs, discoveryFilters]);

  // Saved / Favorited Exercises in localStorage
  const [savedExerciseSlugs, setSavedExerciseSlugs] = useState(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_EXERCISES_KEY);
      return raw
        ? JSON.parse(raw)
        : ['barbell-bench-press', 'dumbbell-bench-press', 'incline-dumbbell-bench-press'];
    } catch (_) {
      return ['barbell-bench-press', 'dumbbell-bench-press'];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SAVED_EXERCISES_KEY,
        JSON.stringify(savedExerciseSlugs)
      );
    } catch (_) {}
  }, [savedExerciseSlugs]);

  const isExerciseSaved = useCallback(
    (slug) => savedExerciseSlugs.includes(slug),
    [savedExerciseSlugs]
  );

  const toggleSavedExercise = useCallback((slug) => {
    if (!slug) return;
    setSavedExerciseSlugs((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  }, []);

  // User's Custom Workout Session (Persisted in localStorage with sessionStorage fallback)
  const [workoutItems, setWorkoutItems] = useState(() => {
    try {
      const localSaved = window.localStorage.getItem(WORKOUT_STORAGE_KEY);
      if (localSaved) return JSON.parse(localSaved);
      const sessionSaved = window.sessionStorage.getItem(WORKOUT_STORAGE_KEY);
      return sessionSaved ? JSON.parse(sessionSaved) : [];
    } catch (_) {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(WORKOUT_STORAGE_KEY, JSON.stringify(workoutItems));
      window.sessionStorage.setItem(WORKOUT_STORAGE_KEY, JSON.stringify(workoutItems));
    } catch (_) {}
  }, [workoutItems]);

  // User's Workout History in localStorage
  const [workoutHistory, setWorkoutHistory] = useState(() => {
    try {
      const raw = window.localStorage.getItem(WORKOUT_HISTORY_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(WORKOUT_HISTORY_KEY, JSON.stringify(workoutHistory));
    } catch (_) {}
  }, [workoutHistory]);

  const refreshRecentlyViewed = useCallback(async () => {
    try {
      const recent = await gymGuideApi.getRecentlyViewedExercises();
      setRecentlyViewedExercises(recent || []);
    } catch (_) {}
  }, []);

  useEffect(() => {
    let mounted = true;
    async function loadMetadata() {
      try {
        const [musclesData, groupsData, eqData, recentData] = await Promise.all([
          gymGuideApi.getMuscles(),
          gymGuideApi.getMuscleGroups(),
          gymGuideApi.getEquipment(),
          gymGuideApi.getRecentlyViewedExercises(),
        ]);
        if (!mounted) return;
        setMuscles(musclesData || []);
        setMuscleGroups(groupsData || []);
        setEquipmentList(eqData || []);
        setRecentlyViewedExercises(recentData || []);
      } catch (err) {
        console.error('Failed to load initial GymGuide metadata:', err);
      } finally {
        if (mounted) setLoadingInitial(false);
      }
    }
    loadMetadata();
    return () => {
      mounted = false;
    };
  }, []);

  const selectMuscle = useCallback(
    (slug, preferredSide = null, categoryName = null, subMuscleId = null) => {
      if (!slug) return;
      setSelectedMuscleSlug(slug);
      setSelectedSubMuscleId(subMuscleId);
      setHasActiveSelection(true);
      if (preferredSide && preferredSide !== 'BOTH') {
        setBodyView((prev) => (prev === 'DUAL' ? 'DUAL' : preferredSide));
      }
      if (categoryName) {
        setDiscoveryFilters((prev) => ({
          ...prev,
          category: categoryName,
          muscleSlug: slug,
          subRegion: subMuscleId || 'ALL',
        }));
      }
    },
    []
  );

  const clearMuscleSelection = useCallback(() => {
    setSelectedSubMuscleId(null);
    setHasActiveSelection(false);
  }, []);

  const addToCompare = useCallback((exerciseSlug) => {
    if (!exerciseSlug) return;
    setCompareSlugs((prev) => {
      if (prev.includes(exerciseSlug)) return prev;
      return [prev[1] || 'barbell-bench-press', exerciseSlug];
    });
  }, []);

  const isExerciseInWorkout = useCallback(
    (slug) => workoutItems.some((item) => item.slug === slug),
    [workoutItems]
  );

  const toggleWorkoutExercise = useCallback((exercise) => {
    if (!exercise || !exercise.slug) return;
    setWorkoutItems((prev) => {
      const exists = prev.some((item) => item.slug === exercise.slug);
      if (exists) {
        return prev.filter((item) => item.slug !== exercise.slug);
      }
      const primaryMuscle =
        exercise.primaryMuscles?.[0]?.name || exercise.category || 'Target Muscle';
      const equipment = exercise.equipment?.[0]?.name || 'Bodyweight';
      return [
        ...prev,
        {
          slug: exercise.slug,
          name: exercise.name,
          category: exercise.category,
          primaryMuscle,
          equipment,
          sets: 3,
          reps: exercise.recommendedReps || '8–12 reps',
          rest: exercise.restDuration || '90s',
          completedSets: 0,
        },
      ];
    });
  }, []);

  const updateWorkoutItemSets = useCallback((slug, delta) => {
    setWorkoutItems((prev) =>
      prev.map((item) =>
        item.slug === slug
          ? { ...item, sets: Math.min(10, Math.max(1, (item.sets || 3) + delta)) }
          : item
      )
    );
  }, []);

  const toggleCompletedSet = useCallback((slug, setNumber) => {
    setWorkoutItems((prev) =>
      prev.map((item) => {
        if (item.slug !== slug) return item;
        const nextDone = item.completedSets === setNumber ? setNumber - 1 : setNumber;
        return { ...item, completedSets: Math.max(0, nextDone) };
      })
    );
  }, []);

  const removeWorkoutExercise = useCallback((slug) => {
    setWorkoutItems((prev) => prev.filter((item) => item.slug !== slug));
  }, []);

  const clearWorkout = useCallback(() => {
    setWorkoutItems([]);
  }, []);

  const completeAndLogWorkout = useCallback(() => {
    if (!workoutItems.length) return;
    const totalSets = workoutItems.reduce((sum, item) => sum + (item.sets || 3), 0);
    const completedSets = workoutItems.reduce(
      (sum, item) => sum + Math.min(item.completedSets || 0, item.sets || 3),
      0
    );
    const entry = {
      id: `wk-${Date.now()}`,
      completedAt: new Date().toISOString(),
      exercisesCount: workoutItems.length,
      totalSets,
      completedSets: completedSets || totalSets,
      exercises: workoutItems.map((i) => ({
        slug: i.slug,
        name: i.name,
        sets: i.sets,
        completedSets: i.completedSets || i.sets,
      })),
    };
    setWorkoutHistory((prev) => [entry, ...prev].slice(0, 25));
    setWorkoutItems((prev) =>
      prev.map((item) => ({ ...item, completedSets: 0 }))
    );
  }, [workoutItems]);

  const clearWorkoutHistory = useCallback(() => {
    setWorkoutHistory([]);
  }, []);

  const loadPlanDayIntoWorkout = useCallback((day) => {
    if (!day || !Array.isArray(day.exercises)) return;
    const mapped = day.exercises
      .filter((item) => item.exercise)
      .map((item) => ({
        slug: item.exercise.slug,
        name: item.exercise.name,
        category: item.exercise.category,
        primaryMuscle:
          item.exercise.primaryMuscles?.[0]?.name || item.exercise.category || 'Target',
        equipment: item.exercise.equipment?.[0]?.name || 'Bodyweight',
        sets: item.sets || 3,
        reps: item.reps || '10–12 reps',
        rest: item.restGuidance || '90s',
        completedSets: 0,
      }));
    setWorkoutItems(mapped);
    setIsWorkoutDrawerOpen(true);
  }, []);

  const value = {
    muscles,
    muscleGroups,
    equipmentList,
    selectedMuscleSlug,
    setSelectedMuscleSlug,
    selectedSubMuscleId,
    setSelectedSubMuscleId,
    hasActiveSelection,
    setHasActiveSelection,
    selectMuscle,
    clearMuscleSelection,
    bodyView,
    setBodyView,
    isSearchModalOpen,
    setIsSearchModalOpen,
    isWorkoutDrawerOpen,
    setIsWorkoutDrawerOpen,
    compareSlugs,
    setCompareSlugs,
    addToCompare,
    discoveryFilters,
    setDiscoveryFilters,
    savedExerciseSlugs,
    isExerciseSaved,
    toggleSavedExercise,
    recentlyViewedExercises,
    refreshRecentlyViewed,
    workoutItems,
    workoutHistory,
    completeAndLogWorkout,
    clearWorkoutHistory,
    isExerciseInWorkout,
    toggleWorkoutExercise,
    updateWorkoutItemSets,
    toggleCompletedSet,
    removeWorkoutExercise,
    clearWorkout,
    loadPlanDayIntoWorkout,
    loadingInitial,
  };

  return <GymGuideContext.Provider value={value}>{children}</GymGuideContext.Provider>;
}

export function useGymGuide() {
  const ctx = useContext(GymGuideContext);
  if (!ctx) {
    throw new Error('useGymGuide must be used within a GymGuideProvider');
  }
  return ctx;
}
