package app.tempo.journal.ui.theme

import app.tempo.journal.ui.TempoAppearance
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val TempoNavy = Color(0xFF25272A)
val TempoLime = Color(0xFFA8C0FF)
val TempoLimeInk = Color(0xFF1C2538)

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
    primary = Color(0xFFA8C0FF),
    onPrimary = Color(0xFF142338),
    primaryContainer = Color(0xFF30343E),
    onPrimaryContainer = Color(0xFFF1F1EF),
    secondary = TempoLime,
    onSecondary = TempoLimeInk,
    background = Color(0xFF18191B),
    onBackground = Color(0xFFF1F1EF),
    surface = Color(0xFF222325),
    onSurface = Color(0xFFF1F1EF),
    surfaceVariant = Color(0xFF2C2D30),
    onSurfaceVariant = Color(0xFFB9BABD),
    outline = Color(0xFF414246),
    error = Color(0xFFFFB397),
)

@Composable
fun TempoTheme(
    appearance: TempoAppearance,
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = when (appearance) {
            TempoAppearance.Light -> LightColors
            TempoAppearance.Graphite -> DarkColors
            TempoAppearance.Amoled -> DarkColors.copy(background = Color.Black, surface = Color(0xFF101113), surfaceVariant = Color(0xFF1B1C1F), outline = Color(0xFF313237))
        },
        content = content
    )
}
