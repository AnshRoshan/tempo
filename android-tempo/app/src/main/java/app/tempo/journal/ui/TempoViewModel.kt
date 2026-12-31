package app.tempo.journal.ui

import app.tempo.journal.BuildConfig
import androidx.lifecycle.ViewModel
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
    val message: String? = null
) {
    val activeProfile: TrainingProfile
        get() = profiles.firstOrNull { it.id == activeProfileId } ?: profiles.first()

    val currentLog: DayLog
        get() = activeProfile.logs[pickedDate.toString()] ?: DayLog(dateKey = pickedDate.toString())
}

class TempoViewModel : ViewModel() {
    private val repo by lazy { TempoRepository() }

    private val _state = MutableStateFlow(TempoUiState(user = if (BuildConfig.CLOUD_ENABLED) repo.currentUserInfo() else null))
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
        val uid = s.user?.uid ?: return
        viewModelScope.launch {
            runCatching { repo.saveDayLog(uid, prof.id, updated) }
                .onSuccess { _state.update { it.copy(syncStatus = "Synced") } }
                .onFailure { _state.update { it.copy(syncStatus = "Saved offline") } }
        }
    }
}
