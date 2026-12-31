/**
 * Shared Tempo knowledge library (exercises, 2027 templates, recovery & nutrition notes)
 * served both via the paginated /api/library endpoint and as an instant offline fallback.
 */

export type LibraryCategory = 'movement' | 'focus' | 'recovery' | 'fuel' | 'safety';

export interface LibraryItem {
  id: string;
  title: string;
  category: LibraryCategory;
  duration: string;
  summary: string;
  steps: string[];
  tags: string[];
}

export const LIBRARY_ITEMS: LibraryItem[] = [
  {
    id: 'ex-squat',
    title: 'Wall or chair squat',
    category: 'movement',
    duration: '1–3 sets × 6–10',
    summary: 'Builds lower-body strength for daily sitting, standing, and stairs without equipment.',
    steps: ['Stand with feet shoulder-width apart facing clear space.', 'Lower hips back and down as if reaching for a stable chair.', 'Keep weight evenly balanced and stand smoothly without locking knees.'],
    tags: ['legs', 'strength', 'home', 'beginner'],
  },
  {
    id: 'ex-pushup',
    title: 'Wall or counter push-up',
    category: 'movement',
    duration: '1–3 sets × 6–10',
    summary: 'Joint-friendly upper-body push strength you can progress by lowering the surface height.',
    steps: ['Place hands slightly wider than shoulders on a sturdy wall or counter.', 'Keep a straight line from heels to head as you bend elbows.', 'Press away calmly while exhaling.'],
    tags: ['chest', 'arms', 'upper body', 'beginner'],
  },
  {
    id: 'ex-hinge',
    title: 'Hip hinge / good morning',
    category: 'movement',
    duration: '1–3 sets × 8–12',
    summary: 'Teaches back-friendly bending and strengthens glutes and hamstrings.',
    steps: ['Stand tall with soft knees and hands on hips.', 'Push hips gently backward while keeping the spine neutral.', 'Return upright by squeezing the glutes softly.'],
    tags: ['back', 'glutes', 'posture', 'mobility'],
  },
  {
    id: 'ex-row',
    title: 'Towel or band isometric row',
    category: 'movement',
    duration: '1–3 sets × 8–10',
    summary: 'Counters desk posture by waking up upper-back muscles and shoulder stabilizers.',
    steps: ['Hold a sturdy towel across the front or anchor a band safely.', 'Draw elbows back and gently squeeze shoulder blades together.', 'Hold 2–3 seconds and release slowly.'],
    tags: ['back', 'desk', 'posture', 'upper body'],
  },
  {
    id: 'ex-balance',
    title: 'Supported single-leg stand',
    category: 'movement',
    duration: '2 sets × 20–30s each',
    summary: 'Supports ankle stability, balance, and confident walking on uneven surfaces.',
    steps: ['Stand near a sturdy wall or counter with fingertips ready.', 'Lift one foot lightly off the floor without locking the standing knee.', 'Switch sides calmly and breathe steadily.'],
    tags: ['balance', 'ankles', 'walking', 'core'],
  },
  {
    id: 'focus-deep-90',
    title: '90-minute deep work block',
    category: 'focus',
    duration: '90 min + 15 min break',
    summary: 'Aligns one single priority with your highest-energy morning window before meetings start.',
    steps: ['Silence non-essential notifications and close extra browser tabs.', 'Pick one concrete deliverable you can finish or move forward.', 'Stand, hydrate, and look far away for 15 minutes afterward.'],
    tags: ['productivity', 'deep work', '2027', 'morning', 'schedule'],
  },
  {
    id: 'focus-pomodoro',
    title: '25 / 5 focus cadence',
    category: 'focus',
    duration: '25 min + 5 min reset',
    summary: 'Breaks intimidating projects into calm, finishable sprints that reduce procrastination.',
    steps: ['Start a 25-minute timer linked to one task from your Top 3.', 'Write down distracting thoughts on paper instead of switching tabs.', 'Use the 5-minute break for water or light stretching, not scrolling.'],
    tags: ['pomodoro', 'timer', 'focus', 'study', 'tasks'],
  },
  {
    id: 'focus-shutdown',
    title: 'Evening shutdown ritual',
    category: 'focus',
    duration: '10 min before dinner',
    summary: 'Closes work loops so evenings stay restful and tomorrow starts with zero decision fatigue.',
    steps: ['Review completed tasks and check off finished time blocks.', 'Pick tomorrow’s Top 3 priorities inside 2027 Schedule.', 'Close work apps and step outside or take an easy walk.'],
    tags: ['routine', 'evening', 'stress', 'planning', 'schedule'],
  },
  {
    id: 'focus-weekly',
    title: 'Sunday 2027 week reset',
    category: 'focus',
    duration: '20 min weekly',
    summary: 'Links your Q1–Q4 annual goals directly to concrete workouts and calendar blocks.',
    steps: ['Check 2027 Year progress sliders and update completed milestones.', 'Protect 2–3 workout slots and daily deep-focus mornings.', 'Review sleep and energy notes to adjust rather than overbook.'],
    tags: ['weekly review', 'goals', '2027', 'planning'],
  },
  {
    id: 'rec-sleep',
    title: 'Consistent sleep anchor',
    category: 'recovery',
    duration: '7–9 hours nightly',
    summary: 'Regular wake and bed times outperform heroic weekend catch-up sleep for focus and recovery.',
    steps: ['Get 5–10 minutes of natural morning light within an hour of waking.', 'Dim screens and wind down 45 minutes before lights out.', 'Keep wake time within 45 minutes even on rest days.'],
    tags: ['sleep', 'energy', 'recovery', 'routine'],
  },
  {
    id: 'rec-breaks',
    title: 'Desk micro-breaks',
    category: 'recovery',
    duration: '2–3 min every 45–60 min',
    summary: 'Short standing or walking resets prevent stiffness and protect afternoon concentration.',
    steps: ['Stand up, roll shoulders backward, and take 3 slow breaths.', 'Walk to grab water or gaze 20 feet away to relax eye strain.', 'Log desk breaks directly from Today’s timeline card.'],
    tags: ['desk', 'mobility', 'posture', 'focus'],
  },
  {
    id: 'rec-walk',
    title: 'Easy conversational walking',
    category: 'recovery',
    duration: '10–30 min daily',
    summary: 'Low-fatigue movement that improves mood, heart health, and creative thinking.',
    steps: ['Keep a pace where you can speak in full sentences comfortably.', 'Track routes with GPS or import Google Fit CSV logs in Track.', 'Choose shorter easy walks over skipping completely.'],
    tags: ['walking', 'cardio', 'gps', 'mood', 'beginner'],
  },
  {
    id: 'rec-breathing',
    title: '4-4-4-4 box breathing',
    category: 'recovery',
    duration: '2–4 min anytime',
    summary: 'Quick nervous-system reset between intense work blocks or before sleep.',
    steps: ['Inhale gently through your nose for 4 seconds.', 'Hold comfortably for 4 seconds without straining.', 'Exhale slowly for 4 seconds, pause 4 seconds, and repeat.'],
    tags: ['breathing', 'stress', 'calm', 'recovery'],
  },
  {
    id: 'fuel-protein',
    title: 'Balanced meal protein anchor',
    category: 'fuel',
    duration: 'Every main meal',
    summary: 'Steady protein supports muscle maintenance, focus, and stable energy without crash dieting.',
    steps: ['Build meals around everyday foods like dal, chana, tofu, paneer, eggs, curd, or fish.', 'Pair protein with fiber-rich vegetables, fruit, and whole grains.', 'Avoid extreme restriction; aim for sustainable habits across all 12 months.'],
    tags: ['protein', 'nutrition', 'meals', 'energy'],
  },
  {
    id: 'fuel-hydration',
    title: 'Front-loaded hydration',
    category: 'fuel',
    duration: '2.0–3.0 L daily',
    summary: 'Starting the morning hydrated prevents late-afternoon headaches and fatigue.',
    steps: ['Drink one glass of water soon after waking up.', 'Keep a refillable bottle beside your desk during focus blocks.', 'Use the +250 ml quick button on Today to log effortlessly.'],
    tags: ['water', 'hydration', 'habits', 'energy'],
  },
  {
    id: 'safety-redflags',
    title: 'Stop & check warning signs',
    category: 'safety',
    duration: 'Always active',
    summary: 'Consistency comes from training within safe limits and listening early to pain signals.',
    steps: ['Mild muscle effort is normal; sharp joint pain, locking, or swelling is not.', 'Stop and seek urgent help for chest pain, fainting, or unusual breathlessness.', 'Adjust or pause rather than forcing make-up sessions after missed days.'],
    tags: ['safety', 'pain', 'beginner', 'health'],
  },
];

export interface PaginatedLibraryResult {
  items: LibraryItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasMore: boolean;
}

export function queryLibraryItems(opts: {
  q?: string;
  category?: string;
  page?: number;
  limit?: number;
}): PaginatedLibraryResult {
  const q = (opts.q || '').trim().toLowerCase().slice(0, 80);
  const category = (opts.category || 'all').trim().toLowerCase();
  const limit = Math.min(24, Math.max(1, Math.floor(Number(opts.limit) || 6)));
  const filtered = LIBRARY_ITEMS.filter((item) => {
    if (category && category !== 'all' && item.category !== category) return false;
    if (!q) return true;
    const haystack = `${item.title} ${item.summary} ${item.tags.join(' ')} ${item.category}`.toLowerCase();
    return haystack.includes(q);
  });
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(totalPages, Math.max(1, Math.floor(Number(opts.page) || 1)));
  const start = (page - 1) * limit;
  return {
    items: filtered.slice(start, start + limit),
    total,
    page,
    limit,
    totalPages,
    hasMore: page < totalPages,
  };
}
