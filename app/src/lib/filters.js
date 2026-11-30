export const BUNDLE_LABEL = b => {
  const s = String(b ?? '').trim();
  if (s === '0' || s === '') return 'Bee 0';
  if (/^bee\s+/i.test(s)) return s;
  if (/^bundle\s+/i.test(s)) return s.replace(/^bundle\s+/i, 'Bee ');
  return `Bee ${s}`;
};

export function getStoredReviewFilters(childId) {
  try {
    const key = childId ? `reviewFilters_${childId}` : 'reviewFilters';
    const raw = sessionStorage.getItem(key) || (childId ? sessionStorage.getItem('reviewFilters') : null);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (!parsed.childId || !childId || parsed.childId === childId) {
        // Normalize to arrays if older version stored scalars
        if (!Array.isArray(parsed.statusFilters)) {
          parsed.statusFilters = (parsed.statusFilter && parsed.statusFilter !== 'all') ? [parsed.statusFilter] : [];
        }
        if (!Array.isArray(parsed.bundleFilters)) {
          parsed.bundleFilters = (parsed.bundleFilter && parsed.bundleFilter !== 'all') ? [String(parsed.bundleFilter)] : [];
        }
        if (!Array.isArray(parsed.ratingFilters)) {
          parsed.ratingFilters = (parsed.ratingFilter && Number(parsed.ratingFilter) > 0) ? [Number(parsed.ratingFilter)] : [];
        }
        return parsed;
      }
    }
  } catch {}
  return null;
}

export function setStoredReviewFilters(childId, filterState) {
  try {
    const data = { ...filterState, childId };
    if (childId) {
      sessionStorage.setItem(`reviewFilters_${childId}`, JSON.stringify(data));
    }
    sessionStorage.setItem('reviewFilters', JSON.stringify(data));
  } catch {}
}

export function extractBundles(wordList) {
  if (!Array.isArray(wordList)) return [];
  const raw = new Set();
  let hasZeroOrEmpty = false;
  let hasOtherBundles = false;

  wordList.forEach(w => {
    const b = w.bundle !== undefined && w.bundle !== null ? String(w.bundle).trim() : '';
    if (b === '0' || b === '' || b.toLowerCase() === 'bundle 0' || b.toLowerCase() === 'bee 0') {
      hasZeroOrEmpty = true;
    } else {
      hasOtherBundles = true;
      raw.add(b);
    }
  });

  const sorted = Array.from(raw).sort((a, b) => {
    const na = Number(a), nb = Number(b);
    if (!isNaN(na) && !isNaN(nb)) return na - nb;
    return a.localeCompare(b, undefined, { numeric: true });
  });

  if (hasZeroOrEmpty || hasOtherBundles) {
    sorted.unshift('0');
  }

  return sorted;
}

export function applyWordFilters(wordList, history = {}, ratings = {}, filters = {}) {
  const {
    statusFilter,
    statusFilters,
    bundleFilter,
    bundleFilters,
    ratingFilter,
    ratingFilters,
    sortType = 'alpha',
    randomOrder = null
  } = filters;

  // Resolve status filters (array of strings: 'correct' | 'incorrect' | 'untested')
  let activeStatuses = [];
  if (Array.isArray(statusFilters)) {
    activeStatuses = statusFilters.filter(s => s && s !== 'all');
  } else if (statusFilter && statusFilter !== 'all') {
    activeStatuses = [statusFilter];
  }

  // Resolve bundle filters (array of bundle identifiers)
  let activeBundles = [];
  if (Array.isArray(bundleFilters)) {
    activeBundles = bundleFilters.filter(b => b !== undefined && b !== null && b !== 'all').map(String);
  } else if (bundleFilter && bundleFilter !== 'all') {
    activeBundles = [String(bundleFilter)];
  }

  // Resolve rating filters (array of numbers: 2, 3, 4, 5, or 0)
  let activeRatings = [];
  if (Array.isArray(ratingFilters)) {
    activeRatings = ratingFilters.map(Number).filter(r => !isNaN(r));
  } else if (ratingFilter !== undefined && ratingFilter !== null && ratingFilter !== 0 && ratingFilter !== '0') {
    activeRatings = [Number(ratingFilter)];
  }

  let list = (wordList || []).filter(w => {
    const rawStatus = history[w.wordId];
    const status = (rawStatus === 'correct' || rawStatus === 'incorrect') ? rawStatus : 'untested';
    const rating = Number(ratings[w.wordId]) || 0;

    // 1. Status Filter Check (Multi-select)
    if (activeStatuses.length > 0) {
      if (!activeStatuses.includes(status)) {
        return false;
      }
    }

    // 2. Bundle Filter Check (Multi-select)
    if (activeBundles.length > 0) {
      const wb = w.bundle !== undefined && w.bundle !== null ? String(w.bundle).trim() : '';
      const matchesBundle = activeBundles.some(b => {
        if (b === '0') {
          return wb === '0' || wb === '' || wb.toLowerCase() === 'bundle 0' || wb.toLowerCase() === 'bee 0';
        }
        return wb === b || wb.toLowerCase() === `bundle ${b}`.toLowerCase() || wb.toLowerCase() === `bee ${b}`.toLowerCase();
      });
      if (!matchesBundle) return false;
    }

    // 3. Rating Filter Check (Multi-select)
    if (activeRatings.length > 0) {
      if (!activeRatings.includes(rating)) {
        return false;
      }
    }

    return true;
  });

  if (sortType === 'alpha') {
    list = [...list].sort((a, b) => {
      const ai = a.id !== undefined ? String(a.id) : '';
      const bi = b.id !== undefined ? String(b.id) : '';
      if (ai && bi) return ai.localeCompare(bi, undefined, { numeric: true });
      if (ai) return -1; if (bi) return 1;
      return a.word.localeCompare(b.word);
    });
  } else if (sortType === 'random' && Array.isArray(randomOrder) && randomOrder.length > 0) {
    const orderMap = {};
    randomOrder.forEach((id, i) => { orderMap[id] = i; });
    list = [...list].sort((a, b) => (orderMap[a.wordId] ?? 9999) - (orderMap[b.wordId] ?? 9999));
  }

  return list;
}
