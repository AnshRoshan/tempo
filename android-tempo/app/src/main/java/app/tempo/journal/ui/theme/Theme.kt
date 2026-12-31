package app.tempo.journal.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val TempoNavy = Color(0xFF182F4D)
val TempoLime = Color(0xFFCBE77A)
val TempoLimeInk = Color(0xFF152A40)

private val LightColors = lightColorScheme(
    primary = Color(0xFF174CC4),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFE6EDFF),
    onPrimaryContainer = Color(0xFF174CC4),
    secondary = TempoLime,
    onSecondary = TempoLimeInk,
    background = Color(0xFFF6F6F2),
    onBackground = Color(0xFF172938),
    surface = Color(0xFFFFFEFA),
    onSurface = Color(0xFF172938),
    surfaceVariant = Color(0xFFECF1F3),
    onSurfaceVariant = Color(0xFF536574),
    outline = Color(0xFFDCE2DF),
    error = Color(0xFF8C4023),
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFF9BBAFF),
    onPrimary = Color(0xFF142338),
    primaryContainer = Color(0xFF314669),
    onPrimaryContainer = Color(0xFFE8EDF0),
    secondary = TempoLime,
    onSecondary = TempoLimeInk,
    background = Color(0xFF1E252C),
    onBackground = Color(0xFFE8EDF0),
    surface = Color(0xFF26303A),
    onSurface = Color(0xFFE8EDF0),
    surfaceVariant = Color(0xFF303D49),
    onSurfaceVariant = Color(0xFFA9B7C1),
    outline = Color(0xFF3D4752),
    error = Color(0xFFFFB397),
)

@Composable
fun TempoTheme(
    darkTheme: Boolean,
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        content = content
    )
}
