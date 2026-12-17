from engine_app.protect import protect


def test_link_and_emoji_only_sentence_has_nothing_to_translate():
    kept = protect("🚀 https://example.com")
    assert kept.core == ""
    assert kept.wrap("anything") == "🚀 https://example.com"


def test_trailing_link_and_leading_emoji_are_put_back():
    kept = protect("🎉 Happy birthday! https://example.com/a?b=1")
    assert kept.core == "Happy birthday!"
    assert kept.wrap("¡Feliz cumpleaños!") == "🎉 ¡Feliz cumpleaños! https://example.com/a?b=1"


def test_email_at_the_end_is_kept():
    kept = protect("Write to me at someone@example.org")
    assert kept.core == "Write to me at"
    assert kept.suffix == " someone@example.org"


def test_plain_sentence_is_unchanged():
    kept = protect("Every day is a new opportunity.")
    assert (kept.prefix, kept.core, kept.suffix) == ("", "Every day is a new opportunity.", "")
    assert kept.wrap("x") == "x"


def test_emoji_with_skin_tone_and_joiner_is_one_piece():
    kept = protect("👍🏽👨‍👩‍👧 good")
    assert kept.core == "good"
