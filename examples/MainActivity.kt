package app.example.demo

import android.Manifest
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import com.clodhub.androidhost.ShellActivity
import com.clodhub.androidhost.ShellLanguage
import com.clodhub.androidhost.ShellPalette

// Run time: the application's one activity; the shell handles the window, theme, language and permissions.
class MainActivity : ShellActivity() {
    override val permissions = listOf(Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO)
    override val language = ShellLanguage("demo", listOf("en" to "English", "fr" to "Français"))
    override val palette = ShellPalette(
        primary = 0xFF174E3B, secondary = 0xFF144332, background = 0xFFFAFAFA,
        surface = 0xFFFFFFFF, onPrimary = 0xFFFFFFFF, dark = false,
        onBackground = 0xFF151515, onSurface = 0xFF151515,
    )

    @Composable
    override fun Content() {
        Text("Demo")
    }

    override fun onPermissionsChecked(allGranted: Boolean, result: Map<String, Boolean>) {
        // Tell the application whether camera and microphone may be used.
    }
}
