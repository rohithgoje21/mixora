"""Detection without any downloaded model: script rules, tell-tale letters,
lingua-py (its models ship inside the wheel) and the romanized word list."""

import pytest

from engine_app.detect import Detector


@pytest.fixture(scope="module")
def detector():
    return Detector()  # no IndicLID models installed


@pytest.mark.parametrize(
    "sentence, language",
    [
        ("కష్టపడితే ఏదైనా సాధించవచ్చు.", "Telugu"),
        ("सफलता उन्हीं को मिलती है जो कभी हार नहीं मानते।", "Hindi"),
        ("Nunca dejes de perseguir tus sueños.", "Spanish"),
        ("Le succès vient avec la patience et la persévérance.", "French"),
        ("Wer an sich glaubt, kann Großes erreichen.", "German"),
        ("Every day is a new opportunity to learn something valuable.", "English"),
        ("明日は今日よりもっと良くなるかもしれません。", "Japanese"),
        ("努力是通往成功的关键。", "Chinese (Simplified)"),
        ("الصبر والعمل الجاد يقودان إلى النجاح.", "Arabic"),
        ("포기하지 않으면 언젠가는 꿈을 이룰 수 있습니다.", "Korean"),
    ],
)
def test_the_ten_test_languages(detector, sentence, language):
    assert detector.detect(sentence).language == language


@pytest.mark.parametrize(
    "sentence, language",
    [
        ("ᱥᱟᱱᱛᱟᱲᱤ ᱯᱟᱹᱨᱥᱤ", "Santali"),  # Ol Chiki
        ("ꯃꯤꯇꯩꯂꯣꯟ ꯑꯁꯤ", "Manipuri"),  # Meitei Mayek
        ("ਪੰਜਾਬੀ ਬੋਲੀ", "Punjabi"),  # Gurmukhi
        ("ଓଡ଼ିଆ ଭାଷା", "Odia"),
        ("ಕನ್ನಡ ಭಾಷೆ", "Kannada"),
        ("മലയാളം ഭാഷ", "Malayalam"),
        ("ગુજરાતી ભાષા", "Gujarati"),
        ("தமிழ் மொழி", "Tamil"),
        ("অসমীয়া ভাষাৰ", "Assamese"),  # ৰ is Assamese-only
        ("আমি বাংলায় কথা বলি", "Bengali"),
        ("سنڌي ٻولي ڪافي", "Sindhi"),  # ڪ is Sindhi-only
        ("یہ ایک اچھی کتاب ہے", "Urdu"),  # ے ہ
    ],
)
def test_script_fallbacks(detector, sentence, language):
    assert detector.detect(sentence).language == language


def test_romanized_indian_languages_by_word_list(detector):
    telugu = detector.detect("nenu repu vasthunna, meeru ela unnaru?")
    assert (telugu.language, telugu.romanized, telugu.script) == ("Telugu", True, "Latin")
    assert detector.detect("kya haal hai bhai, sab theek hai?").language == "Hindi"
    assert detector.detect("Every day is a new opportunity.").romanized is False


def test_romanized_uses_indiclid_when_installed():
    class FakeFastText:
        def predict(self, text, k=1):
            return ("__label__tam_Latn", "__label__eng_Latn"), (0.9, 0.1)

    found = Detector(indiclid_roman=FakeFastText()).detect("eppadi irukeenga")
    assert (found.language, found.romanized) == ("Tamil", True)


def test_low_confidence_indiclid_is_ignored():
    class Unsure:
        def predict(self, text, k=1):
            return ("__label__tam_Latn",), (0.3,)

    assert Detector(indiclid_roman=Unsure()).detect("see you tomorrow").language == "English"


def test_native_indiclid_decides_between_devanagari_languages():
    class FakeNative:
        def predict(self, text, k=1):
            return ("__label__nep_Deva", "__label__hin_Deva"), (0.8, 0.2)

    assert Detector(indiclid_native=FakeNative()).detect("म नेपाली हुँ").language == "Nepali"


def test_text_without_letters(detector):
    found = detector.detect("12345 !!! 😀")
    assert found.script is None
