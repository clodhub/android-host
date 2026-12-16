export interface FontSource {
  source: string;
  destination: string;
  digest: string;
}

export interface FontAsset extends FontSource {
  licence: FontSource;
}

const plain = (value: string) => typeof value === "string" && /^[A-Za-z0-9_][A-Za-z0-9_./-]*$/.test(value)
  && value.split("/").every(part => part !== "" && part !== "." && part !== ".." && !part.endsWith(".")
    && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i.test(part));

export function renderFontAssets(fonts: FontAsset[] = [], applicationRoot = "."): string {
  if (typeof applicationRoot !== "string" || !/^(?:\.|\.\.(?:\/\.\.)*)$/.test(applicationRoot)) {
    throw new Error("The application root must be the Gradle project directory or an explicit parent");
  }
  if (!Array.isArray(fonts)) throw new Error("Fonts must be a list");
  if (!fonts.length) return "";
  const files = new Map<string, FontSource>();
  const spellings = new Map<string, string>();
  const leaves = new Set<string>();
  const add = (file: FontSource, licence: boolean) => {
    if (!file || typeof file !== "object" || typeof file.source !== "string"
        || !plain(file.source) || !plain(file.destination) || !file.destination.startsWith("fonts/")
        || typeof file.digest !== "string" || !/^[0-9a-f]{64}$/.test(file.digest)) throw new Error("Font sources need safe relative paths and source digests");
    if (licence ? !/(?:\.(?:txt|md)|(?:^|\/)(?:licen[cs]e|copying|ofl|notice))$/i.test(file.destination)
      : !/\.(?:ttf|otf)$/i.test(file.destination)) throw new Error("Android fonts need TrueType or OpenType files and text licences");
    const previous = files.get(file.destination);
    if (licence && previous && previous.source === file.source && previous.digest === file.digest) return;
    const parts = file.destination.split("/");
    for (let count = 1; count <= parts.length; count++) {
      const path = parts.slice(0, count).join("/");
      const key = path.toLowerCase();
      if (spellings.has(key) && (spellings.get(key) !== path || leaves.has(key) || count === parts.length)) {
        throw new Error("Font destinations must not repeat, overlap or use case aliases");
      }
      spellings.set(key, path);
      if (count === parts.length) leaves.add(key);
    }
    files.set(file.destination, { source: file.source, destination: file.destination, digest: file.digest });
  };
  for (const font of fonts) {
    add(font, false);
    add(font.licence, true);
  }
  const prefix = applicationRoot === "." ? "../" : "../" + applicationRoot + "/";
  const entries = [...files.values()].map(file => `    Triple(${JSON.stringify(prefix + file.source)}, ${JSON.stringify(file.destination)}, ${JSON.stringify(file.digest)})`);
  return `
val themeFontFiles = listOf(
${entries.join(",\n")}
)
val checkThemeFontFiles = {
    val root = projectDir.parentFile.toPath().resolve(${JSON.stringify(applicationRoot)}).toAbsolutePath().normalize()
    require(root.toRealPath() == root) { "Font application root must not be redirected" }
    themeFontFiles.forEach { (source, destination, expected) ->
        val path = projectDir.toPath().resolve(source).toAbsolutePath().normalize()
        require(path.startsWith(root)) { "Font source escapes the application" }
        var current = path
        while (current != root) {
            require(!Files.isSymbolicLink(current) && current.toRealPath() == current) {
                "Font source and ancestors must not be redirected"
            }
            current = current.parent
        }
        require(Files.isRegularFile(path, LinkOption.NOFOLLOW_LINKS)) { "Font source must be a file" }
        val bytes = Files.readAllBytes(path)
        require(bytes.isNotEmpty()) { "Font source must not be empty" }
        if (!destination.endsWith(".ttf", ignoreCase = true) && !destination.endsWith(".otf", ignoreCase = true)) {
            require(bytes.toString(Charsets.UTF_8).isNotBlank()) { "Font licence must not be blank" }
        }
        val digest = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
        require(digest == expected) { "Font source digest differs" }
    }
}
checkThemeFontFiles()
val syncThemeFonts by tasks.registering(Sync::class) {
    notCompatibleWithConfigurationCache("Font sources are checked on each build")
    inputs.property("themeFontFiles", themeFontFiles.toString())
    themeFontFiles.forEach { (source, destination, _) ->
        from(source) {
            into(destination.substringBeforeLast("/"))
            rename { destination.substringAfterLast("/") }
        }
    }
    into(layout.buildDirectory.dir("generated/clod-theme-assets"))
    doFirst { checkThemeFontFiles() }
}
android.sourceSets.getByName("main").assets.srcDir(layout.buildDirectory.dir("generated/clod-theme-assets"))
tasks.named("preBuild").configure { dependsOn(syncThemeFonts) }
`;
}
