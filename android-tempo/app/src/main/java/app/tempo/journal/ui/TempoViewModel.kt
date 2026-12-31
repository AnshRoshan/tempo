package app.tempo.journal.ui

import app.tempo.journal.BuildConfig
import android.app.Application
import androidx.lifecycle.AndroidViewModel
import java.io.File
import app.tempo.journal.data.AnnualDay
import app.tempo.journal.data.AnnualGoal
import app.tempo.journal.data.AnnualJournal
import app.tempo.journal.data.AnnualTask
import app.tempo.journal.data.LocalWorkspace
import app.tempo.journal.data.LocalWorkspaceStore
import app.tempo.journal.data.clampTo2027
import androidx.lifecycle.viewModelScope
import app.tempo.journal.data.CustomExercise
import app.tempo.journal.data.DayLog
import app.tempo.journal.data.TempoRepository
import app.tempo.journal.data.TempoTab
import app.tempo.journal.data.TrainingProfile
import app.tempo.journal.data.UserInfo
import app.tempo.journal.data.activePlanDay
import app.tempo.journal.data.newId
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.time.LocalDate

enum class TempoAppearance(val label: String) { Light("Light"), Graphite("Graphite"), Amoled("AMOLED") }

data class TempoUiState(
    val user: UserInfo? = null,
    val authLoading: Boolean = false,
    val syncStatus: String = if (BuildConfig.CLOUD_ENABLED) "Local mode" else "Offline preview",
    val theme: TempoAppearance = TempoAppearance.Light,
    val darkTheme: Boolean = false,
    val tab: TempoTab = TempoTab.Today,
    val profiles: List<TrainingProfile> = listOf(TrainingProfile(id = "home")),
    val activeProfileId: String = "home",
    val pickedDate: LocalDate = LocalDate.now(),
    val annual: Map<String, AnnualJournal> = emptyMap(),
    val annualDate: LocalDate = clampTo2027(LocalDate.now()),
    val storageWarning: String? = null,
    val message: String? = null
) {
    val activeProfile: TrainingProfile
        get() = profiles.firstOrNull { it.id == activeProfileId } ?: profiles.first()

    val currentLog: DayLog
        get() = activeProfile.logs[pickedDate.toString()] ?: DayLog(dateKey = pickedDate.toString())
}

class TempoViewModel(application: Application) : AndroidViewModel(application) {
    private val repo by lazy { TempoRepository() }

    private val localStore = LocalWorkspaceStore(File(application.filesDir, "tempo-workspace-v1.json"))
    private var localWritable = true
    private fun initialState(): TempoUiState {
        val base = TempoUiState(user = if (BuildConfig.CLOUD_ENABLED) repo.currentUserInfo() else null)
        if (BuildConfig.CLOUD_ENABLED) return base
        return try {
            val saved = localStore.read() ?: return base
            val appearance = TempoAppearance.valueOf(saved.appearance)
            val active = saved.profiles.first { it.id == saved.activeProfileId }
            base.copy(profiles = saved.profiles, activeProfileId = saved.activeProfileId, annual = saved.annual,
                theme = appearance, darkTheme = appearance != TempoAppearance.Light, pickedDate = activePlanDay(active))
        } catch (_: Exception) {
            localWritable = false
            base.copy(storageWarning = "Existing local data could not be opened. It has been left untouched; changes are session-only.")
        }
    }
    private val _state = MutableStateFlow(initialState())

    /** Local writes happen before success messages are shown; AtomicFile preserves the old data on failure. */
    private fun persistLocal() {
        if (BuildConfig.CLOUD_ENABLED) return
        if (!localWritable) {
            _state.update { it.copy(message = "Session only; existing local data protected") }
            return
        }
        val current = _state.value
        try {
            localStore.write(LocalWorkspace(
                profiles = current.profiles,
                activeProfileId = current.activeProfileId,
                appearance = current.theme.name,
                annual = current.annual
            ))
            if (current.storageWarning != null) _state.update { it.copy(storageWarning = null) }
        } catch (_: Exception) {
            _state.update { it.copy(storageWarning = "Could not save new edits to this device. Previous saved data is retained.", message = "Not saved to device") }
        }
    }
    val state: StateFlow<TempoUiState> = _state.asStateFlow()

    init {
        if (_state.value.user != null) {
            loadCloudWorkspace(_state.value.user!!)
        }
    }

    fun selectTab(tab: TempoTab) = _state.update { it.copy(tab = tab) }

    fun stepDay(delta: Long) = _state.update { s ->
        val start = LocalDate.parse(s.activeProfile.start)
        val end = start.plusDays(89)
        val next = s.pickedDate.plusDays(delta).coerceIn(start, end)
        s.copy(pickedDate = next)
    }

    fun selectDay(date: LocalDate) = _state.update { it.copy(pickedDate = date) }

    fun setAppearance(theme: TempoAppearance) {
        val nextDark = theme != TempoAppearance.Light
        _state.update { it.copy(darkTheme = nextDark, theme = theme) }
        persistLocal()
        val uid = _state.value.user?.uid ?: return
        viewModelScope.launch { runCatching { repo.savePreferences(uid, darkTheme = nextDark) } }
    }

    fun clearMessage() = _state.update { it.copy(message = null) }

    fun onGoogleIdToken(idToken: String) {
        if (!BuildConfig.CLOUD_ENABLED) return
        viewModelScope.launch {
            _state.update { it.copy(authLoading = true) }
            runCatching { repo.signInWithGoogleIdToken(idToken) }
                .onSuccess { user ->
                    _state.update { it.copy(user = user, authLoading = false, syncStatus = "Syncing…") }
                    loadCloudWorkspace(user)
                }
                .onFailure { err ->
                    _state.update {
                        it.copy(authLoading = false, message = err.localizedMessage ?: "Sign-in failed")
                    }
                }
        }
    }

    fun signOut() {
        if (!BuildConfig.CLOUD_ENABLED) return
        repo.signOut()
        _state.update {
            it.copy(
                user = null,
                syncStatus = "Local mode",
                profiles = listOf(TrainingProfile(id = "home")),
                activeProfileId = "home",
                pickedDate = LocalDate.now(),
                message = "Signed out"
            )
        }
    }

    private fun loadCloudWorkspace(user: UserInfo) {
        viewModelScope.launch {
            runCatching {
                repo.upsertUserAccount(user, _state.value.darkTheme, _state.value.activeProfileId)
                repo.fetchWorkspace(user.uid)
            }.onSuccess { cloud ->
                val list = cloud.profiles.ifEmpty {
                    val starter = TrainingProfile(
                        id = newId("p"),
                        name = user.displayName.substringBefore(" ").ifEmpty { "My" } + "'s plan"
                    )
                    runCatching { repo.saveProfile(user.uid, starter, isCreate = true) }
                    listOf(starter)
                }
                val activeId = list.firstOrNull { it.id == cloud.activeProfileId }?.id ?: list.first().id
                val active = list.first { it.id == activeId }
                _state.update {
                    it.copy(
                        darkTheme = cloud.darkTheme ?: it.darkTheme,
                        theme = if (cloud.darkTheme == null) it.theme else if (cloud.darkTheme) TempoAppearance.Graphite else TempoAppearance.Light,
                        profiles = list,
                        activeProfileId = activeId,
                        pickedDate = activePlanDay(active),
                        syncStatus = "Synced"
                    )
                }
            }.onFailure {
                _state.update { it.copy(syncStatus = "Offline cache") }
            }
        }
    }

    fun selectProfile(profileId: String) {
        val prof = _state.value.profiles.firstOrNull { it.id == profileId } ?: return
        _state.update {
            it.copy(
                activeProfileId = profileId,
                pickedDate = activePlanDay(prof),
                tab = TempoTab.Today
            )
        }
        persistLocal()
        val uid = _state.value.user?.uid ?: return
        viewModelScope.launch { runCatching { repo.savePreferences(uid, activeProfileId = profileId) } }
    }

    fun saveProfile(profile: TrainingProfile, isCreate: Boolean) {
        _state.update { s ->
            val updatedList = if (isCreate) s.profiles + profile else s.profiles.map {
                if (it.id == profile.id) profile.copy(logs = it.logs, customExercises = it.customExercises) else it
            }
            s.copy(
                profiles = updatedList,
                activeProfileId = profile.id,
                pickedDate = activePlanDay(profile),
                message = if (isCreate) "Dashboard created" else "Profile saved"
            )
        }
        persistLocal()
        val uid = _state.value.user?.uid ?: return
        viewModelScope.launch {
            runCatching {
                repo.saveProfile(uid, profile, isCreate)
                if (isCreate) repo.savePreferences(uid, activeProfileId = profile.id)
            }
        }
    }

    fun saveSet(exerciseKey: String, setIndex: Int, reps: Int) {
        updateCurrentLog("Set saved") { log ->
            val next = log.sets.toMutableMap()
            val arr = (next[exerciseKey] ?: emptyList()).toMutableList()
            while (arr.size <= setIndex) arr.add(0)
            arr[setIndex] = reps.coerceIn(0, 99)
            while (arr.isNotEmpty() && arr.last() == 0) arr.removeAt(arr.lastIndex)
            if (arr.isEmpty()) next.remove(exerciseKey) else next[exerciseKey] = arr
            log.copy(sets = next)
        }
    }

    fun adjustBreaks(delta: Int) {
        updateCurrentLog("Desk breaks updated") { log ->
            log.copy(breaks = (log.breaks + delta).coerceIn(0, 60))
        }
    }

    fun toggleHabit(habit: String, checked: Boolean) {
        updateCurrentLog("Habit updated") { log ->
            val next = log.habits.toMutableMap()
            next[habit] = checked
            log.copy(habits = next)
        }
    }

    fun saveCheckin(status: String, energy: String, mins: String, walk: String, notes: String, weight: String, waist: String) {
        updateCurrentLog("Check-in saved") { log ->
            log.copy(
                status = status,
                energy = energy,
                mins = mins,
                walk = walk,
                notes = notes,
                weight = weight,
                waist = waist
            )
        }
    }

    fun saveCustomExercise(exercise: CustomExercise, isCreate: Boolean) {
        val prof = _state.value.activeProfile
        val nextList = if (isCreate) prof.customExercises + exercise else prof.customExercises.map {
            if (it.id == exercise.id) exercise else it
        }
        _state.update { s ->
            s.copy(
                profiles = s.profiles.map { if (it.id == prof.id) it.copy(customExercises = nextList) else it },
                message = if (isCreate) "Exercise added" else "Exercise updated"
            )
        }
        persistLocal()
        val uid = _state.value.user?.uid ?: return
        viewModelScope.launch { runCatching { repo.saveExercise(uid, prof.id, exercise, isCreate) } }
    }

    fun deleteCustomExercise(exId: String) {
        val prof = _state.value.activeProfile
        _state.update { s ->
            s.copy(
                profiles = s.profiles.map {
                    if (it.id == prof.id) it.copy(customExercises = it.customExercises.filterNot { e -> e.id == exId }) else it
                },
                message = "Exercise removed"
            )
        }
        persistLocal()
        val uid = _state.value.user?.uid ?: return
        viewModelScope.launch { runCatching { repo.deleteExercise(uid, prof.id, exId) } }
    }

    private fun updateCurrentLog(toast: String, transform: (DayLog) -> DayLog) {
        val s = _state.value
        val prof = s.activeProfile
        val updated = transform(s.currentLog)
        _state.update { state ->
            state.copy(
                profiles = state.profiles.map {
                    if (it.id == prof.id) it.copy(logs = it.logs + (updated.dateKey to updated)) else it
                },
                message = toast
            )
        }
        persistLocal()
        val uid = s.user?.uid ?: return
        viewModelScope.launch {
            runCatching { repo.saveDayLog(uid, prof.id, updated) }
                .onSuccess { _state.update { it.copy(syncStatus = "Synced") } }
                .onFailure { _state.update { it.copy(syncStatus = "Saved offline") } }
        }
    }
    fun selectAnnualDay(date: LocalDate) = _state.update { it.copy(annualDate = clampTo2027(date)) }

    private fun updateAnnual(transform: (AnnualJournal) -> AnnualJournal) {
        if (BuildConfig.CLOUD_ENABLED) return
        _state.update { state ->
            val id = state.activeProfileId
            state.copy(annual = state.annual + (id to transform(state.annual[id] ?: AnnualJournal())))
        }
        persistLocal()
    }

    fun addAnnualTask(title: String) {
        val clean = title.trim().take(120)
        if (clean.isBlank()) return
        val date = _state.value.annualDate.toString()
        updateAnnual { journal ->
            val day = journal.days[date] ?: AnnualDay()
            if (day.tasks.size >= 24) journal else journal.copy(days = journal.days + (date to day.copy(tasks = day.tasks + AnnualTask(title = clean))))
        }
    }

    fun toggleAnnualTask(taskId: String, done: Boolean) {
        val date = _state.value.annualDate
        if (date.isAfter(LocalDate.now()) && done) return
        val key = date.toString()
        updateAnnual { journal ->
            val day = journal.days[key] ?: return@updateAnnual journal
            journal.copy(days = journal.days + (key to day.copy(tasks = day.tasks.map { if (it.id == taskId) it.copy(done = done) else it })))
        }
    }

    fun saveAnnualNote(note: String) {
        val key = _state.value.annualDate.toString()
        updateAnnual { journal ->
            val day = journal.days[key] ?: AnnualDay()
            journal.copy(days = journal.days + (key to day.copy(note = note.take(1000))))
        }
    }

    fun addAnnualGoal(title: String) {
        val clean = title.trim().take(120)
        if (clean.isBlank()) return
        val date = _state.value.annualDate.toString()
        updateAnnual { journal -> if (journal.goals.size >= 60) journal else journal.copy(goals = journal.goals + AnnualGoal(title = clean, due = date)) }
    }

    fun toggleAnnualGoal(id: String, done: Boolean) {
        updateAnnual { journal -> journal.copy(goals = journal.goals.map { if (it.id == id) it.copy(done = done) else it }) }
    }

    fun deleteAnnualGoal(id: String) {
        updateAnnual { journal -> journal.copy(goals = journal.goals.filterNot { it.id == id }) }
    }

    fun deleteAnnualTask(id: String) {
        val key = _state.value.annualDate.toString()
        updateAnnual { journal ->
            val day = journal.days[key] ?: return@updateAnnual journal
            journal.copy(days = journal.days + (key to day.copy(tasks = day.tasks.filterNot { it.id == id })))
        }
    }

    fun toggleAnnualHabit(habit: String, checked: Boolean) {
        if (BuildConfig.CLOUD_ENABLED) return
        val date = _state.value.annualDate
        if (date.isAfter(LocalDate.now()) && checked) return
        val key = date.toString()
        _state.update { state ->
            val profile = state.activeProfile
            if (habit !in profile.habits) return@update state
            val log = profile.logs[key] ?: DayLog(dateKey = key)
            val changed = log.copy(habits = log.habits + (habit to checked))
            state.copy(profiles = state.profiles.map { if (it.id == profile.id) it.copy(logs = it.logs + (key to changed)) else it })
        }
        persistLocal()
    }

}
