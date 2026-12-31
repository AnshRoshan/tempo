package app.tempo.journal.data

import kotlinx.serialization.Serializable
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.UUID
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

enum class TempoTab(val label: String) {
    Today("Today"),
    Plan("Plan"),
    Progress("Progress"),
    Guide("Guide"),
    Profile("Account")
}

data class CoreExercise(
    val key: String,
    val name: String,
    val tip: String,
    val perSide: Boolean = false
)

@Serializable
data class CustomExercise(
    val id: String = newId("ex"),
    val name: String,
    val tip: String = "",
    val sets: Int = 1,
    val repsRange: String = "6–10",
    val perSide: Boolean = false
)

@Serializable
data class DayLog(
    val dateKey: String,
    val sets: Map<String, List<Int>> = emptyMap(),
    val mins: String = "",
    val walk: String = "",
    val breaks: Int = 0,
    val energy: String = "",
    val status: String = "",
    val notes: String = "",
    val weight: String = "",
    val waist: String = "",
    val habits: Map<String, Boolean> = emptyMap()
) {
    val totalSets: Int get() = sets.values.sumOf { arr -> arr.count { it > 0 } }
    val activeMinutes: Int get() = (mins.toIntOrNull() ?: 0) + (walk.toIntOrNull() ?: 0)
    val isMeaningful: Boolean
        get() = status.isNotBlank() ||
            mins.isNotBlank() ||
            walk.isNotBlank() ||
            breaks > 0 ||
            energy.isNotBlank() ||
            notes.isNotBlank() ||
            weight.isNotBlank() ||
            waist.isNotBlank() ||
            totalSets > 0 ||
            habits.values.any { it }
}

@Serializable
data class TrainingProfile(
    val id: String = newId("p"),
    val name: String = "My 90-day plan",
    val start: String = LocalDate.now().toString(),
    val age: String = "",
    val weight: String = "",
    val height: String = "",
    val goal: String = "consistency", // consistency | strength | walking
    val level: String = "returning",  // returning | starting | some
    val routine: String = "strength", // strength | walking | custom
    val safety: String = "unscreened", // unscreened | none | flag | unsure
    val pair: String = "1,5",         // 1,5 | 2,6 | 3,0 | 1,3,5 | 2,4,6
    val third: Boolean = false,
    val workStart: String = "09:00",
    val workEnd: String = "17:30",
    val mob: String = "13:00",
    val train: String = "18:00",
    val walking: Int = 10,
    val study: Boolean = false,
    val gate: Boolean = false,
    val habits: List<String> = listOf("Take a short walk", "Break up sitting"),
    val customExercises: List<CustomExercise> = emptyList(),
    val logs: Map<String, DayLog> = emptyMap()
)

data class DayPlanInfo(
    val dayIndex: Int,
    val phaseIndex: Int,
    val kind: String, // strength | walk | hold | protected
    val sets: Int,
    val range: String,
    val walking: Int,
    val mins: Int,
    val title: String
)

data class PhaseInfo(val num: String, val title: String, val range: String, val body: String)

data class UserInfo(
    val uid: String,
    val displayName: String,
    val email: String
)

val PHASES = listOf(
    PhaseInfo("01", "Foundation", "Days 1–14", "One easy set of 5–8, twice a week. Keep several repetitions in reserve. Learn the movement before adding volume."),
    PhaseInfo("02", "Find a rhythm", "Days 15–42", "If the first fortnight was comfortable, try 1–2 sets of 6–10. An optional third nonconsecutive session is available in Profile."),
    PhaseInfo("03", "Build capacity", "Days 43–70", "When recovered, work toward 2 sets of 6–12. Change one thing at a time: a repetition, a set, or walking time."),
    PhaseInfo("04", "Stay consistent", "Days 71–90", "Repeat a comfortable dose, or try 2–3 sets of 6–12 if well recovered. No test day, catch-up workouts or gym required.")
)

val CORE_EXERCISES = listOf(
    CoreExercise("squat", "Chair squat", "Sit back toward a sturdy chair or do a shallow squat. Keep knees tracking comfortably over feet."),
    CoreExercise("pushup", "Wall press-up", "Hands on a solid wall at chest height. Keep a straight line, bend elbows and gently press away."),
    CoreExercise("bridge", "Glute bridge", "Lie on your back, feet flat. Lift your hips gently without arching your lower back."),
    CoreExercise("back", "Prone W / shoulder squeeze", "Lie face-down and draw elbows into a W, or stand and gently draw shoulder blades together."),
    CoreExercise("birddog", "Bird dog", "Start on hands and knees. Reach opposite arm and leg without twisting. Do listed reps per side.", perSide = true),
    CoreExercise("calf", "Calf raise", "Hold a wall lightly if needed. Rise onto your toes, pause, then lower slowly.")
)

fun newId(prefix: String): String =
    "$prefix-${UUID.randomUUID().toString().replace("-", "").take(16)}"

fun parseLocalDate(key: String): LocalDate =
    runCatching { LocalDate.parse(key) }.getOrElse { LocalDate.now() }

fun activePlanDay(profile: TrainingProfile, today: LocalDate = LocalDate.now()): LocalDate {
    val start = parseLocalDate(profile.start)
    val end = start.plusDays(89)
    return when {
        today.isBefore(start) -> start
        today.isAfter(end) -> end
        else -> today
    }
}

fun phaseOfDay(dayIndex: Int): Int = when {
    dayIndex <= 14 -> 0
    dayIndex <= 42 -> 1
    dayIndex <= 70 -> 2
    else -> 3
}

/** Converts Java DayOfWeek (Mon=1..Sun=7) to JS getDay() convention (Sun=0..Sat=6). */
private fun jsDayOfWeek(date: LocalDate): Int = date.dayOfWeek.value % 7

fun computeDayPlan(date: LocalDate, profile: TrainingProfile): DayPlanInfo {
    val start = parseLocalDate(profile.start)
    val dayIndex = (ChronoUnit.DAYS.between(start, date).toInt() + 1).coerceIn(1, 90)
    val phaseIndex = phaseOfDay(dayIndex)
    val wd = jsDayOfWeek(date)
    val scheduled = profile.pair.split(",").mapNotNull { it.trim().toIntOrNull() }
    val extraDay = when (profile.pair) {
        "1,5" -> 3
        "2,6" -> 4
        "3,0" -> 5
        else -> -1
    }

    val kind = when {
        profile.gate && date.toString() == "2027-02-07" -> "protected"
        profile.safety == "flag" || profile.safety == "unsure" -> "hold"
        profile.routine == "walking" || profile.goal == "walking" -> "walk"
        scheduled.contains(wd) || (dayIndex > 14 && profile.third && extraDay != -1 && wd == extraDay) -> "strength"
        else -> "walk"
    }

    val sets = listOf(1, 1, 2, 2)[phaseIndex]
    val range = listOf("5–8", "6–10", "6–12", "6–12")[phaseIndex]
    val walking = min(30, profile.walking + (if (profile.level == "some") 2 else 0) + phaseIndex * 2)
    val mins = when (kind) {
        "strength" -> listOf(15, 18, 20, 22)[phaseIndex]
        "walk" -> walking
        else -> 0
    }
    val title = when (kind) {
        "strength" -> if (profile.routine == "custom") "Custom training" else "Foundation strength"
        "walk" -> "Walk & reset"
        "hold" -> "Recovery check-in"
        else -> "Protected rest day"
    }

    return DayPlanInfo(dayIndex, phaseIndex, kind, sets, range, walking, mins, title)
}

fun proteinRange(weightKg: String): Pair<Int, Int>? {
    val w = weightKg.toDoubleOrNull() ?: return null
    if (w < 25.0 || w > 350.0) return null
    return (w * 1.2).roundToInt() to (w * 1.6).roundToInt()
}

fun inPlanRange(date: LocalDate, profile: TrainingProfile): Boolean {
    val start = parseLocalDate(profile.start)
    return !date.isBefore(start) && !date.isAfter(start.plusDays(89))
}

fun meaningfulEntries(profile: TrainingProfile): List<Pair<String, DayLog>> =
    profile.logs.entries
        .filter { (k, log) -> inPlanRange(parseLocalDate(k), profile) && log.isMeaningful }
        .sortedBy { it.key }
        .map { it.key to it.value }

fun safeInt(s: String, minVal: Int, maxVal: Int): String {
    val v = s.toDoubleOrNull() ?: return ""
    return max(minVal.toDouble(), min(maxVal.toDouble(), v)).toString().removeSuffix(".0")
}
