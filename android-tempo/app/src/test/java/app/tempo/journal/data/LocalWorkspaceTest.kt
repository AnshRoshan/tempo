package app.tempo.journal.data

import org.junit.Assert.*
import org.junit.Test
import java.time.LocalDate

class LocalWorkspaceTest {
    @Test fun completeYearUsesEveryDateExactlyOnce() {
        val dates=(1..12).flatMap { calendarCells(it).filterNotNull() }
        assertEquals(365, dates.size)
        assertEquals(365, dates.toSet().size)
        assertEquals(LocalDate.of(2027,1,1), dates.first())
        assertEquals(LocalDate.of(2027,12,31), dates.last())
        assertTrue((1..12).all { calendarCells(it).size % 7 == 0 })
        assertFalse(isYearDate("2027-02-29"))
        assertEquals("2027-01-01", clampTo2027(LocalDate.of(2026,12,31)).toString())
    }
    @Test fun roundtripKeepsProfilesLogsGoalsTasksAndAppearanceIsolated() {
        val day="2027-12-31"
        val a=TrainingProfile(id="a",name="Example A",logs=mapOf(day to DayLog(day,habits=mapOf("Walk" to true))))
        val b=TrainingProfile(id="b",name="Example B")
        val original=LocalWorkspace(profiles=listOf(a,b),activeProfileId="b",appearance="Amoled",
            annual=mapOf("a" to AnnualJournal(days=mapOf(day to AnnualDay(listOf(AnnualTask("id","Read",true)),"note")),goals=listOf(AnnualGoal("g","Read a book",day,true)))))
        val restored=LocalWorkspaceCodec.decode(LocalWorkspaceCodec.encode(original))
        assertEquals(original,restored)
        assertFalse(restored.annual.containsKey("b"))
        assertTrue(restored.profiles.first { it.id=="b" }.logs.isEmpty())
    }
    @Test fun rejectsUnknownVersionAndBrokenWorkspace() {
        val invalid=LocalWorkspace(version=2,profiles=listOf(TrainingProfile(id="a")),activeProfileId="a")
        assertThrows(IllegalArgumentException::class.java) { LocalWorkspaceCodec.encode(invalid) }
        assertThrows(IllegalArgumentException::class.java) { LocalWorkspaceCodec.encode(invalid.copy(version=1,activeProfileId="absent")) }
    }
}
