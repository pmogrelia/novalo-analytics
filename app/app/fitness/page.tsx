'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Spinner } from '@/components/ui/spinner'
import type { Exercise, ExerciseSet, WeeklyStats } from '@/lib/types'

interface Workout {
  id: string
  user_id: string
  date: string
  duration_min: number
  exercises: Exercise[]
  notes?: string | null
}

interface NutritionLog {
  id: string
  user_id: string
  date: string
  calories: number
  protein: number
  carbs?: number | null
  fats?: number | null
}

export default function FitnessPage() {
  const [weeklyStats, setWeeklyStats] = useState<WeeklyStats>({
    workouts_count: 0,
    total_hours: 0,
    avg_steps: 0,
    sleep_score: 0,
    calories_avg: 0,
    protein_avg: 0,
  })
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [nutritionLogs, setNutritionLogs] = useState<NutritionLog[]>([])
  const [loading, setLoading] = useState(true)
  
  // -- Workout form state --
  type ExerciseForm = { name: string; sets: ExerciseSet[] }
  const emptyExercise = (): ExerciseForm => ({ name: '', sets: [{ reps: 0 }] })

  const [isWorkoutDialogOpen, setIsWorkoutDialogOpen] = useState(false)
  const [workoutDuration, setWorkoutDuration] = useState('')
  const [workoutNotes, setWorkoutNotes] = useState('')
  const [exercises, setExercises] = useState<ExerciseForm[]>([emptyExercise()])
  const [isSaving, setIsSaving] = useState(false)
  const [draftRestored, setDraftRestored] = useState(false)
  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  
  const [isNutritionDialogOpen, setIsNutritionDialogOpen] = useState(false)
  const [nutritionCalories, setNutritionCalories] = useState('')
  const [nutritionProtein, setNutritionProtein] = useState('')
  const [nutritionCarbs, setNutritionCarbs] = useState('')
  const [nutritionFats, setNutritionFats] = useState('')
  
  const [activeWorkoutId, setActiveWorkoutId] = useState<string | null>(null)
  const activeWorkout = workouts.find(w => w.id === activeWorkoutId)

  // Fetch data on mount
  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      setLoading(true)
      const [statsRes, workoutsRes, nutritionRes] = await Promise.all([
        fetch('/api/fitness/stats'),
        fetch('/api/fitness/workouts'),
        fetch('/api/fitness/nutrition'),
      ])
      
      const [statsJson, workoutsJson, nutritionJson] = await Promise.all([
        statsRes.json(),
        workoutsRes.json(),
        nutritionRes.json(),
      ])
      
      if (statsJson.data) setWeeklyStats(statsJson.data)
      if (workoutsJson.data) setWorkouts(workoutsJson.data)
      if (nutritionJson.data) setNutritionLogs(nutritionJson.data)
    } catch (err) {
      console.error('Failed to fetch fitness data:', err)
    } finally {
      setLoading(false)
    }
  }

  // -- Draft persistence (localStorage) --
  const DRAFT_KEY = 'novalo_workout_draft'

  const saveDraft = useCallback((dur: string, exs: ExerciseForm[], notes: string) => {
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current)
    draftTimerRef.current = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ duration: dur, exercises: exs, notes, savedAt: Date.now() }))
      } catch { /* quota exceeded -- ignore */ }
    }, 400)
  }, [])

  const loadDraft = useCallback((): { duration: string; exercises: ExerciseForm[]; notes: string } | null => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY)
      if (!raw) return null
      const d = JSON.parse(raw)
      // Discard drafts older than 24h
      if (d.savedAt && Date.now() - d.savedAt > 86_400_000) {
        localStorage.removeItem(DRAFT_KEY)
        return null
      }
      return d
    } catch { return null }
  }, [])

  const clearDraft = useCallback(() => {
    localStorage.removeItem(DRAFT_KEY)
    setDraftRestored(false)
  }, [])

  // Restore draft when dialog opens
  useEffect(() => {
    if (isWorkoutDialogOpen) {
      const draft = loadDraft()
      if (draft && (draft.duration || draft.notes || draft.exercises.some(e => e.name.trim()))) {
        setWorkoutDuration(draft.duration)
        setWorkoutNotes(draft.notes)
        setExercises(draft.exercises)
        setDraftRestored(true)
        // Fade out the indicator after 3s
        const t = setTimeout(() => setDraftRestored(false), 3000)
        return () => clearTimeout(t)
      }
    }
  }, [isWorkoutDialogOpen, loadDraft])

  // Auto-save draft on form changes
  useEffect(() => {
    if (isWorkoutDialogOpen) {
      saveDraft(workoutDuration, exercises, workoutNotes)
    }
  }, [workoutDuration, exercises, workoutNotes, isWorkoutDialogOpen, saveDraft])

  // -- Exercise form helpers --
  const addExercise = () => {
    setExercises(prev => [...prev, emptyExercise()])
  }

  const removeExercise = (index: number) => {
    setExercises(prev => prev.filter((_, i) => i !== index))
  }

  const updateExerciseName = (exIdx: number, name: string) => {
    setExercises(prev => prev.map((ex, i) => i === exIdx ? { ...ex, name } : ex))
  }

  const addSet = (exIdx: number) => {
    setExercises(prev => prev.map((ex, i) => i === exIdx ? { ...ex, sets: [...ex.sets, { reps: 0 }] } : ex))
  }

  const removeSet = (exIdx: number, setIdx: number) => {
    setExercises(prev => prev.map((ex, i) =>
      i === exIdx ? { ...ex, sets: ex.sets.filter((_, si) => si !== setIdx) } : ex
    ))
  }

  const updateSet = (exIdx: number, setIdx: number, field: keyof ExerciseSet, value: number) => {
    setExercises(prev => prev.map((ex, i) =>
      i === exIdx
        ? { ...ex, sets: ex.sets.map((s, si) => si === setIdx ? { ...s, [field]: value } : s) }
        : ex
    ))
  }

  const handleSaveWorkout = async () => {
    const validExercises = exercises.filter(ex => ex.name.trim() && ex.sets.length > 0)
    if (validExercises.length === 0 || !workoutDuration) return
    
    setIsSaving(true)
    
    try {
      const res = await fetch('/api/fitness/workouts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          duration_min: parseInt(workoutDuration),
          exercises: validExercises.map((ex, i) => ({
            id: `ex_${Date.now()}_${i}`,
            name: ex.name,
            sets: ex.sets,
          })),
          notes: workoutNotes || null,
        }),
      })
      
      const json = await res.json()
      
      if (res.ok && json.data) {
        setWorkouts(prev => [json.data, ...prev])
        setIsWorkoutDialogOpen(false)
        resetWorkoutForm()
        clearDraft()
        fetchData()
      }
    } catch (err) {
      console.error('Failed to save workout:', err)
    } finally {
      setIsSaving(false)
    }
  }

  const resetWorkoutForm = () => {
    setWorkoutDuration('')
    setWorkoutNotes('')
    setExercises([emptyExercise()])
  }

  const handleSaveNutrition = async () => {
    if (!nutritionCalories || !nutritionProtein) return
    
    setIsSaving(true)
    
    try {
      const res = await fetch('/api/fitness/nutrition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          calories: parseInt(nutritionCalories),
          protein: parseInt(nutritionProtein),
          carbs: nutritionCarbs ? parseInt(nutritionCarbs) : null,
          fats: nutritionFats ? parseInt(nutritionFats) : null,
        }),
      })
      
      const json = await res.json()
      
      if (res.ok && json.data) {
        setNutritionLogs(prev => [json.data, ...prev])
        setIsNutritionDialogOpen(false)
        setNutritionCalories('')
        setNutritionProtein('')
        setNutritionCarbs('')
        setNutritionFats('')
        // Refresh stats
        fetchData()
      }
    } catch (err) {
      console.error('Failed to save nutrition:', err)
    } finally {
      setIsSaving(false)
    }
  }

  const workoutTemplates = [
    { name: 'Push', exercises: ['Bench Press', 'Shoulder Press', 'Tricep Dips'] },
    { name: 'Pull', exercises: ['Deadlifts', 'Rows', 'Bicep Curls'] },
    { name: 'Legs', exercises: ['Squats', 'Leg Press', 'Lunges'] },
  ]

  const applyTemplate = (template: typeof workoutTemplates[0]) => {
    setExercises(template.exercises.map(name => ({
      name,
      sets: [{ reps: 10 }, { reps: 10 }, { reps: 10 }],
    })))
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Spinner className="h-8 w-8" />
      </div>
    )
  }

  return (
    <div className="px-5 py-6 max-w-lg mx-auto">
      {/* Header */}
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Fitness</h1>
          <p className="text-muted-foreground text-sm mt-0.5">This week</p>
        </div>
        
        <div className="flex items-center gap-2">
          {/* Nutrition */}
          <Dialog open={isNutritionDialogOpen} onOpenChange={setIsNutritionDialogOpen}>
            <DialogTrigger asChild>
              <button
                type="button"
                className="w-10 h-10 rounded-full bg-secondary/80 flex items-center justify-center text-muted-foreground hover:text-foreground transition-sleek"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8.25v-1.5m0 1.5c-1.355 0-2.697.056-4.024.166C6.845 8.51 6 9.473 6 10.608v2.513m6-4.87c1.355 0 2.697.055 4.024.165C17.155 8.51 18 9.473 18 10.608v2.513m-3-4.87v-1.5m-6 1.5v-1.5m12 9.75l-1.5.75a3.354 3.354 0 01-3 0 3.354 3.354 0 00-3 0 3.354 3.354 0 01-3 0 3.354 3.354 0 00-3 0 3.354 3.354 0 01-3 0L3 16.5m15-3.38a48.474 48.474 0 00-6-.37c-2.032 0-4.034.125-6 .37m12 0c.39.049.777.102 1.163.16 1.07.16 1.837 1.094 1.837 2.175v5.17c0 .62-.504 1.124-1.125 1.124H4.125A1.125 1.125 0 013 20.625v-5.17c0-1.08.768-2.014 1.837-2.174A47.78 47.78 0 016 13.12M12.265 3.11a.375.375 0 11-.53 0L12 2.845l.265.265zm-3 0a.375.375 0 11-.53 0L9 2.845l.265.265zm6 0a.375.375 0 11-.53 0L15 2.845l.265.265z" />
                </svg>
              </button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md rounded-2xl border-border/50 bg-card/95 backdrop-blur-xl">
              <DialogHeader>
                <DialogTitle className="text-foreground">Log nutrition</DialogTitle>
                <DialogDescription className="text-muted-foreground">
                  Track today&apos;s intake
                </DialogDescription>
              </DialogHeader>
              
              <div className="space-y-4 py-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="calories" className="text-foreground text-sm font-medium">Calories</Label>
                    <Input
                      id="calories"
                      type="number"
                      placeholder="2000"
                      value={nutritionCalories}
                      onChange={(e) => setNutritionCalories(e.target.value)}
                      className="h-11 bg-secondary/60 border-0 rounded-xl text-[15px]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="protein" className="text-foreground text-sm font-medium">Protein (g)</Label>
                    <Input
                      id="protein"
                      type="number"
                      placeholder="150"
                      value={nutritionProtein}
                      onChange={(e) => setNutritionProtein(e.target.value)}
                      className="h-11 bg-secondary/60 border-0 rounded-xl text-[15px]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="carbs" className="text-foreground text-sm font-medium">Carbs (g)</Label>
                    <Input
                      id="carbs"
                      type="number"
                      placeholder="200"
                      value={nutritionCarbs}
                      onChange={(e) => setNutritionCarbs(e.target.value)}
                      className="h-11 bg-secondary/60 border-0 rounded-xl text-[15px]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="fats" className="text-foreground text-sm font-medium">Fats (g)</Label>
                    <Input
                      id="fats"
                      type="number"
                      placeholder="65"
                      value={nutritionFats}
                      onChange={(e) => setNutritionFats(e.target.value)}
                      className="h-11 bg-secondary/60 border-0 rounded-xl text-[15px]"
                    />
                  </div>
                </div>
              </div>
              
              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => setIsNutritionDialogOpen(false)} className="bg-transparent border-border/60 rounded-xl h-10">
                  Cancel
                </Button>
                <Button
                  onClick={handleSaveNutrition}
                  disabled={!nutritionCalories || !nutritionProtein || isSaving}
                  className="bg-foreground text-background hover:bg-foreground/90 rounded-xl h-10 px-5"
                >
                  {isSaving ? <Spinner className="h-4 w-4" /> : 'Save'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          
          {/* Workout */}
          <Dialog open={isWorkoutDialogOpen} onOpenChange={setIsWorkoutDialogOpen}>
            <DialogTrigger asChild>
              <button
                type="button"
                className="w-10 h-10 rounded-full bg-foreground flex items-center justify-center text-background hover:bg-foreground/90 transition-sleek shadow-lg"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
              </button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md max-h-[85vh] overflow-hidden flex flex-col rounded-2xl border-border/50 bg-card/95 backdrop-blur-xl">
              <DialogHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <DialogTitle className="text-foreground">Log workout</DialogTitle>
                    <DialogDescription className="text-muted-foreground">
                      Record your exercises
                    </DialogDescription>
                  </div>
                  {draftRestored && (
                    <span className="text-xs text-muted-foreground animate-pulse">Draft restored</span>
                  )}
                </div>
              </DialogHeader>
              
              <div className="flex-1 min-h-0 overflow-y-auto pr-4">
                <div className="space-y-5 py-4">
                  {/* Templates */}
                  <div>
                    <Label className="text-foreground text-sm font-medium mb-2.5 block">Quick start</Label>
                    <div className="flex gap-2">
                      {workoutTemplates.map((template) => (
                        <button
                          key={template.name}
                          type="button"
                          onClick={() => applyTemplate(template)}
                          className="px-3.5 py-1.5 text-sm font-medium rounded-full bg-secondary/60 text-foreground hover:bg-secondary transition-sleek"
                        >
                          {template.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  {/* Duration */}
                  <div className="space-y-2">
                    <Label htmlFor="duration" className="text-foreground text-sm font-medium">Duration (min)</Label>
                    <Input
                      id="duration"
                      type="number"
                      placeholder="60"
                      value={workoutDuration}
                      onChange={(e) => setWorkoutDuration(e.target.value)}
                      className="h-11 bg-secondary/60 border-0 rounded-xl text-[15px]"
                    />
                  </div>
                  
                  {/* Exercises */}
                  <div className="space-y-2.5">
                    <Label className="text-foreground text-sm font-medium">Exercises</Label>
                    {exercises.map((exercise, exIdx) => (
                      <div key={exIdx} className="p-3.5 bg-secondary/60 rounded-xl space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <Input
                            placeholder="Exercise name"
                            value={exercise.name}
                            onChange={(e) => updateExerciseName(exIdx, e.target.value)}
                            className="flex-1 h-9 bg-card border-0 rounded-lg text-sm"
                          />
                          {exercises.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeExercise(exIdx)}
                              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive transition-sleek"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          )}
                        </div>
                        {/* Per-set rows */}
                        <div className="space-y-1.5">
                          {exercise.sets.map((set, setIdx) => (
                            <div key={setIdx} className="flex items-center gap-2">
                              <span className="text-[11px] text-muted-foreground w-5 shrink-0 text-right">{setIdx + 1}</span>
                              <Input
                                type="number"
                                placeholder="Reps"
                                value={set.reps || ''}
                                onChange={(e) => updateSet(exIdx, setIdx, 'reps', parseInt(e.target.value) || 0)}
                                className="h-8 bg-card border-0 rounded-lg text-sm flex-1"
                              />
                              <span className="text-[11px] text-muted-foreground">x</span>
                              <Input
                                type="number"
                                placeholder="lbs"
                                value={set.weight || ''}
                                onChange={(e) => updateSet(exIdx, setIdx, 'weight', parseInt(e.target.value) || 0)}
                                className="h-8 bg-card border-0 rounded-lg text-sm flex-1"
                              />
                              {exercise.sets.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeSet(exIdx, setIdx)}
                                  className="w-6 h-6 rounded flex items-center justify-center text-muted-foreground/50 hover:text-destructive transition-sleek shrink-0"
                                >
                                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                  </svg>
                                </button>
                              )}
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() => addSet(exIdx)}
                            className="text-[12px] text-muted-foreground hover:text-foreground transition-sleek pl-7"
                          >
                            + Add set
                          </button>
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={addExercise}
                      className="w-full py-2.5 text-sm font-medium rounded-xl border-2 border-dashed border-border/60 text-muted-foreground hover:border-foreground/20 hover:text-foreground transition-sleek"
                    >
                      Add exercise
                    </button>
                  </div>
                  
                  {/* Notes */}
                  <div className="space-y-2">
                    <Label htmlFor="notes" className="text-foreground text-sm font-medium">Notes (optional)</Label>
                    <Input
                      id="notes"
                      placeholder="How did it go?"
                      value={workoutNotes}
                      onChange={(e) => setWorkoutNotes(e.target.value)}
                      className="h-11 bg-secondary/60 border-0 rounded-xl text-[15px]"
                    />
                  </div>
                </div>
              </div>
              
              <DialogFooter className="pt-4 gap-2">
                <div className="flex items-center gap-2 w-full">
                  {loadDraft() && (
                    <button
                      type="button"
                      onClick={() => { clearDraft(); resetWorkoutForm() }}
                      className="text-xs text-muted-foreground hover:text-foreground transition-sleek mr-auto"
                    >
                      Clear draft
                    </button>
                  )}
                  <div className="flex items-center gap-2 ml-auto">
                    <Button variant="outline" onClick={() => setIsWorkoutDialogOpen(false)} className="bg-transparent border-border/60 rounded-xl h-10">
                      Cancel
                    </Button>
                    <Button
                      onClick={handleSaveWorkout}
                      disabled={!workoutDuration || exercises.every(e => !e.name.trim()) || isSaving}
                      className="bg-foreground text-background hover:bg-foreground/90 rounded-xl h-10 px-5"
                    >
                      {isSaving ? <Spinner className="h-4 w-4" /> : 'Save'}
                    </Button>
                  </div>
                </div>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </header>

      {/* Stats Grid */}
      <section className="mb-6">
        <div className="grid grid-cols-2 gap-2.5">
          <div className="card-sleek rounded-2xl p-4">
            <div className="w-8 h-8 rounded-lg bg-[#FF6B6B]/10 flex items-center justify-center mb-2.5">
              <svg className="w-4 h-4 text-[#FF6B6B]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
              </svg>
            </div>
            <p className="text-2xl font-semibold text-foreground tracking-tight">{weeklyStats.workouts_count}</p>
            <p className="text-[13px] text-muted-foreground mt-0.5">Workouts</p>
          </div>
          
          <div className="card-sleek rounded-2xl p-4">
            <div className="w-8 h-8 rounded-lg bg-[#3B82F6]/10 flex items-center justify-center mb-2.5">
              <svg className="w-4 h-4 text-[#3B82F6]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-2xl font-semibold text-foreground tracking-tight">{weeklyStats.total_hours}</p>
            <p className="text-[13px] text-muted-foreground mt-0.5">Hours</p>
          </div>
          
          <div className="card-sleek rounded-2xl p-4">
            <div className="w-8 h-8 rounded-lg bg-[#16A34A]/10 flex items-center justify-center mb-2.5">
              <svg className="w-4 h-4 text-[#16A34A]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.362 5.214A8.252 8.252 0 0112 21 8.25 8.25 0 016.038 7.048 8.287 8.287 0 009 9.6a8.983 8.983 0 013.361-6.867 8.21 8.21 0 003 2.48z" />
              </svg>
            </div>
            <p className="text-2xl font-semibold text-foreground tracking-tight">{weeklyStats.avg_steps.toLocaleString()}</p>
            <p className="text-[13px] text-muted-foreground mt-0.5">Avg steps</p>
          </div>
          
          <div className="card-sleek rounded-2xl p-4">
            <div className="w-8 h-8 rounded-lg bg-[#8B5CF6]/10 flex items-center justify-center mb-2.5">
              <svg className="w-4 h-4 text-[#8B5CF6]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" />
              </svg>
            </div>
            <p className="text-2xl font-semibold text-foreground tracking-tight">{weeklyStats.sleep_score}</p>
            <p className="text-[13px] text-muted-foreground mt-0.5">Sleep score</p>
          </div>
        </div>
      </section>

      {/* Recent Workouts */}
      <section className="mb-6">
        <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Recent workouts
        </h2>
        {workouts.length === 0 ? (
          <div className="card-sleek rounded-2xl p-6 text-center">
            <p className="text-muted-foreground text-sm">No workouts yet</p>
            <Button onClick={() => setIsWorkoutDialogOpen(true)} variant="outline" className="mt-3 rounded-xl">
              Log your first workout
            </Button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {workouts.slice(0, 4).map((workout) => (
              <button
                key={workout.id}
                type="button"
                onClick={() => setActiveWorkoutId(workout.id)}
                className="w-full text-left card-sleek rounded-2xl p-4 transition-sleek"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-foreground text-[15px]">
                      {new Date(workout.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                    </p>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      {workout.exercises.length} exercises
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">{workout.duration_min} min</span>
                    <svg className="w-4 h-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                    </svg>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Recent Nutrition */}
      <section>
        <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Nutrition
        </h2>
        {nutritionLogs.length === 0 ? (
          <div className="card-sleek rounded-2xl p-6 text-center">
            <p className="text-muted-foreground text-sm">No nutrition logs yet</p>
            <Button onClick={() => setIsNutritionDialogOpen(true)} variant="outline" className="mt-3 rounded-xl">
              Log today&apos;s nutrition
            </Button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {nutritionLogs.slice(0, 3).map((log) => (
              <div key={log.id} className="card-sleek rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="font-medium text-foreground text-[15px]">
                    {new Date(log.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                  </p>
                  <span className="text-sm font-semibold text-foreground">{log.calories} cal</span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="text-center">
                    <p className="text-lg font-semibold text-foreground">{log.protein}g</p>
                    <p className="text-[11px] text-muted-foreground">Protein</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-semibold text-foreground">{log.carbs || '-'}g</p>
                    <p className="text-[11px] text-muted-foreground">Carbs</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-semibold text-foreground">{log.fats || '-'}g</p>
                    <p className="text-[11px] text-muted-foreground">Fats</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Workout Detail Sheet */}
      <Sheet open={!!activeWorkoutId} onOpenChange={(open) => !open && setActiveWorkoutId(null)}>
        <SheetContent side="bottom" className="h-[80vh] rounded-t-[2rem] border-t border-border/50 bg-background/95 backdrop-blur-xl">
          <SheetHeader className="pb-4 border-b border-border/50">
            <SheetTitle className="text-foreground text-left text-lg">
              {activeWorkout && new Date(activeWorkout.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </SheetTitle>
            <p className="text-sm text-muted-foreground">
              {activeWorkout?.duration_min} minutes
            </p>
          </SheetHeader>
          
          <ScrollArea className="h-[calc(80vh-120px)] py-6">
            <div className="space-y-4 pr-4">
              {activeWorkout?.exercises.map((exercise, i) => (
                <div key={exercise.id} className="card-sleek rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-medium text-foreground">{exercise.name}</h3>
                    <span className="text-sm text-muted-foreground">#{i + 1}</span>
                  </div>
                  <div className="space-y-1">
                    {exercise.sets.map((set, si) => (
                      <div key={si} className="flex items-center gap-3 text-sm text-muted-foreground">
                        <span className="text-[11px] w-5 text-right opacity-60">S{si + 1}</span>
                        <span>{set.reps} reps</span>
                        {set.weight != null && set.weight > 0 && <span>{set.weight} lbs</span>}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              
              {activeWorkout?.notes && (
                <div className="pt-4 border-t border-border/50">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Notes</p>
                  <p className="text-sm text-foreground leading-relaxed">{activeWorkout.notes}</p>
                </div>
              )}
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </div>
  )
}
