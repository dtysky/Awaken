package com.dtysky.Awaken

// Each MD5 directory contains one EPUB. Keep existing short filenames, but use
// a fixed basename when the full title exceeds Android's 255-byte NAME_MAX.
internal fun bookStoragePath(path: String, base: String): String {
    if (base != "Books") return path
    val separator = path.indexOf('/')
    if (separator != 32 || !path.substring(0, separator).matches(Regex("[a-fA-F0-9]{32}"))) return path
    val filename = path.substring(separator + 1)
    if (filename.contains('/') || !filename.endsWith(".epub")) return path
    return if (filename.toByteArray(Charsets.UTF_8).size > 255) {
        path.substring(0, separator + 1) + "book.epub"
    } else path
}
