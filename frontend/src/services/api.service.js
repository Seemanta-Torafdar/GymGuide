// ============================================================================
// GYMGUIDE - 100% STATIC FRONTEND DATA & LOCALSTORAGE ENGINE
// Replaces all NestJS / PostgreSQL / MinIO HTTP requests with instant in-browser
// relational queries over staticDatabase.json + browser localStorage persistence.
// ============================================================================

import staticDatabase from '../data/staticDatabase.json';

export const STATIC_STORAGE_KEYS = {
  MEDIA_OVERRIDES: 'gymguide_static_media_overrides_v1',
  CUSTOM_EXERCISES: 'gymguide_static_custom_exercises_v1',
  RECENTLY_VIEWED: 'gymguide_recently_viewed_v1',
  ADMIN_AUTH: 'gymguide_static_admin_auth_v1',
};

// In-memory session map for large binary ObjectURLs (e.g. local video file previews)
const sessionMediaBlobUrls = new Map();

function readLocalJson(key, fallback) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

function writeLocalJson(key, value) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (_) {
    return false;
  }
}

function sanitizeText(val, maxLen = 200) {
  if (!val || typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeSlug(val) {
  if (!val || typeof val !== 'string') return '';
  return val
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '');
}

export function clearApiCache() {
  // Static mode resolves directly from memory + localStorage; no stale HTTP cache
}

function getMediaOverridesMap() {
  return readLocalJson(STATIC_STORAGE_KEYS.MEDIA_OVERRIDES, {});
}

function saveMediaOverridesMap(mapObj) {
  writeLocalJson(STATIC_STORAGE_KEYS.MEDIA_OVERRIDES, mapObj);
}

function recordRecentlyViewedSlug(slug) {
  if (!slug) return;
  const current = readLocalJson(STATIC_STORAGE_KEYS.RECENTLY_VIEWED, []);
  const filtered = (Array.isArray(current) ? current : []).filter(
    (item) => (typeof item === 'string' ? item : item?.slug) !== slug
  );
  const next = [
    { slug, viewedAt: new Date().toISOString() },
    ...filtered,
  ].slice(0, 12);
  writeLocalJson(STATIC_STORAGE_KEYS.RECENTLY_VIEWED, next);
}

/**
 * Merges static exercise records with any browser-saved localStorage media/video overrides
 * and supports expanding the catalogue to 129+ exercises seamlessly.
 */
function getHydratedExercises() {
  const overrides = getMediaOverridesMap();
  const customExercises = readLocalJson(STATIC_STORAGE_KEYS.CUSTOM_EXERCISES, []);
  const baseList = [
    ...(staticDatabase.exercises || []),
    ...(Array.isArray(customExercises) ? customExercises : []),
  ];

  return baseList.map((ex) => {
    const ov = overrides[ex.slug] || overrides[ex.id] || null;
    const sessionFrontBlob = sessionMediaBlobUrls.get(`${ex.slug}:front`);
    const sessionSideBlob = sessionMediaBlobUrls.get(`${ex.slug}:side`);

    const videoUrl =
      sessionFrontBlob ||
      (ov && ov.videoUrl !== undefined ? ov.videoUrl : ex.videoUrl) ||
      null;
    const sideVideoUrl =
      sessionSideBlob ||
      (ov && ov.sideVideoUrl !== undefined ? ov.sideVideoUrl : ex.sideVideoUrl) ||
      null;
    const youtubeUrl =
      (ov && ov.youtubeUrl) ||
      ex.youtubeUrl ||
      `https://www.youtube.com/results?search_query=${encodeURIComponent(
        `${ex.name} proper form exercise tutorial`
      )}`;
    const videoNotes =
      ov && ov.videoNotes !== undefined ? ov.videoNotes : ex.videoNotes;
    const targetMusclePart =
      (ov && ov.targetMusclePart) || ex.targetMusclePart || ex.targetPortion || ex.category;
    const targetEquipment =
      (ov && ov.targetEquipment) ||
      ex.targetEquipment ||
      ex.equipment?.[0]?.name ||
      'Bodyweight';

    const instructionImages = { ...(ex.instructionImages || {}) };
    if (ov?.stepImages) {
      for (const stepNum of [1, 2, 3, 4]) {
        const customStepUrl =
          sessionMediaBlobUrls.get(`${ex.slug}:step:${stepNum}`) ||
          ov.stepImages[stepNum];
        if (customStepUrl && instructionImages[stepNum]) {
          instructionImages[stepNum] = {
            ...instructionImages[stepNum],
            streamUrl: customStepUrl,
            signedUrl: customStepUrl,
            updatedAt: ov.updatedAt || new Date().toISOString(),
          };
        }
      }
    }

    const instructions = (ex.instructions || []).map((step) => {
      const stepImg = instructionImages[step.stepNumber];
      return {
        ...step,
        imageUrl: stepImg?.streamUrl || step.imageUrl,
      };
    });

    return {
      ...ex,
      videoUrl,
      mediaUrl: videoUrl,
      sideVideoUrl,
      youtubeUrl,
      videoNotes,
      targetMusclePart,
      targetEquipment,
      hasCustomVideo: Boolean(videoUrl || sideVideoUrl),
      videoUpdatedAt: ov?.updatedAt || ex.videoUpdatedAt || null,
      instructionImages,
      instructions,
      stepImages: instructions,
    };
  });
}

function fileToDataUrlOrObjectUrl(file, keyPrefix) {
  return new Promise((resolve) => {
    if (!file) {
      resolve('');
      return;
    }
    // For files under 1.8 MB (such as WebP step images), convert to base64 DataURL for localStorage persistence;
    // for larger video files, create an instant browser ObjectURL stored in session memory.
    if (file.size <= 1.8 * 1024 * 1024 && typeof FileReader !== 'undefined') {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => {
        const objUrl = URL.createObjectURL(file);
        if (keyPrefix) sessionMediaBlobUrls.set(keyPrefix, objUrl);
        resolve(objUrl);
      };
      reader.readAsDataURL(file);
    } else {
      const objUrl = URL.createObjectURL(file);
      if (keyPrefix) sessionMediaBlobUrls.set(keyPrefix, objUrl);
      resolve(objUrl);
    }
  });
}

export const gymGuideApi = {
  async getHealth() {
    const allExercises = getHydratedExercises();
    return {
      status: 'ok',
      mode: 'static-frontend',
      database: 'local-json',
      storage: 'browser-localStorage',
      exercisesCount: allExercises.length,
      musclesCount: (staticDatabase.muscles || []).length,
      workoutPlansCount: (staticDatabase.workoutPlans || []).length,
    };
  },

  async getMuscles(params = {}) {
    const allMuscles = staticDatabase.muscles || [];
    const allExercises = getHydratedExercises();
    const sideFilter = params.side ? sanitizeText(params.side, 16).toUpperCase() : null;
    const groupFilter = params.group ? sanitizeSlug(params.group) : null;

    let filtered = allMuscles.map((muscle) => {
      const primaryExercises = allExercises.filter((ex) =>
        (ex.primaryMuscles || []).some((pm) => pm.slug === muscle.slug || pm.id === muscle.id)
      );
      const secondaryExercises = allExercises.filter((ex) =>
        (ex.secondaryMuscles || []).some((sm) => sm.slug === muscle.slug || sm.id === muscle.id)
      );
      return {
        ...muscle,
        stats: {
          primaryExerciseCount: primaryExercises.length,
          secondaryExerciseCount: secondaryExercises.length,
          totalExerciseCount: primaryExercises.length + secondaryExercises.length,
        },
      };
    });

    if (sideFilter && ['FRONT', 'BACK', 'BOTH'].includes(sideFilter)) {
      filtered = filtered.filter(
        (m) => m.bodySide === sideFilter || m.bodySide === 'BOTH'
      );
    }

    if (groupFilter) {
      filtered = filtered.filter(
        (m) =>
          (m.muscleGroup && m.muscleGroup.slug === groupFilter) ||
          m.muscleGroupId === groupFilter ||
          m.slug === groupFilter
      );
    }

    return filtered;
  },

  async getMuscleGroups() {
    const groups = staticDatabase.muscleGroups || [];
    const allExercises = getHydratedExercises();
    return groups.map((group) => {
      const groupExercises = allExercises.filter(
        (ex) =>
          ex.muscleGroupId === group.id ||
          (ex.category || '').toLowerCase() === (group.name || '').toLowerCase()
      );
      return {
        ...group,
        exerciseCount: groupExercises.length,
      };
    });
  },

  async getMuscleById(idOrSlug) {
    const cleanId = sanitizeSlug(idOrSlug);
    const allMuscles = await this.getMuscles();

    let muscle = allMuscles.find(
      (m) =>
        m.id.toLowerCase() === cleanId ||
        m.slug.toLowerCase() === cleanId ||
        (m.svgRegionId || '').toLowerCase() === cleanId
    );

    if (!muscle) {
      const groupAliases = {
        legs: 'quadriceps',
        back: 'latissimus-dorsi',
        abs: 'rectus-abdominis',
        shoulders: 'front-deltoids',
        arms: 'biceps',
        'calves-back': 'calves',
      };
      const mappedSlug = groupAliases[cleanId];
      if (mappedSlug) {
        muscle = allMuscles.find((m) => m.slug === mappedSlug);
      }
    }

    if (!muscle) {
      throw new Error(`Muscle '${cleanId}' not found.`);
    }

    const exercisesData = await this.getMuscleExercises(muscle.slug);
    return {
      ...muscle,
      primaryExercises: exercisesData.primaryExercises,
      secondaryExercises: exercisesData.secondaryExercises,
      synergistMuscles: exercisesData.synergistMuscles,
    };
  },

  async getMuscleExercises(idOrSlug, role = 'ALL') {
    const cleanId = sanitizeSlug(idOrSlug);
    const allMuscles = staticDatabase.muscles || [];
    const allExercises = getHydratedExercises();

    const groupAliases = {
      legs: 'quadriceps',
      back: 'latissimus-dorsi',
      abs: 'rectus-abdominis',
      shoulders: 'front-deltoids',
      arms: 'biceps',
      'calves-back': 'calves',
    };
    const lookupSlug = groupAliases[cleanId] || cleanId;

    const muscle = allMuscles.find(
      (m) =>
        m.id.toLowerCase() === lookupSlug ||
        m.slug.toLowerCase() === lookupSlug ||
        (m.svgRegionId || '').toLowerCase() === lookupSlug
    );

    if (!muscle) {
      throw new Error(`Muscle '${cleanId}' not found.`);
    }

    const roleFilter = String(role || 'ALL').toUpperCase();
    const primaryExercises = allExercises.filter((ex) =>
      (ex.primaryMuscles || []).some((pm) => pm.slug === muscle.slug || pm.id === muscle.id)
    );
    const secondaryExercises = allExercises.filter(
      (ex) =>
        !primaryExercises.some((p) => p.id === ex.id) &&
        (ex.secondaryMuscles || []).some((sm) => sm.slug === muscle.slug || sm.id === muscle.id)
    );

    const synergistMap = new Map();
    for (const ex of primaryExercises) {
      for (const sm of ex.secondaryMuscles || []) {
        if (sm.slug !== muscle.slug) {
          const existing = synergistMap.get(sm.slug) || { ...sm, coActivationCount: 0 };
          existing.coActivationCount += 1;
          synergistMap.set(sm.slug, existing);
        }
      }
    }

    const synergistMuscles = Array.from(synergistMap.values()).sort(
      (a, b) => b.coActivationCount - a.coActivationCount
    );

    let combined = [...primaryExercises, ...secondaryExercises];
    if (roleFilter === 'PRIMARY') combined = primaryExercises;
    else if (roleFilter === 'SECONDARY') combined = secondaryExercises;

    return {
      muscle,
      exercises: combined,
      primaryExercises,
      secondaryExercises,
      synergistMuscles,
    };
  },

  async getExercises(params = {}) {
    const allExercises = getHydratedExercises();
    const page = Math.max(1, parseInt(params.page, 10) || 1);
    const limit = Math.min(500, Math.max(1, parseInt(params.limit, 10) || 150));
    const skip = (page - 1) * limit;

    const category = params.category ? sanitizeText(params.category, 40).toLowerCase() : null;
    const muscle = params.muscle ? sanitizeSlug(params.muscle) : null;
    const rawEquipment = params.equipment
      ? sanitizeText(String(params.equipment), 200).toLowerCase()
      : null;
    const subRegion = params.subRegion
      ? sanitizeText(params.subRegion, 40).toLowerCase()
      : null;
    const difficulty = params.difficulty
      ? sanitizeText(params.difficulty, 24).toUpperCase()
      : null;
    const exerciseType =
      params.type || params.exerciseType
        ? sanitizeText(params.type || params.exerciseType, 24).toUpperCase()
        : null;
    const popularOnly = params.popular === 'true' || params.popular === true;
    const hasVideoOnly = params.hasVideo === 'true' || params.hasVideo === true;
    const searchQ = params.q ? sanitizeText(params.q, 80).toLowerCase() : null;
    const sortBy = params.sort ? sanitizeText(params.sort, 24) : 'name';

    let filtered = [...allExercises];

    if (category && category !== 'all') {
      filtered = filtered.filter(
        (ex) =>
          (ex.category || '').toLowerCase() === category ||
          (ex.muscleGroup && (ex.muscleGroup.slug || '').toLowerCase() === category)
      );
    }

    if (muscle && muscle !== 'all') {
      filtered = filtered.filter(
        (ex) =>
          (ex.category || '').toLowerCase() === muscle ||
          (ex.muscleGroup && ex.muscleGroup.slug === muscle) ||
          (ex.primaryMuscles || []).some(
            (m) =>
              m.slug === muscle ||
              m.svgRegionId === muscle ||
              (m.name || '').toLowerCase().includes(muscle)
          ) ||
          (ex.secondaryMuscles || []).some(
            (m) => m.slug === muscle || m.svgRegionId === muscle
          )
      );
    }

    if (rawEquipment && rawEquipment !== 'all') {
      const eqTerms = rawEquipment
        .split(',')
        .map((item) => sanitizeSlug(item))
        .filter(Boolean);

      if (eqTerms.length === 1 && eqTerms[0] === 'none') {
        filtered = [];
      } else if (eqTerms.length > 0) {
        filtered = filtered.filter((ex) =>
          (ex.equipment || []).some((eq) =>
            eqTerms.some(
              (term) =>
                eq.slug === term ||
                (term === 'cable' && eq.slug === 'cable-machine') ||
                (term === 'dumbbells' && eq.slug === 'dumbbell') ||
                (eq.name || '').toLowerCase().includes(term.replace(/-/g, ' '))
            )
          )
        );
      }
    }

    if (subRegion && subRegion !== 'all') {
      filtered = filtered.filter((ex) => {
        const sr = `${ex.subRegion || ''} ${ex.targetMusclePart || ''}`.toLowerCase();
        const nameDesc = `${ex.name} ${ex.description || ''}`.toLowerCase();
        if (sr && sr.includes(subRegion)) return true;
        if (subRegion.includes('upper')) {
          return (
            nameDesc.includes('incline') ||
            nameDesc.includes('low-to-high') ||
            nameDesc.includes('clavicular') ||
            nameDesc.includes('decline push-up')
          );
        }
        if (subRegion.includes('lower')) {
          return (
            nameDesc.includes('decline') ||
            nameDesc.includes('dip') ||
            nameDesc.includes('high-to-low')
          );
        }
        if (subRegion.includes('middle')) {
          return !nameDesc.includes('incline') && !nameDesc.includes('decline');
        }
        return true;
      });
    }

    if (difficulty && difficulty !== 'ALL') {
      filtered = filtered.filter((ex) => (ex.difficulty || '').toUpperCase() === difficulty);
    }

    if (exerciseType && exerciseType !== 'ALL') {
      filtered = filtered.filter(
        (ex) => (ex.exerciseType || '').toUpperCase() === exerciseType
      );
    }

    if (popularOnly) {
      filtered = filtered.filter((ex) => ex.isPopular);
    }

    if (hasVideoOnly) {
      filtered = filtered.filter((ex) => ex.hasCustomVideo);
    }

    if (searchQ) {
      filtered = filtered.filter((ex) => {
        const haystacks = [
          ex.name,
          ex.category,
          ex.targetMusclePart,
          ex.description,
          ex.difficulty,
          ex.exerciseType,
          ...(ex.primaryMuscles || []).map((m) => `${m.name} ${m.scientificName}`),
          ...(ex.secondaryMuscles || []).map((m) => `${m.name} ${m.scientificName}`),
          ...(ex.equipment || []).map((eq) => eq.name),
        ]
          .join(' ')
          .toLowerCase();
        return haystacks.includes(searchQ);
      });
    }

    if (sortBy === 'difficulty') {
      const rank = { BEGINNER: 1, INTERMEDIATE: 2, ADVANCED: 3 };
      filtered.sort((a, b) => (rank[a.difficulty] || 9) - (rank[b.difficulty] || 9));
    } else if (sortBy === 'category') {
      filtered.sort(
        (a, b) =>
          (a.category || '').localeCompare(b.category || '') ||
          (a.name || '').localeCompare(b.name || '')
      );
    } else if (sortBy === 'popular') {
      filtered.sort(
        (a, b) =>
          Number(b.isPopular) - Number(a.isPopular) ||
          (a.name || '').localeCompare(b.name || '')
      );
    } else {
      filtered.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }

    const total = filtered.length;
    const paginated = filtered.slice(skip, skip + limit);

    return {
      exercises: paginated,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        videosConfiguredCount: allExercises.filter((e) => e.hasCustomVideo).length,
      },
    };
  },

  async getExerciseById(idOrSlug, _skipCache = false, trackRecent = true) {
    const cleanId = sanitizeSlug(idOrSlug);
    const allExercises = getHydratedExercises();
    const exercise = allExercises.find(
      (ex) => ex.id.toLowerCase() === cleanId || ex.slug.toLowerCase() === cleanId
    );

    if (!exercise) {
      throw new Error(`Exercise '${cleanId}' not found.`);
    }

    if (trackRecent) {
      recordRecentlyViewedSlug(exercise.slug);
    }

    const primarySlugs = new Set((exercise.primaryMuscles || []).map((m) => m.slug));
    const similarExercises = allExercises
      .filter((candidate) => candidate.id !== exercise.id)
      .map((candidate) => {
        let score = 0;
        if (candidate.category === exercise.category) score += 4;
        if (candidate.exerciseType === exercise.exerciseType) score += 2;
        for (const pm of candidate.primaryMuscles || []) {
          if (primarySlugs.has(pm.slug)) score += 5;
        }
        return { candidate, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((item) => item.candidate);

    return {
      ...exercise,
      similarExercises,
    };
  },

  async getRecentlyViewedExercises() {
    const entries = readLocalJson(STATIC_STORAGE_KEYS.RECENTLY_VIEWED, []);
    const allExercises = getHydratedExercises();
    const bySlug = new Map(allExercises.map((e) => [e.slug, e]));
    return (Array.isArray(entries) ? entries : [])
      .map((item) => {
        const slug = typeof item === 'string' ? item : item?.slug;
        const found = bySlug.get(slug);
        return found ? { ...found, viewedAt: item?.viewedAt || null } : null;
      })
      .filter(Boolean);
  },

  async compareExercises(firstSlug, secondSlug) {
    const firstClean = sanitizeSlug(firstSlug || 'barbell-bench-press');
    const secondClean = sanitizeSlug(secondSlug || 'dumbbell-bench-press');
    const first = await this.getExerciseById(firstClean, false, false);
    const second = await this.getExerciseById(secondClean, false, false);

    const firstPrimarySlugs = new Set((first.primaryMuscles || []).map((m) => m.slug));
    const secondPrimarySlugs = new Set((second.primaryMuscles || []).map((m) => m.slug));
    const sharedPrimaryMuscles = (first.primaryMuscles || []).filter((m) =>
      secondPrimarySlugs.has(m.slug)
    );

    return {
      first,
      second,
      comparisonSummary: {
        sameCategory: first.category === second.category,
        sharedPrimaryMuscles,
        difficultyComparison:
          first.difficulty === second.difficulty
            ? `Both exercises are rated ${first.difficulty}.`
            : `${first.name} is rated ${first.difficulty}, whereas ${second.name} is rated ${second.difficulty}.`,
        mechanicsComparison: `${first.name} is a ${first.exerciseType} (${first.forceType}) movement, while ${second.name} is a ${second.exerciseType} (${second.forceType}) movement.`,
        firstUniquePrimary: (first.primaryMuscles || []).filter(
          (m) => !secondPrimarySlugs.has(m.slug)
        ),
        secondUniquePrimary: (second.primaryMuscles || []).filter(
          (m) => !firstPrimarySlugs.has(m.slug)
        ),
      },
    };
  },

  async getEquipment() {
    const equipmentList = staticDatabase.equipment || [];
    const allExercises = getHydratedExercises();
    return equipmentList.map((eq) => ({
      ...eq,
      exerciseCount: allExercises.filter((ex) =>
        (ex.equipment || []).some((e) => e.slug === eq.slug || e.id === eq.id)
      ).length,
    }));
  },

  async getWorkoutPlans(params = {}) {
    let plans = [...(staticDatabase.workoutPlans || [])];
    if (params.days) {
      const daysNum = parseInt(params.days, 10);
      if (!Number.isNaN(daysNum)) {
        plans = plans.filter((p) => p.daysPerWeek === daysNum);
      }
    }
    if (params.difficulty) {
      const diff = sanitizeText(params.difficulty, 24).toUpperCase();
      if (diff && diff !== 'ALL') {
        plans = plans.filter((p) => p.difficulty === diff);
      }
    }
    return plans;
  },

  async getWorkoutPlanById(idOrSlug) {
    const cleanId = sanitizeSlug(idOrSlug);
    const planAliases = {
      'full-body-beginner-split': 'full-body-workout',
    };
    const lookupId = planAliases[cleanId] || cleanId;
    const plans = await this.getWorkoutPlans();
    const plan = plans.find(
      (p) => p.id.toLowerCase() === lookupId || p.slug.toLowerCase() === lookupId
    );
    if (!plan) {
      throw new Error(`Workout plan '${cleanId}' not found.`);
    }
    return plan;
  },

  async search(rawQuery = '') {
    const q = sanitizeText(rawQuery, 100).toLowerCase();
    const allExercises = getHydratedExercises();
    const allMuscles = await this.getMuscles();
    const allEquipment = await this.getEquipment();
    const allPlans = await this.getWorkoutPlans();

    if (!q) {
      return {
        query: '',
        totalMatches: allExercises.length,
        exercises: allExercises.slice(0, 12),
        muscles: allMuscles.slice(0, 6),
        equipment: allEquipment.slice(0, 6),
        workoutPlans: allPlans.slice(0, 3),
      };
    }

    const terms = q.split(/\s+/).filter(Boolean);
    const scoredExercises = allExercises
      .map((ex) => {
        let score = 0;
        const nameLower = (ex.name || '').toLowerCase();
        const catLower = (ex.category || '').toLowerCase();
        const descLower = (ex.description || '').toLowerCase();
        const partLower = (ex.targetMusclePart || '').toLowerCase();
        const primaryNames = (ex.primaryMuscles || [])
          .map((m) => `${m.name} ${m.scientificName} ${m.slug}`)
          .join(' ')
          .toLowerCase();
        const secondaryNames = (ex.secondaryMuscles || [])
          .map((m) => `${m.name} ${m.scientificName} ${m.slug}`)
          .join(' ')
          .toLowerCase();
        const eqNames = (ex.equipment || [])
          .map((e) => `${e.name} ${e.slug} ${e.category}`)
          .join(' ')
          .toLowerCase();

        if (nameLower === q) score += 100;
        if (nameLower.includes(q)) score += 60;
        if (catLower === q || catLower.includes(q)) score += 55;
        if (partLower.includes(q)) score += 52;
        if (primaryNames.includes(q)) score += 50;
        if (eqNames.includes(q)) score += 45;
        if (secondaryNames.includes(q)) score += 25;
        if (descLower.includes(q)) score += 15;

        const allText = `${nameLower} ${catLower} ${partLower} ${primaryNames} ${secondaryNames} ${eqNames} ${descLower}`;
        if (terms.every((t) => allText.includes(t)) && score === 0) {
          score += 30;
        }
        return { exercise: ex, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || a.exercise.name.localeCompare(b.exercise.name))
      .map((item) => item.exercise);

    const matchedMuscles = allMuscles.filter((m) => {
      const text = `${m.name} ${m.scientificName} ${m.slug} ${m.shortDescription}`.toLowerCase();
      return text.includes(q) || terms.every((t) => text.includes(t));
    });

    const matchedEquipment = allEquipment.filter((eq) => {
      const text = `${eq.name} ${eq.slug} ${eq.category} ${eq.description}`.toLowerCase();
      return text.includes(q) || terms.every((t) => text.includes(t));
    });

    const matchedPlans = allPlans.filter((wp) => {
      const text = `${wp.name} ${wp.subtitle} ${wp.description} ${wp.goal}`.toLowerCase();
      return text.includes(q) || terms.every((t) => text.includes(t));
    });

    return {
      query: q,
      totalMatches:
        scoredExercises.length +
        matchedMuscles.length +
        matchedEquipment.length +
        matchedPlans.length,
      exercises: scoredExercises,
      muscles: matchedMuscles,
      equipment: matchedEquipment,
      workoutPlans: matchedPlans,
    };
  },

  // --- STATIC BROWSER LOCALSTORAGE STUDIO & MEDIA MANAGEMENT ---
  async updateExerciseVideo(idOrSlug, payload = {}) {
    const ex = await this.getExerciseById(idOrSlug, true, false);
    const overrides = getMediaOverridesMap();
    const existing = overrides[ex.slug] || {};

    overrides[ex.slug] = {
      ...existing,
      exerciseSlug: ex.slug,
      videoUrl:
        payload.videoUrl !== undefined ? sanitizeText(payload.videoUrl, 600) : existing.videoUrl,
      sideVideoUrl:
        payload.sideVideoUrl !== undefined
          ? sanitizeText(payload.sideVideoUrl, 600)
          : existing.sideVideoUrl,
      youtubeUrl:
        payload.youtubeUrl !== undefined
          ? sanitizeText(payload.youtubeUrl, 600)
          : existing.youtubeUrl || ex.youtubeUrl,
      videoNotes:
        payload.videoNotes !== undefined
          ? sanitizeText(payload.videoNotes, 300)
          : existing.videoNotes,
      targetMusclePart:
        payload.targetMusclePart !== undefined
          ? sanitizeText(payload.targetMusclePart, 120)
          : existing.targetMusclePart || ex.targetMusclePart,
      targetEquipment:
        payload.targetEquipment !== undefined
          ? sanitizeText(payload.targetEquipment, 80)
          : existing.targetEquipment || ex.targetEquipment,
      updatedAt: new Date().toISOString(),
    };

    saveMediaOverridesMap(overrides);
    return this.getExerciseById(ex.slug, true, false);
  },

  async uploadExerciseVideoFile(idOrSlug, payload = {}) {
    const ex = await this.getExerciseById(idOrSlug, true, false);
    const {
      fileDataUrl,
      angle = 'front',
      videoNotes = '',
      targetMusclePart = '',
      targetEquipment = '',
    } = payload;

    const cleanAngle = angle === 'side' ? 'side' : 'front';
    if (fileDataUrl) {
      sessionMediaBlobUrls.set(`${ex.slug}:${cleanAngle}`, fileDataUrl);
    }

    return this.updateExerciseVideo(ex.slug, {
      videoUrl: cleanAngle === 'front' ? fileDataUrl : ex.videoUrl || '',
      sideVideoUrl: cleanAngle === 'side' ? fileDataUrl : ex.sideVideoUrl || '',
      videoNotes,
      targetMusclePart,
      targetEquipment,
    });
  },

  async removeExerciseVideo(idOrSlug) {
    const ex = await this.getExerciseById(idOrSlug, true, false);
    const overrides = getMediaOverridesMap();
    sessionMediaBlobUrls.delete(`${ex.slug}:front`);
    sessionMediaBlobUrls.delete(`${ex.slug}:side`);
    if (overrides[ex.slug]) {
      overrides[ex.slug].videoUrl = '';
      overrides[ex.slug].sideVideoUrl = '';
      saveMediaOverridesMap(overrides);
    }
    return this.getExerciseById(ex.slug, true, false);
  },

  // --- STATIC LOCAL AUTHENTICATION (No Backend Server Required) ---
  async login(email) {
    const user = {
      id: 'static-local-admin',
      email: email || 'studio@gymguide.local',
      displayName: 'Local Browser Studio Admin',
      role: 'ADMIN',
      isStaticMode: true,
    };
    writeLocalJson(STATIC_STORAGE_KEYS.ADMIN_AUTH, user);
    return { user };
  },

  async getMe() {
    const saved = readLocalJson(STATIC_STORAGE_KEYS.ADMIN_AUTH, null);
    const defaultStaticAdmin = saved || {
      id: 'static-local-admin',
      email: 'studio@gymguide.local',
      displayName: 'Local Browser Studio (localStorage)',
      role: 'ADMIN',
      isStaticMode: true,
    };
    return { user: defaultStaticAdmin };
  },

  async logout() {
    const guest = {
      id: 'static-local-admin',
      email: 'studio@gymguide.local',
      displayName: 'Local Browser Studio (localStorage)',
      role: 'ADMIN',
      isStaticMode: true,
    };
    writeLocalJson(STATIC_STORAGE_KEYS.ADMIN_AUTH, guest);
    return { loggedOut: true };
  },

  // --- STATIC MEDIA OVERVIEW & LOCALSTORAGE OVERRIDE ENDPOINTS ---
  async getMediaStatus() {
    return {
      connected: true,
      mode: 'static-localStorage',
      bucket: 'public/images + localStorage',
    };
  },

  async getMediaOverview() {
    const allExercises = getHydratedExercises();
    const items = allExercises.map((ex) => {
      const steps = ex.instructionImages || { 1: null, 2: null, 3: null, 4: null };
      const stepCount = [1, 2, 3, 4].filter((n) => Boolean(steps[n])).length;
      const videoItem = (ex.mediaItems || []).find((m) => m.mediaType === 'VIDEO') || null;
      return {
        exerciseId: ex.id,
        slug: ex.slug,
        name: ex.name,
        category: ex.category,
        equipment: (ex.equipment || []).map((eq) => ({
          id: eq.id,
          slug: eq.slug,
          name: eq.name,
        })),
        hasMinioVideo: Boolean(ex.videoUrl),
        hasLegacyVideo: Boolean(ex.videoUrl),
        hasVideo: Boolean(ex.videoUrl || ex.sideVideoUrl),
        video: videoItem,
        sideVideo: null,
        legacyVideoUrl: ex.videoUrl,
        youtubeUrl: ex.youtubeUrl,
        steps,
        stepCount,
      };
    });

    return {
      storage: await this.getMediaStatus(),
      totalExercises: items.length,
      exercisesWithVideo: items.filter((i) => i.hasVideo).length,
      exercisesWithMinioVideo: items.filter((i) => i.hasMinioVideo).length,
      exercisesWithAllFourSteps: items.filter((i) => i.stepCount === 4).length,
      items,
    };
  },

  async getExerciseMedia(exerciseIdOrSlug) {
    const ex = await this.getExerciseById(exerciseIdOrSlug, true, false);
    return {
      exerciseId: ex.id,
      slug: ex.slug,
      name: ex.name,
      category: ex.category,
      video: (ex.mediaItems || []).find((m) => m.mediaType === 'VIDEO') || null,
      sideVideo: null,
      videos: (ex.mediaItems || []).filter((m) => m.mediaType === 'VIDEO'),
      steps: ex.instructionImages || { 1: null, 2: null, 3: null, 4: null },
      items: ex.mediaItems || [],
    };
  },

  async getSignedMediaUrl(mediaId) {
    const allExercises = getHydratedExercises();
    for (const ex of allExercises) {
      for (const item of ex.mediaItems || []) {
        if (item.id === mediaId) {
          return {
            id: item.id,
            streamUrl: item.streamUrl,
            signedUrl: item.signedUrl || item.streamUrl,
          };
        }
      }
    }
    return { id: mediaId, streamUrl: '', signedUrl: '' };
  },

  async uploadMediaFile({
    file,
    exerciseSlug,
    mediaType,
    stepNumber,
    angle = 'front',
    targetMusclePart = '',
    notes = '',
  }) {
    const ex = await this.getExerciseById(exerciseSlug, true, false);
    const normalizedType = String(mediaType || '').toUpperCase();
    const overrides = getMediaOverridesMap();
    const existing = overrides[ex.slug] || {};

    if (normalizedType === 'VIDEO') {
      const cleanAngle = angle === 'side' ? 'side' : 'front';
      const url = await fileToDataUrlOrObjectUrl(file, `${ex.slug}:${cleanAngle}`);
      overrides[ex.slug] = {
        ...existing,
        exerciseSlug: ex.slug,
        videoUrl: cleanAngle === 'front' ? url : existing.videoUrl || ex.videoUrl,
        sideVideoUrl: cleanAngle === 'side' ? url : existing.sideVideoUrl || ex.sideVideoUrl,
        targetMusclePart: targetMusclePart || existing.targetMusclePart || ex.targetMusclePart,
        videoNotes: notes || existing.videoNotes || ex.videoNotes,
        updatedAt: new Date().toISOString(),
      };
      saveMediaOverridesMap(overrides);
      return {
        id: `local-vid-${ex.slug}-${cleanAngle}`,
        exerciseId: ex.id,
        mediaType: 'VIDEO',
        angle: cleanAngle,
        streamUrl: url,
        signedUrl: url,
      };
    }

    const stepNum = Math.min(4, Math.max(1, parseInt(stepNumber, 10) || 1));
    const url = await fileToDataUrlOrObjectUrl(file, `${ex.slug}:step:${stepNum}`);
    const nextSteps = { ...(existing.stepImages || {}), [stepNum]: url };
    overrides[ex.slug] = {
      ...existing,
      exerciseSlug: ex.slug,
      stepImages: nextSteps,
      targetMusclePart: targetMusclePart || existing.targetMusclePart || ex.targetMusclePart,
      updatedAt: new Date().toISOString(),
    };
    saveMediaOverridesMap(overrides);
    return {
      id: `local-img-${ex.slug}-step-${stepNum}`,
      exerciseId: ex.id,
      mediaType: 'IMAGE',
      stepNumber: stepNum,
      streamUrl: url,
      signedUrl: url,
    };
  },

  async uploadMultipleMediaFiles({
    files = [],
    items = [],
    exerciseSlug,
    angle = 'front',
    targetMusclePart = '',
    notes = '',
  }) {
    const uploaded = [];
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const meta = items[i] || {};
      const stepNumber = meta.stepNumber || Math.min(4, i + 1);
      const saved = await this.uploadMediaFile({
        file,
        exerciseSlug,
        mediaType: meta.mediaType || 'IMAGE',
        stepNumber,
        angle: meta.angle || angle,
        targetMusclePart: meta.targetMusclePart || targetMusclePart,
        notes: meta.notes || notes,
      });
      uploaded.push(saved);
    }
    return {
      exerciseIdOrSlug: exerciseSlug,
      uploadedCount: uploaded.length,
      failedCount: 0,
      uploaded,
      failed: [],
    };
  },

  async deleteMediaItem(mediaId) {
    const overrides = getMediaOverridesMap();
    for (const [slug, ov] of Object.entries(overrides)) {
      if (mediaId.includes(slug)) {
        const stepMatch = mediaId.match(/step-(\d)/);
        if (stepMatch && ov.stepImages) {
          const sNum = Number(stepMatch[1]);
          delete ov.stepImages[sNum];
          sessionMediaBlobUrls.delete(`${slug}:step:${sNum}`);
        } else {
          delete ov.videoUrl;
          delete ov.sideVideoUrl;
          sessionMediaBlobUrls.delete(`${slug}:front`);
          sessionMediaBlobUrls.delete(`${slug}:side`);
        }
      }
    }
    saveMediaOverridesMap(overrides);
    return { deleted: true, id: mediaId };
  },

  async migrateMediaToMinio() {
    const allExercises = getHydratedExercises();
    return {
      generatedAt: new Date().toISOString(),
      bucket: 'static-public-assets',
      totalExercises: allExercises.length,
      migratedFiles: [],
      skippedAlreadyMigrated: allExercises.map((e) => ({
        exerciseSlug: e.slug,
        objectKey: `images/exercises/${e.slug}/step-01..04.webp`,
      })),
      failedMigrations: [],
    };
  },
};
