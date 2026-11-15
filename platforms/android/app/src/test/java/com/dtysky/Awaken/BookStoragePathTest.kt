package com.dtysky.Awaken

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test

class BookStoragePathTest {
    private val directory = "a".repeat(32) + "/"

    @Test fun preservesExistingFilesThroughThe255ByteLimit() {
        for (title in listOf("Existing title", "a".repeat(250), "书".repeat(83))) {
            val path = directory + title + ".epub"
            assertEquals(path, bookStoragePath(path, "Books"))
        }
    }

    @Test fun measuresUtf8BytesInsteadOfCharacters() {
        for (title in listOf("a".repeat(251), "书".repeat(84), "📖".repeat(63))) {
            assertEquals(directory + "book.epub", bookStoragePath(directory + title + ".epub", "Books"))
        }
    }

    @Test fun keepsLongBooksInSeparateHashDirectories() {
        val name = "书".repeat(100) + ".epub"
        assertNotEquals(bookStoragePath(directory + name, "Books"),
            bookStoragePath("b".repeat(32) + "/" + name, "Books"))
    }

    @Test fun onlyMapsDirectEpubFilesInBookHashDirectories() {
        val name = "书".repeat(100)
        for (path in listOf(directory + name + ".json", "not-a-hash/$name.epub",
            directory + "../$name.epub", directory + "nested/$name.epub", name + ".epub")) {
            assertEquals(path, bookStoragePath(path, "Books"))
        }
        val path = directory + name + ".epub"
        assertEquals(path, bookStoragePath(path, "None"))
        assertEquals(path, bookStoragePath(path, "Settings"))
    }
}
