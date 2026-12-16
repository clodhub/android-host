package app.example.demo

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import com.clodhub.androidhost.ShellActivity
import com.clodhub.androidhost.ShellPalette

class MainActivity : ShellActivity() {
    override val palette = ShellPalette(
        primary = 0xFF174E3B, secondary = 0xFF144332, background = 0xFFFAFAFA,
        surface = 0xFFFFFFFF, onPrimary = 0xFFFFFFFF, dark = false,
        onBackground = 0xFF151515, onSurface = 0xFF151515,
    )

    @Composable
    override fun Content() {
        val family = remember {
            FontFamily(Font("fonts/inter/Inter-Variable.ttf", assets, weight = FontWeight.Normal))
        }
        Text("Font example", fontFamily = family)
    }
}
