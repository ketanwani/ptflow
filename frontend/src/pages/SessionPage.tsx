import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Plus, Trash2, CheckCircle, Trophy, X } from 'lucide-react';
import Layout from '../components/Layout';
import Spinner from '../components/Spinner';
import SignaturePad from '../components/SignaturePad';
import {
  getSession, endSession, addExercise, deleteExercise,
  addSet, updateSet, deleteSet, getExerciseSuggestions, saveSignature,
} from '../api/sessions';
import type { Session, SessionExercise, SetData } from '../types';

// ── Inline Set Row ────────────────────────────────────────────────────────────
interface SetRowProps {
  set: SetData;
  isPR: boolean;
  onUpdate: (data: Partial<SetData>) => Promise<void>;
  onDelete: () => Promise<void>;
}

function SetRow({ set, isPR, onUpdate, onDelete }: SetRowProps) {
  const [weight, setWeight] = useState(String(set.weight));
  const [reps, setReps] = useState(String(set.reps));
  const [saving, setSaving] = useState(false);

  const handleBlur = async () => {
    const w = parseFloat(weight);
    const r = parseInt(reps);
    if (isNaN(w) || isNaN(r) || (w === set.weight && r === set.reps)) return;
    setSaving(true);
    try {
      await onUpdate({ weight: w, reps: r });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`flex items-center gap-2 py-2 border-b border-gray-100 last:border-0 ${isPR ? 'bg-yellow-50 -mx-3 px-3 rounded-lg' : ''}`}>
      <span className="text-xs text-gray-400 w-4 text-center">{set.set_order}</span>
      {isPR && <Trophy className="h-3.5 w-3.5 text-yellow-500 flex-shrink-0" />}
      <div className="flex-1 flex items-center gap-2">
        <div className="flex items-center gap-1">
          <input
            type="number"
            inputMode="decimal"
            value={weight}
            onChange={e => setWeight(e.target.value)}
            onBlur={handleBlur}
            className="w-16 px-2 py-1.5 border border-gray-300 rounded-lg text-sm text-center focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <span className="text-xs text-gray-500">kg</span>
        </div>
        <span className="text-gray-400">×</span>
        <div className="flex items-center gap-1">
          <input
            type="number"
            inputMode="numeric"
            value={reps}
            onChange={e => setReps(e.target.value)}
            onBlur={handleBlur}
            className="w-12 px-2 py-1.5 border border-gray-300 rounded-lg text-sm text-center focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <span className="text-xs text-gray-500">reps</span>
        </div>
      </div>
      {saving ? (
        <Spinner size="sm" />
      ) : (
        <button onClick={onDelete} className="p-1 text-gray-300 hover:text-red-400 transition-colors">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

// ── Exercise Block ────────────────────────────────────────────────────────────
interface ExerciseBlockProps {
  exercise: SessionExercise;
  onAddSet: (exerciseId: number, weight: number, reps: number) => Promise<void>;
  onUpdateSet: (setId: number, data: Partial<SetData>) => Promise<void>;
  onDeleteSet: (setId: number, exerciseId: number) => Promise<void>;
  onDeleteExercise: (exerciseId: number) => Promise<void>;
  maxWeightByExercise: Record<string, number>;
}

function ExerciseBlock({
  exercise, onAddSet, onUpdateSet, onDeleteSet, onDeleteExercise, maxWeightByExercise,
}: ExerciseBlockProps) {
  const lastSet = exercise.sets[exercise.sets.length - 1];
  const suggestWeight = lastSet?.weight ?? exercise.last_session_sets?.[0]?.weight ?? 0;
  const suggestReps = lastSet?.reps ?? exercise.last_session_sets?.[0]?.reps ?? 8;

  const [addingSet, setAddingSet] = useState(false);
  const [weight, setWeight] = useState(String(suggestWeight));
  const [reps, setReps] = useState(String(suggestReps));

  const currentMax = maxWeightByExercise[exercise.exercise_name.toLowerCase()] ?? 0;
  const prevMax = exercise.last_session_sets.length > 0
    ? Math.max(...exercise.last_session_sets.map(s => s.weight))
    : 0;

  const isPR = (w: number) => w > prevMax && prevMax > 0;

  const handleQuickAdd = async () => {
    const w = parseFloat(weight);
    const r = parseInt(reps);
    if (isNaN(w) || isNaN(r)) return;
    setAddingSet(true);
    try {
      await onAddSet(exercise.id, w, r);
    } finally {
      setAddingSet(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b border-gray-200">
        <div>
          <h3 className="font-semibold text-gray-900">{exercise.exercise_name}</h3>
          {exercise.last_session_sets.length > 0 && (
            <p className="text-xs text-gray-500 mt-0.5">
              Last: {exercise.last_session_sets.map(s => `${s.weight}×${s.reps}`).join(', ')}
            </p>
          )}
        </div>
        <button
          onClick={() => onDeleteExercise(exercise.id)}
          className="p-1.5 text-gray-300 hover:text-red-400 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Sets */}
      <div className="px-4 py-2">
        {exercise.sets.length === 0 ? (
          <p className="text-sm text-gray-400 py-2 text-center">No sets yet</p>
        ) : (
          exercise.sets.map(set => (
            <SetRow
              key={set.id}
              set={set}
              isPR={isPR(set.weight)}
              onUpdate={data => onUpdateSet(set.id!, data)}
              onDelete={() => onDeleteSet(set.id!, exercise.id)}
            />
          ))
        )}
      </div>

      {/* Quick add set */}
      <div className="px-4 pb-4">
        <div className="flex items-center gap-2">
          <input
            type="number"
            inputMode="decimal"
            value={weight}
            onChange={e => setWeight(e.target.value)}
            placeholder="kg"
            className="w-16 px-2 py-2 border border-gray-300 rounded-xl text-sm text-center focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <span className="text-gray-400 text-sm">×</span>
          <input
            type="number"
            inputMode="numeric"
            value={reps}
            onChange={e => setReps(e.target.value)}
            placeholder="reps"
            className="w-14 px-2 py-2 border border-gray-300 rounded-xl text-sm text-center focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <button
            onClick={handleQuickAdd}
            disabled={addingSet}
            className="flex-1 py-2 bg-sky-500 hover:bg-sky-600 disabled:bg-sky-300 text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-1"
          >
            {addingSet ? <Spinner size="sm" /> : <><Plus className="h-3.5 w-3.5" /> Add Set</>}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Session Page ─────────────────────────────────────────────────────────
export default function SessionPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const sessionId = parseInt(id!);

  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [ending, setEnding] = useState(false);
  const [showSignaturePad, setShowSignaturePad] = useState(false);
  const [showAddExercise, setShowAddExercise] = useState(false);
  const [exerciseName, setExerciseName] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [addingExercise, setAddingExercise] = useState(false);
  const exerciseInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getSession(sessionId)
      .then(setSession)
      .finally(() => setLoading(false));
  }, [sessionId]);

  useEffect(() => {
    const t = setTimeout(() => {
      getExerciseSuggestions(exerciseName).then(setSuggestions);
    }, 150);
    return () => clearTimeout(t);
  }, [exerciseName]);

  const handleAddExercise = async (name: string) => {
    if (!name.trim() || !session) return;
    setAddingExercise(true);
    try {
      const ex = await addExercise(session.id, name.trim());
      setSession(prev => prev ? { ...prev, exercises: [...prev.exercises, ex] } : prev);
      setExerciseName('');
      setSuggestions([]);
      setShowAddExercise(false);
    } finally {
      setAddingExercise(false);
    }
  };

  const handleAddSet = async (exerciseId: number, weight: number, reps: number) => {
    const newSet = await addSet(exerciseId, { weight, reps });
    setSession(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map(ex =>
          ex.id === exerciseId ? { ...ex, sets: [...ex.sets, newSet] } : ex
        ),
      };
    });
  };

  const handleUpdateSet = async (setId: number, data: Partial<SetData>) => {
    const updated = await updateSet(setId, data);
    setSession(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map(ex => ({
          ...ex,
          sets: ex.sets.map(s => s.id === setId ? { ...s, ...updated } : s),
        })),
      };
    });
  };

  const handleDeleteSet = async (setId: number, exerciseId: number) => {
    await deleteSet(setId);
    setSession(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map(ex =>
          ex.id === exerciseId
            ? { ...ex, sets: ex.sets.filter(s => s.id !== setId).map((s, i) => ({ ...s, set_order: i + 1 })) }
            : ex
        ),
      };
    });
  };

  const handleDeleteExercise = async (exerciseId: number) => {
    await deleteExercise(exerciseId);
    setSession(prev => {
      if (!prev) return prev;
      return { ...prev, exercises: prev.exercises.filter(ex => ex.id !== exerciseId) };
    });
  };

  const handleEndSession = async () => {
    if (!session) return;
    setEnding(true);
    try {
      await endSession(session.id);
      // Show signature pad before navigating away
      setShowSignaturePad(true);
    } finally {
      setEnding(false);
    }
  };

  const handleSignatureSave = async (dataUrl: string) => {
    if (!session) return;
    try {
      await saveSignature(session.id, dataUrl);
    } finally {
      navigate('/dashboard');
    }
  };

  const handleSignatureSkip = () => navigate('/dashboard');

  // Track max weight per exercise (for PR detection)
  const maxWeightByExercise: Record<string, number> = {};
  session?.exercises.forEach(ex => {
    const name = ex.exercise_name.toLowerCase();
    const max = Math.max(...ex.sets.map(s => s.weight), 0);
    maxWeightByExercise[name] = max;
  });

  const totalVolume = session?.exercises.reduce((total, ex) =>
    total + ex.sets.reduce((sum, s) => sum + s.weight * s.reps, 0), 0) ?? 0;

  if (loading) {
    return <Layout title="Session"><div className="flex justify-center py-16"><Spinner size="lg" /></div></Layout>;
  }

  if (!session) {
    return <Layout title="Session"><p className="text-center text-gray-500 py-8">Session not found.</p></Layout>;
  }

  const isActive = !session.end_time;

  return (
    <Layout title={`${session.client_name}'s Session`} back="/dashboard">
      {/* Session info bar */}
      <div className="flex items-center justify-between mb-4 text-sm text-gray-500">
        <span>{new Date(session.start_time).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
        <div className="flex items-center gap-3">
          {totalVolume > 0 && (
            <span className="font-medium text-gray-700">{Math.round(totalVolume).toLocaleString()}kg</span>
          )}
          {isActive ? (
            <span className="bg-green-100 text-green-700 text-xs font-semibold px-2 py-1 rounded-full">● Live</span>
          ) : (
            <span className="bg-gray-100 text-gray-600 text-xs font-semibold px-2 py-1 rounded-full">Done</span>
          )}
        </div>
      </div>

      {/* Exercises */}
      <div className="space-y-3 mb-4">
        {session.exercises.map(exercise => (
          <ExerciseBlock
            key={exercise.id}
            exercise={exercise}
            onAddSet={handleAddSet}
            onUpdateSet={handleUpdateSet}
            onDeleteSet={handleDeleteSet}
            onDeleteExercise={handleDeleteExercise}
            maxWeightByExercise={maxWeightByExercise}
          />
        ))}
      </div>

      {/* Add exercise / End session */}
      {isActive && (
        <div className="space-y-3 pb-8">
          {showAddExercise ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
              <div className="relative">
                <input
                  ref={exerciseInputRef}
                  autoFocus
                  placeholder="Exercise name (e.g. Bench Press)"
                  value={exerciseName}
                  onChange={e => setExerciseName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleAddExercise(exerciseName)}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                {suggestions.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-10 overflow-y-auto max-h-64">
                    {suggestions.map(s => (
                      <button
                        key={s}
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => handleAddExercise(s)}
                        className="w-full text-left px-4 py-2.5 text-sm hover:bg-sky-50 text-gray-700 border-b border-gray-50 last:border-0"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => { setShowAddExercise(false); setExerciseName(''); setSuggestions([]); }}
                  className="flex-1 py-2.5 border border-gray-300 text-gray-700 rounded-xl text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleAddExercise(exerciseName)}
                  disabled={addingExercise || !exerciseName.trim()}
                  className="flex-1 py-2.5 bg-sky-500 text-white rounded-xl text-sm font-semibold hover:bg-sky-600 disabled:bg-sky-300 flex items-center justify-center gap-1"
                >
                  {addingExercise ? <Spinner size="sm" /> : 'Add Exercise'}
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowAddExercise(true)}
              className="w-full py-3 border-2 border-dashed border-gray-300 hover:border-sky-400 text-gray-500 hover:text-sky-600 rounded-2xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
            >
              <Plus className="h-4 w-4" /> Add Exercise
            </button>
          )}

          <button
            onClick={handleEndSession}
            disabled={ending}
            className="w-full py-3.5 bg-gray-900 hover:bg-gray-800 disabled:bg-gray-600 text-white font-semibold rounded-2xl transition-colors flex items-center justify-center gap-2"
          >
            {ending ? <Spinner size="sm" /> : <><CheckCircle className="h-4 w-4" /> End Session</>}
          </button>
        </div>
      )}

      {/* Signature pad — shown after "End Session" */}
      {showSignaturePad && session && (
        <SignaturePad
          clientName={session.client_name}
          onSave={handleSignatureSave}
          onSkip={handleSignatureSkip}
        />
      )}
    </Layout>
  );
}
