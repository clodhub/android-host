import com.clodhub.androidhost.chooseLanguage
import com.clodhub.androidhost.parseColour
import com.clodhub.androidhost.resolveLanguage
import com.clodhub.androidhost.ShellPalette

fun main() {
    val supported = listOf("en", "fr", "de", "es")
    check(resolveLanguage("fr", supported, "en") == "fr")
    check(resolveLanguage("fr-CA", supported, "en") == "fr")
    check(resolveLanguage("de-AT", supported, "en") == "de")
    check(resolveLanguage("ja", supported, "en") == "en")
    check(resolveLanguage("", supported, "en") == "en")
    check(resolveLanguage("pt-BR", supported, "es") == "es")
    check(chooseLanguage("es", "fr-FR", supported, "en") == "es")
    check(chooseLanguage(null, "fr-FR", supported, "en") == "fr")
    check(chooseLanguage(null, "ja-JP", supported, "en") == "en")
    check(parseColour("#E0B35A") == 0xFFE0B35AL)
    check(parseColour("#80E0B35A") == 0x80E0B35AL)
    check(parseColour("#120a10") == 0xFF120A10L)
    check(parseColour("120a10") == null)
    check(parseColour("#12") == null)
    check(parseColour("#12345g") == null)
    val legacy = ShellPalette(0xFF123456, 0xFF234567, 0xFF111111, 0xFF222222, 0xFFFFFFFF)
    check(legacy.dark)
    check(legacy.onBackground == null)
    val light = legacy.copy(dark = false, onBackground = 0xFF101010, error = 0xFFAA0000)
    check(!light.dark)
    check(light.onBackground == 0xFF101010L)
    check(light.error == 0xFFAA0000L)
    println("20 android-host assertions passed")
}
