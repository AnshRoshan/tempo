package app.tempo.journal.data

import android.util.AtomicFile
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.File
import java.time.LocalDate
import java.time.YearMonth

@Serializable
data class AnnualTask(val id: String = newId("task"), val title: String, val done: Boolean = false)

@Serializable
data class AnnualGoal(val id: String = newId("goal"), val title: String, val due: String, val done: Boolean = false)

@Serializable
data class AnnualDay(val tasks: List<AnnualTask> = emptyList(), val note: String = "")

@Serializable
data class AnnualJournal(
    val days: Map<String, AnnualDay> = emptyMap(),
    val goals: List<AnnualGoal> = emptyList()
)

@Serializable
data class LocalWorkspace(
    val version: Int = 1,
    val profiles: List<TrainingProfile>,
    val activeProfileId: String,
    val appearance: String = "Light",
    val annual: Map<String, AnnualJournal> = emptyMap()
)

object LocalWorkspaceCodec {
    private val json = Json { encodeDefaults = true }
    private const val MAX_BYTES = 3 * 1024 * 1024

    fun encode(workspace: LocalWorkspace): ByteArray {
        validate(workspace)
        return json.encodeToString(LocalWorkspace.serializer(), workspace).toByteArray(Charsets.UTF_8)
            .also { require(it.size <= MAX_BYTES) { "Local workspace exceeds the safe storage limit" } }
    }

    fun decode(data: ByteArray): LocalWorkspace {
        require(data.size <= MAX_BYTES) { "Local workspace exceeds the safe storage limit" }
        return json.decodeFromString(LocalWorkspace.serializer(), data.toString(Charsets.UTF_8)).also(::validate)
    }

    private fun validate(workspace: LocalWorkspace) {
        require(workspace.version == 1) { "Unsupported workspace schema" }
        val ids = workspace.profiles.map { it.id }
        require(ids.isNotEmpty() && ids.distinct().size == ids.size && workspace.activeProfileId in ids)
        require(workspace.appearance in listOf("Light", "Graphite", "Amoled"))
        require(workspace.annual.keys.all { it in ids })
        workspace.annual.values.forEach { journal ->
            require(journal.days.keys.all(::isYearDate))
            require(journal.goals.all { isYearDate(it.due) && it.title.isNotBlank() })
            require(journal.goals.map { it.id }.distinct().size == journal.goals.size)
            journal.days.values.forEach { day ->
                require(day.tasks.map { it.id }.distinct().size == day.tasks.size)
            }
        }
    }
}

class LocalWorkspaceStore(file: File) {
    private val atomic = AtomicFile(file)
    fun read(): LocalWorkspace? {
        if (!atomic.baseFile.exists() && !File(atomic.baseFile.path + ".bak").exists()) return null
        return LocalWorkspaceCodec.decode(atomic.readFully())
    }
    fun write(workspace: LocalWorkspace) {
        val bytes = LocalWorkspaceCodec.encode(workspace)
        val stream = atomic.startWrite()
        try {
            stream.write(bytes)
            atomic.finishWrite(stream)
        } catch (error: Exception) {
            atomic.failWrite(stream)
            throw error
        }
    }
}

fun isYearDate(value: String): Boolean =
    runCatching { LocalDate.parse(value).year == 2027 }.getOrDefault(false)

fun clampTo2027(date: LocalDate): LocalDate = date.coerceIn(LocalDate.of(2027, 1, 1), LocalDate.of(2027, 12, 31))

/** Monday-first compact grid; empty cells exist only to align the first weekday. */
fun calendarCells(month: Int): List<LocalDate?> {
    val ym = YearMonth.of(2027, month)
    val start = ym.atDay(1).dayOfWeek.value - 1
    val cells = List<LocalDate?>(start) { null } + (1..ym.lengthOfMonth()).map(ym::atDay)
    return cells + List<LocalDate?>((7 - cells.size % 7) % 7) { null }
}
