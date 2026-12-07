import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  Check,
  X,
  RotateCcw,
  Dumbbell,
  Bookmark,
  ChevronRight,
  Target,
  ExternalLink,
  Video,
  Maximize2,
} from 'lucide-react';
import { SelectedMuscleCard } from '../components/anatomy/SelectedMuscleCard';
import { ExerciseCard } from '../components/exercises/ExerciseCard';
import {
  ExerciseVisualDemo,
  getExerciseCardImage,
} from '../components/exercises/ExerciseVisualDemo';
import { ExerciseDetailModal } from '../components/exercises/ExerciseDetailModal';
import {
  YouTubePlayerModal,
  extractYouTubeVideoId,
} from '../components/exercises/YouTubePlayerModal';
import {
  SUB_MUSCLE_CATALOG,
  deriveActiveSubMuscleIdsForExercise,
} from '../data/characterHitRegions';
import { useDebounce } from '../hooks/useDebounce';
import { gymGuideApi } from '../services/api.service';
import {
  useGymGuide,
  DEFAULT_PRESELECTED_EQUIPMENT,
} from '../context/GymGuideContext';
import {
  DISCOVERY_EQUIPMENT_FILTERS,
  EXERCISE_CATEGORIES,
  getEquipmentDisplayLabel,
  getChestSubRegionLabel,
  getCategoryNameForMuscleSlug,
} from '../utils/formatters';
import {
  isDirectVideoUrl,
  isDirectImageUrl,
} from '../utils/movementKinematics';

function getMovementFamilyKey(ex) {
  const s = `${ex?.slug || ''} ${ex?.name || ''}`.toLowerCase();
  if (s.includes('low-to-high') || s.includes('incline dumbbell fly')) return 'incline-fly';
  if (s.includes('high-to-low') || s.includes('decline')) {
    if (s.includes('decline push-up')) return 'incline-press';
    if (s.includes('fly')) return 'lower-fly';
    return 'decline-press';
  }
  if (s.includes('incline')) {
    if (s.includes('push-up')) return 'decline-press';
    if (s.includes('curl')) return 'bicep-curl';
    return 'incline-press';
  }
  if (s.includes('crossover') || s.includes('chest fly') || s.includes('pec deck')) return 'flat-fly';
  if (s.includes('bench press') || s.includes('chest press') || s.includes('push-up')) {
    if (s.includes('close-grip')) return 'tricep-press';
    return 'flat-press';
  }
  if (s.includes('dip')) {
    return s.includes('tricep') || s.includes('bench dip') || s.includes('bench-dip')
      ? 'tricep-dip'
      : 'decline-press';
  }
  if (s.includes('pulldown') || s.includes('pull-up') || s.includes('chin-up')) return 'vertical-pull';
  if (s.includes('upright row')) return 'lateral-raise';
  if (s.includes('row')) return 'horizontal-row';
  if (s.includes('deadlift') || s.includes('rdl') || s.includes('back extension') || s.includes('hyperextension')) return 'hinge';
  if (s.includes('shoulder press') || s.includes('overhead barbell') || s.includes('arnold')) return 'overhead-press';
  if (s.includes('lateral raise')) return 'lateral-raise';
  if (s.includes('rear delt') || s.includes('reverse pec deck')) return 'rear-delt-fly';
  if (s.includes('curl') && !s.includes('leg') && !s.includes('wrist')) return 'bicep-curl';
  if (s.includes('tricep extension') || s.includes('triceps extension')) return 'tricep-extension';
  if (s.includes('calf')) return 'calf-raise';
  return s;
}

function exerciseMatchesEquipment(ex, targetEqSlug) {
  if (!ex || !targetEqSlug) return false;
  return (ex.equipment || []).some(
    (eq) =>
      eq.slug === targetEqSlug ||
      (targetEqSlug === 'cable-machine' && eq.slug.includes('cable')) ||
      (targetEqSlug === 'dumbbell' && eq.slug.includes('dumbbell')) ||
      (targetEqSlug === 'barbell' && (eq.slug.includes('barbell') || eq.slug.includes('ez-curl'))) ||
      (targetEqSlug === 'machine' && (eq.slug.includes('machine') || eq.slug.includes('smith'))) ||
      (targetEqSlug === 'bodyweight' &&
        (eq.slug === 'bodyweight' || eq.slug === 'dip-station' || eq.slug === 'pull-up-bar'))
  );
}

function findBestSiblingForEquipment(exercisesList, currentExercise, targetEqSlug) {
  if (!exercisesList?.length || !currentExercise) return null;
  const familyKey = getMovementFamilyKey(currentExercise);

  // 1. Exact same movement family + target equipment
  const familyMatch = exercisesList.find(
    (ex) => getMovementFamilyKey(ex) === familyKey && exerciseMatchesEquipment(ex, targetEqSlug)
  );
  if (familyMatch) return familyMatch;

  // 2. Same category + target equipment
  return exercisesList.find((ex) => exerciseMatchesEquipment(ex, targetEqSlug)) || null;
}

export default function ExerciseLibraryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    discoveryFilters,
    setDiscoveryFilters,
    savedExerciseSlugs,
  } = useGymGuide();

  const [quickPreviewExercise, setQuickPreviewExercise] = useState(null);
  const [allCategoryExercises, setAllCategoryExercises] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Interactive guided workflow state (hidden initially until user clicks Select on a card)
  const [isStudioOpen, setIsStudioOpen] = useState(false);
  const [studioExerciseSlug, setStudioExerciseSlug] = useState('');
  const [studioEquipmentSlug, setStudioEquipmentSlug] = useState('cable-machine');
  const [studioFullDetail, setStudioFullDetail] = useState(null);
  const [studioPerformTrigger, setStudioPerformTrigger] = useState(0);
  const [enlargedImageUrl, setEnlargedImageUrl] = useState(null);
  const [singleImageFallbackSlug, setSingleImageFallbackSlug] = useState(null);
  const [singleImageFailedSlug, setSingleImageFailedSlug] = useState(null);
  const [studioMediaMode, setStudioMediaMode] = useState('VIDEO');
  const [isStudioYouTubeOpen, setIsStudioYouTubeOpen] = useState(false);
  const simulatorSectionRef = useRef(null);

  // Default to Chest first on /exercises unless URL explicitly overrides
  useEffect(() => {
    const urlCat = searchParams.get('category');
    const urlMuscle = searchParams.get('muscle');
    const urlEq = searchParams.get('equipment');
    const urlQ = searchParams.get('q');
    const urlSaved = searchParams.get('saved');

    if (urlCat || urlMuscle || urlEq || urlQ || urlSaved) {
      const resolvedCategory = urlCat
        ? getCategoryNameForMuscleSlug(urlCat)
        : urlMuscle
          ? getCategoryNameForMuscleSlug(urlMuscle)
          : null;

      setDiscoveryFilters((prev) => ({
        ...prev,
        category: resolvedCategory || prev.category,
        muscleSlug: urlMuscle || prev.muscleSlug,
        subRegion: resolvedCategory && resolvedCategory !== prev.category ? 'ALL' : prev.subRegion,
        equipment: urlEq
          ? urlEq.split(',').filter(Boolean)
          : prev.equipment.length > 0
            ? prev.equipment
            : DEFAULT_PRESELECTED_EQUIPMENT,
        searchQuery: urlQ !== null ? urlQ : prev.searchQuery,
        savedOnly: urlSaved === 'true' ? true : prev.savedOnly,
      }));
    } else if (!discoveryFilters.category) {
      setDiscoveryFilters((prev) => ({ ...prev, category: 'Chest', muscleSlug: 'chest' }));
    }
  }, [searchParams, setDiscoveryFilters]);

  const activeCategoryName = discoveryFilters.category || 'Chest';
  const debouncedSearch = useDebounce(discoveryFilters.searchQuery, 200);

  // Load ALL exercises in active category so Step 1 (Equipment) & Step 2 (Exercise) work once Select is clicked
  useEffect(() => {
    let active = true;
    async function loadCategoryPool() {
      try {
        const res = await gymGuideApi.getExercises({
          limit: 80,
          category: activeCategoryName,
          sort: 'popular',
        });
        if (!active) return;
        const list = res.exercises || [];
        setAllCategoryExercises(list);
      } catch (_) { }
    }
    loadCategoryPool();
    return () => {
      active = false;
    };
  }, [activeCategoryName]);

  // Reset studio showcase whenever switching categories so no initial studio card appears unrequested
  useEffect(() => {
    setIsStudioOpen(false);
    setStudioExerciseSlug('');
    setStudioFullDetail(null);
  }, [activeCategoryName]);

  // Filtered library grid request
  useEffect(() => {
    let active = true;
    async function fetchDiscoveryExercises() {
      setLoading(true);
      setError(null);
      try {
        const eqParam =
          discoveryFilters.equipment.length > 0
            ? discoveryFilters.equipment.join(',')
            : 'none';

        const params = {
          limit: 80,
          category: activeCategoryName,
          equipment: eqParam,
          sort: discoveryFilters.sortBy || 'popular',
        };

        if (discoveryFilters.subRegion && discoveryFilters.subRegion !== 'ALL') {
          params.subRegion = discoveryFilters.subRegion;
        }
        if (discoveryFilters.difficulty && discoveryFilters.difficulty !== 'ALL') {
          params.difficulty = discoveryFilters.difficulty;
        }
        if (debouncedSearch.trim()) {
          params.q = debouncedSearch.trim();
        }

        const res = await gymGuideApi.getExercises(params);
        if (active) {
          setExercises(res.exercises || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load exercises.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchDiscoveryExercises();
    return () => {
      active = false;
    };
  }, [
    activeCategoryName,
    discoveryFilters.equipment,
    discoveryFilters.subRegion,
    discoveryFilters.difficulty,
    discoveryFilters.sortBy,
    debouncedSearch,
  ]);

  // Strictly filter studio exercises to those performable with chosen machine/equipment (+ active sub-region if set)
  const studioCompatibleExercises = useMemo(() => {
    const sub = (discoveryFilters.subRegion || 'ALL').toLowerCase();
    return allCategoryExercises.filter((ex) => {
      if (!exerciseMatchesEquipment(ex, studioEquipmentSlug)) return false;
      if (sub !== 'all') {
        const sr = (ex.subRegion || '').toLowerCase();
        const nameDesc = `${ex.name} ${ex.description || ''}`.toLowerCase();
        if (sr && sr.includes(sub)) return true;
        if (sub.includes('upper')) {
          return (
            nameDesc.includes('incline') ||
            nameDesc.includes('low-to-high') ||
            nameDesc.includes('clavicular') ||
            nameDesc.includes('decline push-up')
          );
        }
        if (sub.includes('lower')) {
          return (
            nameDesc.includes('decline') ||
            nameDesc.includes('dip') ||
            nameDesc.includes('high-to-low')
          );
        }
        if (sub.includes('middle')) {
          return !nameDesc.includes('incline') && !nameDesc.includes('decline');
        }
      }
      return true;
    });
  }, [allCategoryExercises, studioEquipmentSlug, discoveryFilters.subRegion]);

  // Keep studioExerciseSlug strictly valid only when studio is explicitly opened via Select
  const studioExerciseBase = useMemo(() => {
    if (!isStudioOpen || studioCompatibleExercises.length === 0) return null;
    return (
      studioCompatibleExercises.find((e) => e.slug === studioExerciseSlug) ||
      studioCompatibleExercises[0]
    );
  }, [isStudioOpen, studioCompatibleExercises, studioExerciseSlug]);

  // Fetch full details + attached custom videos for active studio exercise
  useEffect(() => {
    let active = true;
    async function loadStudioFull() {
      if (!studioExerciseBase?.slug) {
        setStudioFullDetail(null);
        return;
      }
      try {
        const detail = await gymGuideApi.getExerciseById(studioExerciseBase.slug);
        if (active) setStudioFullDetail(detail);
      } catch (_) {
        if (active) setStudioFullDetail(null);
      }
    }
    loadStudioFull();
    return () => {
      active = false;
    };
  }, [studioExerciseBase?.slug]);

  const activeStudioExercise =
    studioFullDetail && studioFullDetail.slug === studioExerciseBase?.slug
      ? {
        ...studioExerciseBase,
        ...studioFullDetail,
        primaryMuscles:
          studioExerciseBase?.primaryMuscles || studioFullDetail.primaryMuscles,
        secondaryMuscles:
          studioExerciseBase?.secondaryMuscles || studioFullDetail.secondaryMuscles,
      }
      : studioExerciseBase;

  const activeStudioVideoSrc =
    activeStudioExercise?.videoUrl || activeStudioExercise?.mediaUrl || '';
  const activeStudioHasDirectMedia =
    isDirectVideoUrl(activeStudioVideoSrc) ||
    isDirectImageUrl(activeStudioVideoSrc);

  useEffect(() => {
    setStudioMediaMode(activeStudioHasDirectMedia ? 'VIDEO' : 'IMAGE');
  }, [activeStudioExercise?.slug, activeStudioHasDirectMedia]);

  const studioHitHeads = useMemo(() => {
    if (!activeStudioExercise) return [];
    const ids = deriveActiveSubMuscleIdsForExercise(activeStudioExercise);
    return Array.from(ids)
      .map((id) => SUB_MUSCLE_CATALOG[id])
      .filter(Boolean);
  }, [activeStudioExercise]);

  const visibleExercises = useMemo(() => {
    if (!discoveryFilters.savedOnly) return exercises;
    return exercises.filter((ex) => savedExerciseSlugs.includes(ex.slug));
  }, [exercises, discoveryFilters.savedOnly, savedExerciseSlugs]);

  const handleSelectStudioExercise = (ex) => {
    if (!ex) return;
    setStudioExerciseSlug(ex.slug);
    setStudioPerformTrigger((prev) => prev + 1);
  };

  const handleSelectStudioMachine = (eqSlug) => {
    setStudioEquipmentSlug(eqSlug);
    const matchingForEq = allCategoryExercises.filter((ex) =>
      exerciseMatchesEquipment(ex, eqSlug)
    );
    const sibling = activeStudioExercise
      ? findBestSiblingForEquipment(matchingForEq, activeStudioExercise, eqSlug)
      : matchingForEq[0];
    setStudioExerciseSlug(sibling ? sibling.slug : '');
    setStudioPerformTrigger((prev) => prev + 1);
  };

  const handlePerformFromCard = (ex) => {
    if (!ex) return;
    const normalizedEq = DISCOVERY_EQUIPMENT_FILTERS.find((f) =>
      exerciseMatchesEquipment(ex, f.slug)
    );
    if (normalizedEq) {
      setStudioEquipmentSlug(normalizedEq.slug);
    } else if (ex.equipment?.[0]?.slug) {
      setStudioEquipmentSlug(ex.equipment[0].slug);
    }
    setIsStudioOpen(true);
    handleSelectStudioExercise(ex);
    requestAnimationFrame(() => {
      simulatorSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleToggleEquipment = (eqSlug) => {
    setDiscoveryFilters((prev) => {
      const exists = prev.equipment.includes(eqSlug);
      const nextEq = exists
        ? prev.equipment.filter((item) => item !== eqSlug)
        : [...prev.equipment, eqSlug];
      return { ...prev, equipment: nextEq };
    });
  };

  const handleSelectAllEquipment = () => {
    setDiscoveryFilters((prev) => ({
      ...prev,
      equipment: DEFAULT_PRESELECTED_EQUIPMENT,
    }));
  };

  const handleClearAllEquipment = () => {
    setDiscoveryFilters((prev) => ({
      ...prev,
      equipment: [],
    }));
  };

  const handleResetAllFilters = () => {
    setIsStudioOpen(false);
    setStudioExerciseSlug('');
    setDiscoveryFilters({
      category: 'Chest',
      muscleSlug: 'chest',
      subRegion: 'ALL',
      equipment: DEFAULT_PRESELECTED_EQUIPMENT,
      searchQuery: '',
      sortBy: 'popular',
      difficulty: 'ALL',
      savedOnly: false,
    });
    setSearchParams({});
  };

  const allFiveEquipmentSelected =
    discoveryFilters.equipment.length === DISCOVERY_EQUIPMENT_FILTERS.length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
      {/* Compact Breadcrumb & Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs font-medium text-[#657565] mb-1"
          >
            <Link to="/explorer" className="hover:text-[#173F35] transition-colors">
              Muscle Explorer
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-[#657565]" />
            <span className="text-[#173F35] font-bold">{activeCategoryName}</span>
          </nav>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight text-[#263B2D]">
            {activeCategoryName} Exercises &amp; Interactive Studio
          </h1>
        </div>
      </div>

      {/* Category Quick Switcher Tabs (Chest Always First!) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {EXERCISE_CATEGORIES.map((cat) => {
          const isCurrent = cat.name.toLowerCase() === activeCategoryName.toLowerCase();
          return (
            <button
              key={cat.slug}
              type="button"
              onClick={() => {
                setDiscoveryFilters((prev) => ({
                  ...prev,
                  category: cat.name,
                  muscleSlug: cat.muscleSlug,
                  subRegion: 'ALL',
                }));
                setSearchParams({ category: cat.name });
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border shrink-0 transition-all ${isCurrent
                  ? 'bg-[#173F35] text-white border-[#173F35] shadow-sm'
                  : 'bg-[#F1F2E8] text-[#263B2D] border-[#D2D9C5] hover:bg-[#789575] hover:text-white'
                }`}
            >
              {cat.name}
            </button>
          );
        })}
      </div>

      {/* Selected Muscle Banner Card (with ?v=7 Red Model Thumbnail) */}
      <SelectedMuscleCard
        selectedCategory={activeCategoryName}
        selectedSubRegion={discoveryFilters.subRegion}
        onSelectSubRegion={(sub) =>
          setDiscoveryFilters((prev) => ({ ...prev, subRegion: sub }))
        }
        onChangeCategory={(catName, mSlug) =>
          setDiscoveryFilters((prev) => ({
            ...prev,
            category: catName,
            muscleSlug: mSlug,
            subRegion: 'ALL',
          }))
        }
      />

      {/* GUIDED 3-STEP MACHINE/EQUIPMENT FIRST -> COMPATIBLE EXERCISE -> PERFORM STUDIO (Shown only after clicking Select) */}
      {isStudioOpen && allCategoryExercises.length > 0 && (
        <section
          ref={simulatorSectionRef}
          aria-label="Guided Machine, Exercise & Perform Workout Studio"
          className="bg-[#F1F2E8] border-2 border-[#789575]/45 rounded-3xl p-4 sm:p-6 space-y-5 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#D2D9C5]/80">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#173F35]">
              Interactive Exercise Studio {activeStudioExercise ? `• ${activeStudioExercise.name}` : ''}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsStudioOpen(false);
                setStudioExerciseSlug('');
              }}
              aria-label="Close studio preview"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-[#173F35] text-[#263B2D] hover:text-white border border-[#D2D9C5] text-[11px] font-bold transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Step 1: Select Machine / Equipment */}
            <div className="lg:col-span-4 bg-white border border-[#D2D9C5] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-sm">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-[#173F35] text-[#18C978] font-mono text-xs font-extrabold flex items-center justify-center">
                      01
                    </span>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#173F35]">
                      Choose Equipment
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-[#F1F2E8] border border-[#D2D9C5] text-[10px] font-bold text-[#657565]">
                    {activeCategoryName}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
                  {DISCOVERY_EQUIPMENT_FILTERS.map((eq) => {
                    const compatibleCount = allCategoryExercises.filter((ex) =>
                      exerciseMatchesEquipment(ex, eq.slug)
                    ).length;
                    const isCurrentEq = studioEquipmentSlug === eq.slug;
                    return (
                      <button
                        key={eq.slug}
                        type="button"
                        onClick={() => handleSelectStudioMachine(eq.slug)}
                        className={`group flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${isCurrentEq
                            ? 'bg-[#173F35] text-white border-[#173F35] ring-2 ring-[#18C978]/40 shadow-sm'
                            : compatibleCount > 0
                              ? 'bg-[#F1F2E8] text-[#263B2D] border-[#D2D9C5] hover:bg-[#E5E8CE] hover:border-[#789575]'
                              : 'bg-[#F1F2E8]/50 text-[#657565]/60 border-[#D2D9C5]/70'
                          }`}
                      >
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <Dumbbell
                            className={`w-3.5 h-3.5 shrink-0 ${isCurrentEq ? 'text-[#18C978]' : 'text-[#173F35]'
                              }`}
                          />
                          <span className="truncate">{eq.label}</span>
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-extrabold ${isCurrentEq
                              ? 'bg-[#18C978] text-[#091510]'
                              : 'bg-white text-[#657565] border border-[#D2D9C5]'
                            }`}
                        >
                          {compatibleCount}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#D2D9C5]/80 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#657565] font-medium">Selected Gear:</span>
                <span className="font-extrabold text-[#173F35] truncate">
                  {getEquipmentDisplayLabel(studioEquipmentSlug)}
                </span>
              </div>
            </div>

            {/* Step 2: Select Exercise for Active Equipment */}
            <div className="lg:col-span-5 bg-white border border-[#D2D9C5] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-sm">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-[#173F35] text-[#18C978] font-mono text-xs font-extrabold flex items-center justify-center">
                      02
                    </span>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#173F35]">
                      {getEquipmentDisplayLabel(studioEquipmentSlug)} Workouts
                    </span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#E5E8CE] border border-[#D2D9C5] text-[10px] font-extrabold text-[#173F35]">
                    {studioCompatibleExercises.length} Available
                  </span>
                </div>

                {studioCompatibleExercises.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
                    {studioCompatibleExercises.map((ex) => {
                      const isActive = activeStudioExercise?.slug === ex.slug;
                      const portion =
                        ex.targetMusclePart ||
                        (ex.category === 'Chest' ? getChestSubRegionLabel(ex) : ex.category);
                      return (
                        <button
                          key={ex.slug}
                          type="button"
                          onClick={() => handleSelectStudioExercise(ex)}
                          className={`group flex flex-col justify-between px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${isActive
                              ? 'bg-[#173F35] text-white border-[#173F35] ring-2 ring-[#18C978]/40 shadow-sm'
                              : 'bg-[#F1F2E8] text-[#263B2D] border-[#D2D9C5] hover:bg-[#E5E8CE] hover:border-[#789575]'
                            }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-extrabold leading-snug line-clamp-1">
                              {ex.name}
                            </span>
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${isActive ? 'bg-[#18C978]' : 'bg-[#D2D9C5]'
                                }`}
                            />
                          </div>
                          <span
                            className={`text-[10px] font-semibold truncate mt-0.5 ${isActive ? 'text-[#76CBB3]' : 'text-[#657565]'
                              }`}
                          >
                            {portion}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#F1F2E8] border border-[#D2D9C5] p-3.5 text-xs text-[#657565]">
                    No exercises in <strong>{activeCategoryName}</strong> use{' '}
                    <strong>{getEquipmentDisplayLabel(studioEquipmentSlug)}</strong>. Pick another equipment in Step 01.
                  </div>
                )}
              </div>

              {activeStudioExercise && (
                <div className="pt-2.5 border-t border-[#D2D9C5]/80 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#657565] font-medium">Active Exercise:</span>
                  <span className="font-extrabold text-[#173F35] truncate">
                    {activeStudioExercise.name}
                  </span>
                </div>
              )}
            </div>

            {/* Step 3: Target Muscle Hit Zone & Quick Video / Guide Actions */}
            <div className="lg:col-span-3 bg-white border border-[#D2D9C5] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-sm">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-[#173F35] text-[#18C978] font-mono text-xs font-extrabold flex items-center justify-center">
                      03
                    </span>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#173F35]">
                      Target Hit Zone
                    </span>
                  </div>
                  <Target className="w-4 h-4 text-[#18C978]" />
                </div>

                {activeStudioExercise ? (
                  <>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#173F35]/10 border border-[#173F35]/20 text-[11px] font-extrabold text-[#173F35]">
                      <span className="w-2 h-2 rounded-full bg-[#18C978]" />
                      <span>
                        Focus:{' '}
                        {activeStudioExercise.targetMusclePart ||
                          (activeStudioExercise.category === 'Chest'
                            ? getChestSubRegionLabel(activeStudioExercise)
                            : activeStudioExercise.category)}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {studioHitHeads.slice(0, 2).map((head, idx) => (
                        <div
                          key={head.id}
                          className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#F1F2E8] border border-[#D2D9C5] text-[11px] font-bold text-[#263B2D]"
                        >
                          <span
                            className={`w-2.5 h-2.5 rounded-sm shrink-0 ${idx === 0 ? 'bg-[#18C978]' : 'bg-[#76CBB3]'
                              }`}
                          />
                          <span className="truncate">{head.name}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-[11px] text-[#657565]">
                    Select an available equipment type to inspect target muscles.
                  </p>
                )}
              </div>

              {activeStudioExercise && (
                <div className="pt-2.5 border-t border-[#D2D9C5]/80 flex items-center gap-2">
                  {extractYouTubeVideoId(activeStudioExercise.youtubeUrl) ? (
                    <button
                      type="button"
                      onClick={() => setIsStudioYouTubeOpen(true)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold shadow-sm transition-colors cursor-pointer"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>See Video</span>
                    </button>
                  ) : (
                    <a
                      href={
                        activeStudioExercise.youtubeUrl ||
                        `https://www.youtube.com/results?search_query=${encodeURIComponent(
                          `${activeStudioExercise.name} exercise tutorial`
                        )}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold shadow-sm transition-colors"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>See Video</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}

                  <Link
                    to={`/exercises/${activeStudioExercise.slug}`}
                    className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#173F35] hover:bg-[#789575] text-white text-xs font-bold transition-colors"
                  >
                    <span>Full Guide</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* SINGLE UPLOADED EXERCISE VIDEO (FIRST) OR VISUAL GUIDE IMAGE */}
          {activeStudioExercise && (
            <div className="space-y-2">
              {(() => {
                const directVideoSrc =
                  activeStudioExercise.videoUrl || activeStudioExercise.mediaUrl || '';
                const hasDirectMp4 = isDirectVideoUrl(directVideoSrc);
                const hasDirectImage = isDirectImageUrl(directVideoSrc);
                const hasDirectMedia = hasDirectMp4 || hasDirectImage;
                const cardGuideUrl = getExerciseCardImage(activeStudioExercise.slug);
                const hasKnownGuideImage =
                  Boolean(cardGuideUrl) ||
                  (Array.isArray(activeStudioExercise.fourStepImagePaths) &&
                    activeStudioExercise.fourStepImagePaths.length > 0);
                const primarySingleUrl = `/images/exercises/${activeStudioExercise.slug}/four-step-grid.webp?v=74`;
                const fallbackSingleUrl = `/images/exercises/${activeStudioExercise.slug}/step-01-starting.webp?v=74`;
                const displayImgUrl =
                  singleImageFallbackSlug === activeStudioExercise.slug
                    ? fallbackSingleUrl
                    : primarySingleUrl;
                const imageCompletelyFailed =
                  !hasKnownGuideImage ||
                  singleImageFailedSlug === activeStudioExercise.slug;
                const showDirectImageFrame =
                  hasDirectImage &&
                  (studioMediaMode === 'VIDEO' || imageCompletelyFailed);
                const shownStudioImage = showDirectImageFrame
                  ? directVideoSrc
                  : displayImgUrl;

                return (
                  <div className="space-y-2">
                    {hasDirectMedia && !imageCompletelyFailed && (
                      <div className="flex items-center justify-end">
                        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/10 border border-white/15">
                          <button
                            type="button"
                            onClick={() => setStudioMediaMode('VIDEO')}
                            className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                              studioMediaMode === 'VIDEO'
                                ? 'bg-[#18C978] text-[#072015]'
                                : 'text-[#D2D9C5] hover:text-white'
                            }`}
                          >
                            Demo Video
                          </button>
                          <button
                            type="button"
                            onClick={() => setStudioMediaMode('IMAGE')}
                            className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                              studioMediaMode === 'IMAGE'
                                ? 'bg-[#18C978] text-[#072015]'
                                : 'text-[#D2D9C5] hover:text-white'
                            }`}
                          >
                            Visual Guide
                          </button>
                        </div>
                      </div>
                    )}

                    {hasDirectMp4 && (studioMediaMode === 'VIDEO' || imageCompletelyFailed) ? (
                      <div className="relative rounded-2xl overflow-hidden border-2 border-[#18C978]/80 bg-[#0D1318] shadow-md">
                        <video
                          key={directVideoSrc}
                          src={directVideoSrc}
                          poster={cardGuideUrl || undefined}
                          controls
                          autoPlay
                          loop
                          muted
                          playsInline
                          onError={() => {
                            if (!imageCompletelyFailed) setStudioMediaMode('IMAGE');
                          }}
                          className="w-full h-auto max-h-[640px] object-contain mx-auto block"
                        />
                      </div>
                    ) : showDirectImageFrame || !imageCompletelyFailed ? (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setEnlargedImageUrl(shownStudioImage)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setEnlargedImageUrl(shownStudioImage);
                          }
                        }}
                        className="group relative rounded-2xl overflow-hidden border-2 border-[#789575]/60 hover:border-[#18C978] bg-[#121820] cursor-pointer transition-all shadow-md"
                      >
                        <span className="absolute bottom-3 left-3 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/75 border border-white/20 text-xs font-bold text-[#E5E8CE] opacity-90 group-hover:opacity-100">
                          <Maximize2 className="w-3.5 h-3.5 text-[#18C978]" />
                          <span>Click to Enlarge</span>
                        </span>
                        <img
                          key={shownStudioImage}
                          src={shownStudioImage}
                          alt={`${activeStudioExercise.name} Visual Guide`}
                          onError={() => {
                            if (showDirectImageFrame) {
                              if (!imageCompletelyFailed) setStudioMediaMode('IMAGE');
                            } else if (singleImageFallbackSlug !== activeStudioExercise.slug) {
                              setSingleImageFallbackSlug(activeStudioExercise.slug);
                            } else {
                              setSingleImageFailedSlug(activeStudioExercise.slug);
                            }
                          }}
                          className={`w-full h-auto max-h-[640px] object-contain mx-auto block select-none ${
                            showDirectImageFrame ? 'bg-white' : ''
                          }`}
                        />
                      </div>
                    ) : (
                      <ExerciseVisualDemo
                        exercise={activeStudioExercise}
                        size="hero"
                        selectedEquipmentSlug={studioEquipmentSlug}
                        heightClass="h-80 sm:h-[420px]"
                      />
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </section>
      )}

      {/* Fullscreen Lightbox for Single Uploaded Image */}
      {enlargedImageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setEnlargedImageUrl(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-6xl w-full bg-[#121820] border border-[#789575] rounded-2xl overflow-hidden shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setEnlargedImageUrl(null)}
              className="absolute top-3 right-3 z-20 p-2 rounded-xl bg-black/70 hover:bg-black text-white cursor-pointer"
              aria-label="Close enlarged image"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={enlargedImageUrl}
              alt="Enlarged exercise visual guide"
              className="w-full h-auto max-h-[88vh] object-contain block mx-auto"
            />
          </div>
        </div>
      )}

      {/* Smart Unified Toolbar: Equipment Checkboxes + Search + Sort for Full Library Grid */}
      <section
        aria-label="Equipment and Search Controls"
        className="bg-[#F1F2E8] border border-[#D2D9C5] rounded-2xl p-4 space-y-3.5 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
            {DISCOVERY_EQUIPMENT_FILTERS.map((eq) => {
              const isSelected = discoveryFilters.equipment.includes(eq.slug);
              return (
                <button
                  key={eq.slug}
                  type="button"
                  role="checkbox"
                  aria-checked={isSelected}
                  onClick={() => handleToggleEquipment(eq.slug)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-bold shrink-0 transition-all ${isSelected
                      ? 'bg-[#173F35] text-white border-[#173F35]'
                      : 'bg-[#E5E8CE]/60 text-[#657565] border-[#D2D9C5] hover:bg-[#789575] hover:text-white'
                    }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${isSelected
                        ? 'bg-[#789575] border-[#789575] text-white'
                        : 'bg-white border-[#D2D9C5]'
                      }`}
                  >
                    {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </span>
                  <span>{eq.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs shrink-0 ml-auto">
            <button
              type="button"
              onClick={handleSelectAllEquipment}
              disabled={allFiveEquipmentSelected}
              className={`px-2 py-1 rounded font-bold ${allFiveEquipmentSelected
                  ? 'text-[#657565]/40 cursor-default'
                  : 'text-[#173F35] hover:text-[#789575]'
                }`}
            >
              Select All
            </button>
            <span className="text-[#D2D9C5]">|</span>
            <button
              type="button"
              onClick={handleClearAllEquipment}
              disabled={discoveryFilters.equipment.length === 0}
              className={`px-2 py-1 rounded font-bold ${discoveryFilters.equipment.length === 0
                  ? 'text-[#657565]/40 cursor-default'
                  : 'text-[#657565] hover:text-[#263B2D]'
                }`}
            >
              Clear All
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center pt-3 border-t border-[#D2D9C5]">
          <div className="sm:col-span-6 relative">
            <Search className="w-3.5 h-3.5 text-[#173F35] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={discoveryFilters.searchQuery}
              onChange={(e) =>
                setDiscoveryFilters((prev) => ({
                  ...prev,
                  searchQuery: e.target.value,
                }))
              }
              placeholder={`Search ${activeCategoryName.toLowerCase()} exercises...`}
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-white border border-[#D2D9C5] focus:border-[#173F35] text-xs text-[#263B2D] placeholder-[#657565]/70 focus:outline-none"
            />
            {discoveryFilters.searchQuery && (
              <button
                type="button"
                onClick={() =>
                  setDiscoveryFilters((prev) => ({ ...prev, searchQuery: '' }))
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#657565] hover:text-[#263B2D]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="sm:col-span-3">
            <select
              aria-label="Filter by difficulty"
              value={discoveryFilters.difficulty}
              onChange={(e) =>
                setDiscoveryFilters((prev) => ({
                  ...prev,
                  difficulty: e.target.value,
                }))
              }
              className="w-full px-3 py-2 rounded-xl bg-white border border-[#D2D9C5] focus:border-[#173F35] text-xs font-medium text-[#263B2D] focus:outline-none"
            >
              <option value="ALL">Level: All</option>
              <option value="BEGINNER">Beginner</option>
              <option value="INTERMEDIATE">Intermediate</option>
              <option value="ADVANCED">Advanced</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              aria-label="Sort exercises"
              value={discoveryFilters.sortBy}
              onChange={(e) =>
                setDiscoveryFilters((prev) => ({
                  ...prev,
                  sortBy: e.target.value,
                }))
              }
              className="w-full px-3 py-2 rounded-xl bg-white border border-[#D2D9C5] focus:border-[#173F35] text-xs font-medium text-[#263B2D] focus:outline-none"
            >
              <option value="popular">Sort: Popular</option>
              <option value="name">Sort: A–Z</option>
              <option value="difficulty">Sort: Difficulty</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#657565] pt-1">
          <span>
            Showing <strong className="text-[#263B2D]">{visibleExercises.length}</strong>{' '}
            matching exercises
            {discoveryFilters.subRegion !== 'ALL'
              ? ` (${discoveryFilters.subRegion})`
              : ''}
          </span>
          <button
            type="button"
            onClick={handleResetAllFilters}
            className="inline-flex items-center gap-1 text-[#173F35] hover:text-[#789575] font-bold"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>
      </section>

      {/* Responsive 3-Column Exercise Card Grid (Exact 16:9 Infographic Proportions) */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-80 rounded-2xl bg-[#F1F2E8] border border-[#D2D9C5] animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <div className="bg-[#F1F2E8] border border-rose-300 rounded-2xl p-8 text-center space-y-3">
          <p className="text-sm font-bold text-[#263B2D]">Could not load exercises</p>
          <p className="text-xs text-[#657565]">{error}</p>
          <button
            type="button"
            onClick={handleResetAllFilters}
            className="px-4 py-2 rounded-xl bg-[#173F35] hover:bg-[#789575] text-white text-xs font-bold"
          >
            Retry
          </button>
        </div>
      ) : visibleExercises.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleExercises.map((exercise) => (
            <ExerciseCard
              key={exercise.id}
              exercise={exercise}
              onQuickPreview={(ex) => setQuickPreviewExercise(ex)}
              onPerformInStudio={handlePerformFromCard}
              isActiveInStudio={isStudioOpen && activeStudioExercise?.slug === exercise.slug}
            />
          ))}
        </div>
      ) : (
        <div className="bg-[#F1F2E8] border border-[#D2D9C5] rounded-2xl py-14 px-4 text-center space-y-3">
          <Dumbbell className="w-8 h-8 text-[#173F35] mx-auto opacity-80" />
          <h3 className="text-base font-bold text-[#263B2D]">
            No matching {activeCategoryName.toLowerCase()} exercises
          </h3>
          <p className="text-xs text-[#657565] max-w-sm mx-auto">
            Select additional equipment filters or reset your search query.
          </p>
          <button
            type="button"
            onClick={handleResetAllFilters}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#173F35] hover:bg-[#789575] text-white text-xs font-bold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>
      )}

      {quickPreviewExercise && (
        <ExerciseDetailModal
          exercise={quickPreviewExercise}
          onClose={() => setQuickPreviewExercise(null)}
        />
      )}

      <YouTubePlayerModal
        isOpen={isStudioYouTubeOpen}
        onClose={() => setIsStudioYouTubeOpen(false)}
        exercise={activeStudioExercise}
        equipmentLabel={getEquipmentDisplayLabel(studioEquipmentSlug)}
        showDetailLink={true}
      />
    </div>
  );
}
