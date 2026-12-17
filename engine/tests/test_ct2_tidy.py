from engine_app.ct2_models import _tidy


def test_spaces_between_japanese_words_are_removed():
    assert _tidy("毎日 が 新しい 機会 です。", "ja") == "毎日が新しい機会です。"


def test_latin_words_inside_japanese_keep_their_space():
    assert _tidy("私 は iPhone を 使う", "ja") == "私は iPhone を使う"


def test_other_languages_are_untouched():
    assert _tidy("Never stop chasing your dreams.", "es") == "Never stop chasing your dreams."
