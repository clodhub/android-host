package app.example.demo

import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.ui.graphics.Color
import com.clodhub.androidhost.ShellPalette
import com.clodhub.androidhost.toColorScheme

fun main() {
    val colours = (1L..19L).map { 0xFF000000L or (it * 0x010101L) }
    for (dark in listOf(false, true)) {
        val palette = ShellPalette(
            primary = colours[0], onPrimary = colours[1],
            primaryContainer = colours[2], onPrimaryContainer = colours[3],
            secondary = colours[4], onSecondary = colours[5],
            background = colours[6], onBackground = colours[7],
            surface = colours[8], onSurface = colours[9],
            surfaceVariant = colours[10], onSurfaceVariant = colours[11],
            surfaceContainer = colours[12], surfaceContainerHigh = colours[13],
            surfaceContainerHighest = colours[14], outline = colours[15],
            outlineVariant = colours[16], error = colours[17], onError = colours[18],
            dark = dark,
        )
        val scheme = palette.toColorScheme()
        val actual = listOf(
            scheme.primary, scheme.onPrimary, scheme.primaryContainer, scheme.onPrimaryContainer,
            scheme.secondary, scheme.onSecondary, scheme.background, scheme.onBackground,
            scheme.surface, scheme.onSurface, scheme.surfaceVariant, scheme.onSurfaceVariant,
            scheme.surfaceContainer, scheme.surfaceContainerHigh, scheme.surfaceContainerHighest,
            scheme.outline, scheme.outlineVariant, scheme.error, scheme.onError,
        )
        for ((expected, observed) in colours.zip(actual)) check(Color(expected) == observed)
        val base = if (dark) darkColorScheme() else lightColorScheme()
        check(scheme.tertiary == base.tertiary)
    }
    println("40 Android palette assertions passed")
}
