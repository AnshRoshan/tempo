package app.tempo.journal

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.lifecycle.viewmodel.compose.viewModel
import app.tempo.journal.ui.TempoApp
import app.tempo.journal.ui.TempoViewModel
import app.tempo.journal.ui.theme.TempoTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            val vm: TempoViewModel = viewModel()
            val state by vm.state.collectAsState()
            TempoTheme(darkTheme = state.darkTheme) {
                TempoApp(
                    state = state,
                    vm = vm,
                    activity = this
                )
            }
        }
    }
}
