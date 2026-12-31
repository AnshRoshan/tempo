package app.tempo.journal.ui

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialException
import app.tempo.journal.BuildConfig
import app.tempo.journal.R
import app.tempo.journal.data.*
import app.tempo.journal.ui.theme.TempoLime
import app.tempo.journal.ui.theme.TempoLimeInk
import app.tempo.journal.ui.theme.TempoNavy
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.format.DateTimeFormatter

private val DayFmt = DateTimeFormatter.ofPattern("EEE d MMM")

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TempoApp(
    state: TempoUiState,
    vm: TempoViewModel,
    activity: Activity
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }

    var showTrainingPlan by rememberSaveable { mutableStateOf(false) }
    var setTarget by remember { mutableStateOf<Triple<String, Int, String>?>(null) }
    var editingExercise by remember { mutableStateOf<Pair<CustomExercise?, Boolean>?>(null) }
    var editingProfile by remember { mutableStateOf<Pair<TrainingProfile, Boolean>?>(null) }

    LaunchedEffect(state.message) {
        state.message?.let {
            snackbar.showSnackbar(it)
            vm.clearMessage()
        }
    }

    fun launchGoogleSignIn() {
        if (!BuildConfig.CLOUD_ENABLED) return
        scope.launch {
            try {
                val cm = CredentialManager.create(activity)
                val option = GetGoogleIdOption.Builder()
                    .setFilterByAuthorizedAccounts(false)
                    .setServerClientId(activity.getString(R.string.default_web_client_id))
                    .build()
                val req = GetCredentialRequest.Builder().addCredentialOption(option).build()
                val resp = cm.getCredential(activity, req)
                val cred = GoogleIdTokenCredential.createFrom(resp.credential.data)
                vm.onGoogleIdToken(cred.idToken)
            } catch (e: GetCredentialException) {
                Toast.makeText(context, "Google Sign-In cancelled or unavailable.", Toast.LENGTH_SHORT).show()
            }
        }
    }

    Scaffold(
        snackbarHost = { SnackbarHost(snackbar) },
        topBar = {
            TopAppBar(
                title = {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Box(
                            modifier = Modifier
                                .size(30.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .background(TempoLime),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("T", fontWeight = FontWeight.ExtraBold, color = TempoLimeInk)
                        }
                        Text(if (BuildConfig.CLOUD_ENABLED) "Tempo" else "Tempo Preview", fontWeight = FontWeight.ExtraBold)
                    }
                },
                actions = {
                    var expanded by remember { mutableStateOf(false) }
                    Box {
                        TextButton(onClick = { expanded = true }) {
                            Text(state.theme.label)
                            Icon(Icons.Outlined.ArrowDropDown, contentDescription = "Appearance")
                        }
                        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
                            TempoAppearance.entries.forEach { mode ->
                                DropdownMenuItem(text = { Text(mode.label) }, onClick = { vm.setAppearance(mode); expanded = false })
                            }
                        }
                    }
                }
            )
        },
        bottomBar = {
            NavigationBar {
                TempoTab.entries.forEach { tab ->
                    val icon = when (tab) {
                        TempoTab.Today -> Icons.Outlined.Dashboard
                        TempoTab.Plan -> Icons.Outlined.CalendarMonth
                        TempoTab.Progress -> Icons.Outlined.ShowChart
                        TempoTab.Guide -> Icons.Outlined.MenuBook
                        TempoTab.Profile -> Icons.Outlined.Person
                    }
                    NavigationBarItem(
                        selected = state.tab == tab,
                        onClick = { vm.selectTab(tab) },
                        icon = { Icon(icon, contentDescription = tab.label) },
                        label = { Text(tab.label) }
                    )
                }
            }
        }
    ) { padding ->
        Column(modifier = Modifier.fillMaxSize().padding(padding)) {
            state.storageWarning?.let { warning ->
                Surface(color = MaterialTheme.colorScheme.errorContainer, modifier = Modifier.fillMaxWidth()) {
                    Text(warning, modifier = Modifier.padding(12.dp), color = MaterialTheme.colorScheme.onErrorContainer)
                }
            }
            Box(modifier = Modifier.weight(1f)) {
            when (state.tab) {
                TempoTab.Today -> TodayScreen(
                    state = state,
                    onStepDay = vm::stepDay,
                    onOpenSet = { key, idx, name -> setTarget = Triple(key, idx, name) },
                    onAdjustBreaks = vm::adjustBreaks,
                    onToggleHabit = vm::toggleHabit,
                    onSaveCheckin = vm::saveCheckin,
                    onAddExercise = { editingExercise = null to true }
                )
                TempoTab.Plan -> Column(Modifier.fillMaxSize()) {
                    if (!BuildConfig.CLOUD_ENABLED) {
                        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            FilterChip(modifier = Modifier.weight(1f), selected = !showTrainingPlan, onClick = { showTrainingPlan = false }, label = { Text("2027 calendar") })
                            FilterChip(modifier = Modifier.weight(1f), selected = showTrainingPlan, onClick = { showTrainingPlan = true }, label = { Text("90-day training") })
                        }
                    }
                    Box(Modifier.weight(1f)) {
                        if (!BuildConfig.CLOUD_ENABLED && !showTrainingPlan) AnnualPlanScreen(state, vm)
                        else PlanScreen(
                            state = state,
                            onOpenDay = { date ->
                                vm.selectDay(date)
                                vm.selectTab(TempoTab.Today)
                            },
                            onEditPlan = { editingProfile = state.activeProfile to false }
                        )
                    }
                }
                TempoTab.Progress -> ProgressScreen(
                    state = state,
                    onOpenDay = { date ->
                        vm.selectDay(date)
                        vm.selectTab(TempoTab.Today)
                    }
                )
                TempoTab.Guide -> GuideScreen(
                    profile = state.activeProfile,
                    onOpenLink = { url ->
                        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                    }
                )
                TempoTab.Profile -> ProfileScreen(
                    state = state,
                    onSignIn = ::launchGoogleSignIn,
                    onSignOut = vm::signOut,
                    onEditProfile = { editingProfile = state.activeProfile to false },
                    onNewProfile = { editingProfile = TrainingProfile(name = "") to true },
                    onSelectProfile = vm::selectProfile,
                    onAddExercise = { editingExercise = null to true },
                    onEditExercise = { ex -> editingExercise = ex to false },
                    onDeleteExercise = vm::deleteCustomExercise
                )
            }
            }
        }
    }

    setTarget?.let { (exKey, setIdx, exName) ->
        val existing = state.currentLog.sets[exKey]?.getOrNull(setIdx) ?: 0
        SetLoggerDialog(
            title = "$exName · Set ${setIdx + 1}",
            initialReps = existing,
            onSave = { reps ->
                vm.saveSet(exKey, setIdx, reps)
                setTarget = null
            },
            onDismiss = { setTarget = null }
        )
    }

    editingExercise?.let { (ex, isCreate) ->
        CustomExerciseDialog(
            initial = ex,
            isCreate = isCreate,
            onSave = { saved ->
                vm.saveCustomExercise(saved, isCreate)
                editingExercise = null
            },
            onDismiss = { editingExercise = null }
        )
    }

    editingProfile?.let { (prof, isCreate) ->
        ProfileEditDialog(
            initial = prof,
            isCreate = isCreate,
            onSave = { saved ->
                vm.saveProfile(saved, isCreate)
                editingProfile = null
            },
            onDismiss = { editingProfile = null }
        )
    }
}

@Composable
private fun TodayScreen(
    state: TempoUiState,
    onStepDay: (Long) -> Unit,
    onOpenSet: (String, Int, String) -> Unit,
    onAdjustBreaks: (Int) -> Unit,
    onToggleHabit: (String, Boolean) -> Unit,
    onSaveCheckin: (String, String, String, String, String, String, String) -> Unit,
    onAddExercise: () -> Unit
) {
    val haptics = LocalHapticFeedback.current
    val profile = state.activeProfile
    val log = state.currentLog
    val plan = computeDayPlan(state.pickedDate, profile)
    val start = parseLocalDate(profile.start)
    val end = start.plusDays(89)

    var status by remember(log.dateKey, log.status) { mutableStateOf(log.status) }
    var energy by remember(log.dateKey, log.energy) { mutableStateOf(log.energy) }
    var mins by remember(log.dateKey, log.mins) { mutableStateOf(log.mins) }
    var walk by remember(log.dateKey, log.walk) { mutableStateOf(log.walk) }
    var notes by remember(log.dateKey, log.notes) { mutableStateOf(log.notes) }
    var weight by remember(log.dateKey, log.weight) { mutableStateOf(log.weight) }
    var waist by remember(log.dateKey, log.waist) { mutableStateOf(log.waist) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        "Day ${plan.dayIndex.toString().padStart(2, '0')} / 90 · ${state.pickedDate.format(DayFmt)}",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text("Daily journal", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.ExtraBold)
                }
                Row {
                    IconButton(onClick = { onStepDay(-1) }, enabled = state.pickedDate.isAfter(start)) {
                        Icon(Icons.Outlined.ChevronLeft, contentDescription = "Previous day")
                    }
                    IconButton(onClick = { onStepDay(1) }, enabled = state.pickedDate.isBefore(end)) {
                        Icon(Icons.Outlined.ChevronRight, contentDescription = "Next day")
                    }
                }
            }
        }

        // Phase Hero Card
        item {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                color = TempoNavy
            ) {
                Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        "Phase ${PHASES[plan.phaseIndex].num} · ${PHASES[plan.phaseIndex].title}",
                        color = TempoLime,
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        when (plan.kind) {
                            "strength" -> if (profile.routine == "custom") "Custom session." else "Strength, at home."
                            "walk" -> "Walk & reset."
                            "hold" -> "Pause & check in."
                            else -> "Room for rest."
                        },
                        color = androidx.compose.ui.graphics.Color.White,
                        style = MaterialTheme.typography.headlineLarge,
                        fontWeight = FontWeight.ExtraBold
                    )
                    Text(
                        if (plan.mins > 0) "About ${plan.mins} min · No equipment required" else "No workout target today",
                        color = androidx.compose.ui.graphics.Color(0xFFD8E2F2),
                        style = MaterialTheme.typography.bodyMedium
                    )
                }
            }
        }

        // 3 Metric Row
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                MetricBox(Modifier.weight(1f), "Plan day", "${plan.dayIndex} / 90")
                MetricBox(Modifier.weight(1f), "Active min", "${log.activeMinutes}")
                MetricBox(Modifier.weight(1f), "Desk breaks", "${log.breaks}")
            }
        }

        // Routine Card
        if (plan.kind == "strength") {
            item {
                SectionCard(
                    eyebrow = "Training card · ${log.totalSets} logged",
                    title = "Today's routine",
                    trailing = {
                        TextButton(onClick = onAddExercise) { Text("+ Exercise") }
                    }
                ) {
                    val itemsToRender = if (profile.routine == "custom" && profile.customExercises.isNotEmpty()) {
                        profile.customExercises.map { Triple(it.id, it.name, "${it.sets} sets × ${it.repsRange}") }
                    } else {
                        CORE_EXERCISES.map { Triple(it.key, it.name, "${plan.sets} × ${plan.range}${if (it.perSide) " /side" else ""}") } +
                            profile.customExercises.map { Triple(it.id, it.name, "${it.sets} × ${it.repsRange}") }
                    }

                    itemsToRender.forEach { (key, name, sub) ->
                        val values = log.sets[key].orEmpty()
                        val slots = maxOf(plan.sets, values.size)
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(Modifier.weight(1f)) {
                                Text(name, fontWeight = FontWeight.SemiBold)
                                Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                repeat(slots) { idx ->
                                    val rep = values.getOrNull(idx) ?: 0
                                    FilterChip(
                                        selected = rep > 0,
                                        onClick = {
                                            haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                            onOpenSet(key, idx, name)
                                        },
                                        label = { Text(if (rep > 0) "✓ $rep" else "S${idx + 1}") }
                                    )
                                }
                            }
                        }
                        HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.5f))
                    }
                    Spacer(Modifier.height(10.dp))
                    RestTimerCard()
                }
            }
        }

        // Desk Breaks + Habits
        item {
            SectionCard(eyebrow = "Movement resets", title = "Desk breaks · ${log.breaks}") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("2–3 min every 30–60 min if feasible.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Row {
                        IconButton(onClick = { onAdjustBreaks(-1) }, enabled = log.breaks > 0) {
                            Icon(Icons.Outlined.RemoveCircleOutline, contentDescription = "Remove desk break")
                        }
                        IconButton(onClick = {
                            haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                            onAdjustBreaks(1)
                        }) {
                            Icon(Icons.Outlined.AddCircleOutline, contentDescription = "Add desk break")
                        }
                    }
                }
            }
        }

        item {
            SectionCard(eyebrow = "Small habits", title = "Daily anchors") {
                profile.habits.forEach { habit ->
                    val checked = log.habits[habit] == true
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onToggleHabit(habit, !checked) }
                            .padding(vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Checkbox(checked = checked, onCheckedChange = { onToggleHabit(habit, it) })
                        Text(habit)
                    }
                }
            }
        }

        // Check-in Card
        item {
            SectionCard(eyebrow = "Daily log · ${status.ifBlank { "Not marked" }}", title = "Check-in") {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(value = mins, onValueChange = { mins = it.filter(Char::isDigit).take(3) }, label = { Text("Strength min") }, modifier = Modifier.weight(1f), singleLine = true)
                        OutlinedTextField(value = walk, onValueChange = { walk = it.filter(Char::isDigit).take(3) }, label = { Text("Walk min") }, modifier = Modifier.weight(1f), singleLine = true)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("Complete", "Partial", "Rest", "Missed").forEach { s ->
                            FilterChip(selected = status == s, onClick = { status = s }, label = { Text(s, fontSize = 12.sp) })
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("Low", "Steady", "Fresh").forEach { e ->
                            FilterChip(selected = energy == e, onClick = { energy = e }, label = { Text(e, fontSize = 12.sp) })
                        }
                    }
                    OutlinedTextField(value = notes, onValueChange = { notes = it.take(1200) }, label = { Text("Training note (optional)") }, modifier = Modifier.fillMaxWidth())
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(value = weight, onValueChange = { weight = it.take(6) }, label = { Text("Weight kg") }, modifier = Modifier.weight(1f), singleLine = true)
                        OutlinedTextField(value = waist, onValueChange = { waist = it.take(6) }, label = { Text("Waist cm") }, modifier = Modifier.weight(1f), singleLine = true)
                    }
                    Button(
                        onClick = { onSaveCheckin(status, energy, mins, walk, notes, weight, waist) },
                        modifier = Modifier.fillMaxWidth().height(48.dp)
                    ) {
                        Text("Save check-in")
                    }
                }
            }
        }
    }
}

@Composable
private fun RestTimerCard() {
    val haptics = LocalHapticFeedback.current
    var duration by remember { mutableIntStateOf(60) }
    var remaining by remember { mutableIntStateOf(60) }
    var running by remember { mutableStateOf(false) }

    LaunchedEffect(running) {
        while (running && remaining > 0) {
            delay(1000)
            remaining -= 1
            if (remaining == 0) {
                running = false
                haptics.performHapticFeedback(HapticFeedbackType.LongPress)
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                if (remaining == 0) "Done" else "${remaining / 60}:${(remaining % 60).toString().padStart(2, '0')}",
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold
            )
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Button(onClick = {
                    if (remaining == 0) remaining = duration
                    running = !running
                }) { Text(if (running) "Pause" else "Start rest") }
                OutlinedButton(onClick = { running = false; remaining = duration }) { Text("Reset") }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf(30, 60, 90, 120).forEach { sec ->
                FilterChip(
                    selected = duration == sec,
                    onClick = { running = false; duration = sec; remaining = sec },
                    label = { Text("${sec}s") }
                )
            }
        }
    }
}

@Composable
private fun PlanScreen(state: TempoUiState, onOpenDay: (LocalDate) -> Unit, onEditPlan: () -> Unit) {
    val profile = state.activeProfile
    val plan = computeDayPlan(state.pickedDate, profile)
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text("90-day plan", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.ExtraBold)
            Text("Flexible progression, one day at a time.", color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        items(PHASES.indices.toList()) { idx ->
            val p = PHASES[idx]
            val active = idx == plan.phaseIndex
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = if (active) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface,
                border = androidx.compose.foundation.BorderStroke(1.dp, if (active) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline)
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("Phase ${p.num} · ${p.range}", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(p.title, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                    Text(p.body, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
        item {
            SectionCard(eyebrow = "Upcoming", title = "Next 7 days") {
                repeat(minOf(7, 90 - plan.dayIndex + 1)) { n ->
                    val d = state.pickedDate.plusDays(n.toLong())
                    val info = computeDayPlan(d, profile)
                    Row(
                        modifier = Modifier.fillMaxWidth().clickable { onOpenDay(d) }.padding(vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(d.format(DayFmt), fontWeight = FontWeight.SemiBold)
                        Text(info.title, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }
        item {
            OutlinedButton(onClick = onEditPlan, modifier = Modifier.fillMaxWidth()) { Text("Adjust plan & schedule") }
        }
    }
}

@Composable
private fun ProgressScreen(state: TempoUiState, onOpenDay: (LocalDate) -> Unit) {
    val entries = meaningfulEntries(state.activeProfile)
    val totalMins = entries.sumOf { it.second.activeMinutes }
    val totalSets = entries.sumOf { it.second.totalSets }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text("Progress", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.ExtraBold)
            Text("What you actually recorded.", color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        item {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                MetricBox(Modifier.weight(1f), "Days logged", "${entries.size} / 90")
                MetricBox(Modifier.weight(1f), "Active min", "$totalMins")
                MetricBox(Modifier.weight(1f), "Total sets", "$totalSets")
            }
        }
        item {
            SectionCard(eyebrow = "Recent entries", title = "Journal history") {
                if (entries.isEmpty()) {
                    Text("No entries yet. Save a check-in to start.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                } else {
                    entries.reversed().take(12).forEach { (key, log) ->
                        val date = parseLocalDate(key)
                        Row(
                            modifier = Modifier.fillMaxWidth().clickable { onOpenDay(date) }.padding(vertical = 10.dp),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(date.format(DayFmt), fontWeight = FontWeight.SemiBold)
                            Text(log.status.ifBlank { "Saved" }, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun GuideScreen(profile: TrainingProfile, onOpenLink: (String) -> Unit) {
    val protein = if (profile.safety == "none") proteinRange(profile.weight) else null
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text("Field guide", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.ExtraBold)
        }
        item {
            SectionCard(eyebrow = "01 · Movement", title = "Exercise library") {
                CORE_EXERCISES.forEach { ex ->
                    Column(Modifier.padding(vertical = 6.dp)) {
                        Text(ex.name, fontWeight = FontWeight.SemiBold)
                        Text(ex.tip, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                profile.customExercises.forEach { ex ->
                    Column(Modifier.padding(vertical = 6.dp)) {
                        Text("${ex.name} · Custom", fontWeight = FontWeight.SemiBold)
                        Text(ex.tip.ifBlank { "${ex.sets} × ${ex.repsRange}" }, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }
        item {
            SectionCard(eyebrow = "02 · Fuel", title = "Food first") {
                Text("Eat regular meals with protein sources like dal, chana, tofu, paneer, eggs, curd, or fish.")
                protein?.let { (lo, hi) ->
                    Spacer(Modifier.height(6.dp))
                    Text("Rough optional planning range at ${profile.weight} kg: $lo–$hi g protein/day.", fontWeight = FontWeight.SemiBold)
                }
            }
        }
        item {
            SectionCard(eyebrow = "03 · Sources", title = "Read further") {
                listOf(
                    "NHS · Beginner strength exercises" to "https://www.nhs.uk/live-well/exercise/strength-exercises/",
                    "CDC · Adding physical activity" to "https://www.cdc.gov/physical-activity-basics/adding-adults/",
                    "WHO · Physical activity" to "https://www.who.int/news-room/fact-sheets/detail/physical-activity"
                ).forEach { (label, url) ->
                    TextButton(onClick = { onOpenLink(url) }) { Text(label) }
                }
            }
        }
    }
}

@Composable
private fun ProfileScreen(
    state: TempoUiState,
    onSignIn: () -> Unit,
    onSignOut: () -> Unit,
    onEditProfile: () -> Unit,
    onNewProfile: () -> Unit,
    onSelectProfile: (String) -> Unit,
    onAddExercise: () -> Unit,
    onEditExercise: (CustomExercise) -> Unit,
    onDeleteExercise: (String) -> Unit
) {
    val profile = state.activeProfile
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text("Account & settings", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.ExtraBold)
        }
        item {
            SectionCard(eyebrow = "Account · ${state.syncStatus}", title = if (!BuildConfig.CLOUD_ENABLED) "Offline preview" else if (state.user != null) "Signed in with Google" else "Cloud sync") {
                if (!BuildConfig.CLOUD_ENABLED) {
                    Text("Test build. No account, no Firebase connection, no health data access. Journal and calendar save locally on this device. No cross-device sync or backup; use sample data only.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                } else if (state.user != null) {
                    Text(state.user.displayName.ifBlank { "Tempo user" }, fontWeight = FontWeight.Bold)
                    Text(state.user.email, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.height(10.dp))
                    OutlinedButton(onClick = onSignOut) { Text("Sign out") }
                } else {
                    Text("Sign in with Google so every user has a private, cloud-synced dashboard.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.height(10.dp))
                    Button(onClick = onSignIn, enabled = !state.authLoading) {
                        Text(if (state.authLoading) "Signing in…" else "Sign in with Google")
                    }
                }
            }
        }
        item {
            SectionCard(eyebrow = "Dashboards", title = profile.name) {
                state.profiles.forEach { p ->
                    Row(
                        modifier = Modifier.fillMaxWidth().clickable { onSelectProfile(p.id) }.padding(vertical = 8.dp),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(p.name, fontWeight = if (p.id == profile.id) FontWeight.Bold else FontWeight.Normal)
                        if (p.id == profile.id) Text("Active", color = MaterialTheme.colorScheme.primary)
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(onClick = onEditProfile, modifier = Modifier.weight(1f)) { Text("Edit profile") }
                    OutlinedButton(onClick = onNewProfile, modifier = Modifier.weight(1f)) { Text("+ Dashboard") }
                }
            }
        }
        item {
            SectionCard(
                eyebrow = "Build your own routine",
                title = "Custom exercises",
                trailing = { TextButton(onClick = onAddExercise) { Text("+ Add") } }
            ) {
                if (profile.customExercises.isEmpty()) {
                    Text("No custom exercises yet.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                } else {
                    profile.customExercises.forEach { ex ->
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(Modifier.weight(1f)) {
                                Text(ex.name, fontWeight = FontWeight.SemiBold)
                                Text("${ex.sets} × ${ex.repsRange}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Row {
                                IconButton(onClick = { onEditExercise(ex) }) { Icon(Icons.Outlined.Edit, contentDescription = "Edit") }
                                IconButton(onClick = { onDeleteExercise(ex.id) }) { Icon(Icons.Outlined.Delete, contentDescription = "Delete") }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MetricBox(modifier: Modifier, label: String, value: String) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surface,
        border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
    ) {
        Column(Modifier.padding(12.dp)) {
            Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(value, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)
        }
    }
}

@Composable
private fun SectionCard(
    eyebrow: String,
    title: String,
    trailing: (@Composable () -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        color = MaterialTheme.colorScheme.surface,
        border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
    ) {
        Column(Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(Modifier.weight(1f)) {
                    Text(eyebrow, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(title, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                }
                trailing?.invoke()
            }
            Spacer(Modifier.height(10.dp))
            content()
        }
    }
}

@Composable
private fun SetLoggerDialog(title: String, initialReps: Int, onSave: (Int) -> Unit, onDismiss: () -> Unit) {
    var reps by remember { mutableStateOf(if (initialReps > 0) initialReps.toString() else "") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            OutlinedTextField(
                value = reps,
                onValueChange = { reps = it.filter(Char::isDigit).take(2) },
                label = { Text("Completed repetitions (1–99)") },
                singleLine = true
            )
        },
        confirmButton = {
            Button(onClick = { onSave((reps.toIntOrNull() ?: 0).coerceIn(0, 99)) }) { Text("Save") }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel") }
        }
    )
}

@Composable
private fun CustomExerciseDialog(
    initial: CustomExercise?,
    isCreate: Boolean,
    onSave: (CustomExercise) -> Unit,
    onDismiss: () -> Unit
) {
    var name by remember { mutableStateOf(initial?.name.orEmpty()) }
    var sets by remember { mutableStateOf((initial?.sets ?: 1).toString()) }
    var range by remember { mutableStateOf(initial?.repsRange ?: "8–10") }
    var tip by remember { mutableStateOf(initial?.tip.orEmpty()) }
    var perSide by remember { mutableStateOf(initial?.perSide == true) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (isCreate) "Add exercise" else "Edit exercise") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(value = name, onValueChange = { name = it.take(48) }, label = { Text("Name") }, singleLine = true)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = sets, onValueChange = { sets = it.filter(Char::isDigit).take(1) }, label = { Text("Sets (1-3)") }, modifier = Modifier.weight(1f), singleLine = true)
                    OutlinedTextField(value = range, onValueChange = { range = it.take(20) }, label = { Text("Reps range") }, modifier = Modifier.weight(1f), singleLine = true)
                }
                OutlinedTextField(value = tip, onValueChange = { tip = it.take(240) }, label = { Text("Form cue (optional)") })
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = perSide, onCheckedChange = { perSide = it })
                    Text("Count reps per side")
                }
            }
        },
        confirmButton = {
            Button(
                enabled = name.isNotBlank(),
                onClick = {
                    onSave(
                        CustomExercise(
                            id = initial?.id ?: newId("ex"),
                            name = name.trim(),
                            tip = tip.trim(),
                            sets = (sets.toIntOrNull() ?: 1).coerceIn(1, 3),
                            repsRange = range.trim().ifEmpty { "8–10" },
                            perSide = perSide
                        )
                    )
                }
            ) { Text("Save") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}

@Composable
private fun ProfileEditDialog(
    initial: TrainingProfile,
    isCreate: Boolean,
    onSave: (TrainingProfile) -> Unit,
    onDismiss: () -> Unit
) {
    var name by remember { mutableStateOf(initial.name) }
    var weight by remember { mutableStateOf(initial.weight) }
    var safety by remember { mutableStateOf(initial.safety) }
    var routine by remember { mutableStateOf(initial.routine) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (isCreate) "New dashboard" else "Edit profile") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(value = name, onValueChange = { name = it.take(42) }, label = { Text("Dashboard name") }, singleLine = true)
                OutlinedTextField(value = weight, onValueChange = { weight = it.take(6) }, label = { Text("Weight kg (optional)") }, singleLine = true)
                Text("Plan style", style = MaterialTheme.typography.labelMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("strength" to "Bodyweight", "walking" to "Walking", "custom" to "Custom").forEach { (k, label) ->
                        FilterChip(selected = routine == k, onClick = { routine = k }, label = { Text(label, fontSize = 11.sp) })
                    }
                }
                Text("Safety check", style = MaterialTheme.typography.labelMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("none" to "Clear", "unsure" to "Unsure", "flag" to "Flag").forEach { (k, label) ->
                        FilterChip(selected = safety == k, onClick = { safety = k }, label = { Text(label, fontSize = 11.sp) })
                    }
                }
            }
        },
        confirmButton = {
            Button(
                enabled = name.isNotBlank(),
                onClick = {
                    onSave(
                        initial.copy(
                            id = if (isCreate) newId("p") else initial.id,
                            name = name.trim(),
                            weight = safeInt(weight, 25, 350),
                            safety = safety,
                            routine = routine
                        )
                    )
                }
            ) { Text(if (isCreate) "Create" else "Save") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}
