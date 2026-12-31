package app.tempo.journal.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.tempo.journal.data.AnnualDay
import app.tempo.journal.data.AnnualJournal
import app.tempo.journal.data.calendarCells
import app.tempo.journal.data.clampTo2027
import app.tempo.journal.data.isYearDate
import java.time.LocalDate
import java.time.Month
import java.time.format.DateTimeFormatter
import java.time.format.TextStyle
import java.util.Locale

@Composable
internal fun AnnualPlanScreen(state: TempoUiState, vm: TempoViewModel) {
    val date = state.annualDate
    val profile = state.activeProfile
    val journal = state.annual[profile.id] ?: AnnualJournal()
    val day = journal.days[date.toString()] ?: AnnualDay()
    val log = profile.logs[date.toString()]
    val future = date.isAfter(LocalDate.now())
    val habitDays = profile.logs.filter { (key, log) -> isYearDate(key) && log.habits.values.any { it } }.size
    var taskTitle by rememberSaveable(profile.id, date.toString()) { mutableStateOf("") }
    var noteText by rememberSaveable(profile.id, date.toString()) { mutableStateOf(day.note) }
    var goalTitle by rememberSaveable(profile.id) { mutableStateOf("") }
    var confirmDelete by remember { mutableStateOf<Pair<String, Boolean>?>(null) }
    val months = Month.values().toList()
    val colors = MaterialTheme.colorScheme
    val dayLabel = date.format(DateTimeFormatter.ofPattern("EEEE, d MMMM", Locale.ENGLISH))

    LazyColumn(
        modifier = Modifier.fillMaxSize().testTag("annual-list"),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Text("2027 calendar", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.ExtraBold)
            Text("365 days · ${journal.days.values.count { it.tasks.isNotEmpty() || it.note.isNotBlank() }} planned", color = colors.onSurfaceVariant)
        }
        item {
            AnnualCard("Habit consistency", "${habitDays} / 365 days") {
                LinearProgressIndicator(progress = { (habitDays / 365f).coerceIn(0f, 1f) }, modifier = Modifier.fillMaxWidth())
                Text("Select any month and date to plan ahead. Habits share this dashboard’s daily journal.")
            }
        }
        item {
            AnnualCard("Year at a glance", "Choose a month") {
                months.chunked(3).forEach { row ->
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        row.forEach { month ->
                            FilterChip(
                                modifier = Modifier.weight(1f),
                                selected = month == date.month,
                                onClick = { vm.selectAnnualDay(LocalDate.of(2027, month.value, 1)) },
                                label = { Text(month.getDisplayName(TextStyle.SHORT, Locale.ENGLISH)) }
                            )
                        }
                    }
                }
            }
        }
        item {
            AnnualCard("Selected month", date.month.getDisplayName(TextStyle.FULL, Locale.ENGLISH)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    OutlinedButton(onClick = { vm.selectAnnualDay(date.withDayOfMonth(1).minusMonths(1)) }, enabled = date.monthValue > 1) { Text("Back") }
                    TextButton(onClick = { vm.selectAnnualDay(clampTo2027(LocalDate.now())) }) { Text("Current day") }
                    OutlinedButton(onClick = { vm.selectAnnualDay(date.withDayOfMonth(1).plusMonths(1)) }, enabled = date.monthValue < 12) { Text("Next") }
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                    listOf("M", "T", "W", "T", "F", "S", "S").forEach { label ->
                        Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
                            Text(label, style = MaterialTheme.typography.labelSmall, color = colors.onSurfaceVariant)
                        }
                    }
                }
                calendarCells(date.monthValue).chunked(7).forEach { week ->
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                        week.forEach { cell ->
                            if (cell == null) Spacer(Modifier.weight(1f).height(44.dp))
                            else {
                                val key = cell.toString()
                                val mark = profile.logs[key]?.habits?.values?.any { it } == true ||
                                    journal.days[key]?.let { it.tasks.isNotEmpty() || it.note.isNotBlank() } == true
                                val active = cell == date
                                Surface(
                                    modifier = Modifier.weight(1f).height(44.dp).clickable { vm.selectAnnualDay(cell) }
                                        .semantics {
                                            contentDescription = cell.toString()
                                            selected = active
                                        },
                                    shape = RoundedCornerShape(8.dp),
                                    color = if (active) colors.primaryContainer else colors.surface,
                                    border = BorderStroke(1.dp, if (active) colors.primary else colors.outline)
                                ) {
                                    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                                        Text(cell.dayOfMonth.toString(), style = MaterialTheme.typography.labelLarge, fontWeight = if (active) FontWeight.Bold else FontWeight.Medium)
                                        if (mark) Text("•", style = MaterialTheme.typography.labelSmall, color = colors.primary)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        item {
            AnnualCard(dayLabel, "Daily habits") {
                if (future) Text("Future habits cannot be checked yet. Tasks and notes can be planned now.", color = colors.onSurfaceVariant)
                profile.habits.forEach { habit ->
                    val done = log?.habits?.get(habit) == true
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = done, enabled = !future || done, onCheckedChange = { vm.toggleAnnualHabit(habit, it) })
                        Text(habit, modifier = Modifier.weight(1f))
                    }
                }
            }
        }
        item {
            AnnualCard(dayLabel, "Tasks and notes") {
                if (day.tasks.isEmpty()) Text("No tasks for this date yet.", color = colors.onSurfaceVariant)
                day.tasks.forEach { task ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = task.done, enabled = !future || task.done, onCheckedChange = { vm.toggleAnnualTask(task.id, it) })
                        Text(task.title, modifier = Modifier.weight(1f))
                        TextButton(onClick = { confirmDelete = task.id to false }) { Text("Remove") }
                    }
                }
                OutlinedTextField(value = taskTitle, onValueChange = { taskTitle = it.take(120) }, label = { Text("New task") }, modifier = Modifier.fillMaxWidth(), singleLine = true)
                Button(enabled = taskTitle.isNotBlank() && day.tasks.size < 24, onClick = { vm.addAnnualTask(taskTitle); taskTitle = "" }, modifier = Modifier.fillMaxWidth()) { Text("Add task") }
                if (day.tasks.size >= 24) Text("24 tasks per day maximum.")
                OutlinedTextField(value = noteText, onValueChange = { noteText = it.take(1000) }, label = { Text("Day note") }, modifier = Modifier.fillMaxWidth(), minLines = 3)
                OutlinedButton(enabled = noteText != day.note, onClick = { vm.saveAnnualNote(noteText) }, modifier = Modifier.fillMaxWidth()) { Text("Save note") }
            }
        }
        item {
            AnnualCard("2027 resolutions", "${journal.goals.count { it.done }} / ${journal.goals.size} complete") {
                if (journal.goals.isEmpty()) Text("Make one achievable resolution.", color = colors.onSurfaceVariant)
                journal.goals.forEach { goal ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = goal.done, onCheckedChange = { vm.toggleAnnualGoal(goal.id, it) })
                        Column(Modifier.weight(1f)) {
                            Text(goal.title, fontWeight = FontWeight.SemiBold)
                            Text("Due ${goal.due}", style = MaterialTheme.typography.labelSmall, color = colors.onSurfaceVariant)
                        }
                        TextButton(onClick = { confirmDelete = goal.id to true }) { Text("Remove") }
                    }
                }
                OutlinedTextField(value = goalTitle, onValueChange = { goalTitle = it.take(120) }, label = { Text("New resolution") }, modifier = Modifier.fillMaxWidth(), singleLine = true)
                Text("Due on selected day: ${date}", style = MaterialTheme.typography.labelSmall, color = colors.onSurfaceVariant)
                Button(enabled = goalTitle.isNotBlank() && journal.goals.size < 60, onClick = { vm.addAnnualGoal(goalTitle); goalTitle = "" }, modifier = Modifier.fillMaxWidth()) { Text("Add resolution") }
            }
        }
        item { Text("Offline preview · Data remains on this device", style = MaterialTheme.typography.labelSmall, color = colors.onSurfaceVariant) }
    }
    confirmDelete?.let { (id, goal) ->
        AlertDialog(
            onDismissRequest = { confirmDelete = null },
            title = { Text(if (goal) "Remove resolution?" else "Remove task?") },
            text = { Text("This removes only the selected item from this dashboard.") },
            confirmButton = { TextButton(onClick = { if (goal) vm.deleteAnnualGoal(id) else vm.deleteAnnualTask(id); confirmDelete = null }) { Text("Remove") } },
            dismissButton = { TextButton(onClick = { confirmDelete = null }) { Text("Cancel") } }
        )
    }
}

@Composable
private fun AnnualCard(eyebrow: String, title: String, content: @Composable ColumnScope.() -> Unit) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
    ) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(eyebrow, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            content()
        }
    }
}
