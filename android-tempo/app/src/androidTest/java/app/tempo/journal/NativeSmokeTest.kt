package app.tempo.journal

import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import app.tempo.journal.data.LocalWorkspaceStore
import app.tempo.journal.ui.TempoViewModel
import app.tempo.journal.ui.TempoAppearance
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import java.io.File

class NativeSmokeTest {
    @get:Rule val compose = createAndroidComposeRule<MainActivity>()

    @Test fun launchOpenYearSelectDecemberAndPersistTask() {
        compose.onNodeWithText("Tempo Preview").assertIsDisplayed()
        compose.onNodeWithText("Light", substring = false).performClick()
        compose.onNodeWithText("AMOLED", substring = false).performClick()
        compose.onNodeWithText("Plan", substring = false).performClick()
        compose.onNodeWithTag("annual-list").assertIsDisplayed().performScrollToIndex(2)
        compose.onNodeWithText("Dec", substring = false).performScrollTo().performClick()
        compose.onNodeWithTag("annual-list").performScrollToIndex(3)
        compose.onNodeWithContentDescription("2027-12-31").performScrollTo().performClick()
        compose.onNodeWithTag("annual-list").performScrollToIndex(5)
        compose.onNodeWithText("New task").performScrollTo().performTextInput("Fictional smoke task")
        compose.onNodeWithText("Add task", substring = false).performScrollTo().performClick()
        compose.waitForIdle()
        val persisted = LocalWorkspaceStore(File(compose.activity.filesDir, "tempo-workspace-v1.json")).read()
        assertNotNull(persisted)
        assertTrue(persisted!!.appearance == "Amoled")
        val fresh = TempoViewModel(compose.activity.application).state.value
        assertTrue(fresh.theme == TempoAppearance.Amoled)
        assertTrue(fresh.annual[fresh.activeProfileId]?.days?.get("2027-12-31")?.tasks?.any { it.title == "Fictional smoke task" } == true)
        assertTrue(persisted!!.annual[persisted.activeProfileId]?.days?.get("2027-12-31")?.tasks?.any { it.title == "Fictional smoke task" } == true)
    }
}
