"""The 30 target languages: the 22 scheduled languages of India first, then
8 others. `bcp47` is used by the app for text-to-speech; `script` is the
script the language is written in when we translate INTO it."""

from app.models import Language


def _indian(name: str, native: str, bcp47: str, script: str, beta: bool = False) -> Language:
    return Language(
        name=name, native_name=native, bcp47=bcp47, script=script, group="indian", beta=beta
    )


def _other(name: str, native: str, bcp47: str, script: str) -> Language:
    return Language(
        name=name, native_name=native, bcp47=bcp47, script=script, group="other", beta=False
    )


SUPPORTED_LANGUAGES: list[Language] = [
    _indian("Telugu", "తెలుగు", "te-IN", "Telugu"),
    _indian("Hindi", "हिन्दी", "hi-IN", "Devanagari"),
    _indian("Tamil", "தமிழ்", "ta-IN", "Tamil"),
    _indian("Kannada", "ಕನ್ನಡ", "kn-IN", "Kannada"),
    _indian("Malayalam", "മലയാളം", "ml-IN", "Malayalam"),
    _indian("Marathi", "मराठी", "mr-IN", "Devanagari"),
    _indian("Bengali", "বাংলা", "bn-IN", "Bengali"),
    _indian("Gujarati", "ગુજરાતી", "gu-IN", "Gujarati"),
    _indian("Urdu", "اردو", "ur-IN", "Arabic"),
    _indian("Assamese", "অসমীয়া", "as-IN", "Bengali"),
    _indian("Bodo", "बड़ो", "brx-IN", "Devanagari", beta=True),
    _indian("Dogri", "डोगरी", "doi-IN", "Devanagari", beta=True),
    _indian("Kashmiri", "کٲشُر", "ks-IN", "Arabic", beta=True),
    _indian("Konkani", "कोंकणी", "kok-IN", "Devanagari", beta=True),
    _indian("Maithili", "मैथिली", "mai-IN", "Devanagari", beta=True),
    _indian("Manipuri", "মৈতৈলোন্", "mni-IN", "Bengali", beta=True),
    _indian("Nepali", "नेपाली", "ne-NP", "Devanagari"),
    _indian("Odia", "ଓଡ଼ିଆ", "or-IN", "Odia"),
    _indian("Punjabi", "ਪੰਜਾਬੀ", "pa-IN", "Gurmukhi"),
    _indian("Sanskrit", "संस्कृतम्", "sa-IN", "Devanagari"),
    _indian("Santali", "ᱥᱟᱱᱛᱟᱲᱤ", "sat-IN", "Ol Chiki", beta=True),
    _indian("Sindhi", "سنڌي", "sd-IN", "Arabic", beta=True),
    _other("English", "English", "en-IN", "Latin"),
    _other("Spanish", "Español", "es-ES", "Latin"),
    _other("French", "Français", "fr-FR", "Latin"),
    _other("German", "Deutsch", "de-DE", "Latin"),
    _other("Japanese", "日本語", "ja-JP", "Japanese"),
    _other("Chinese (Simplified)", "中文", "zh-CN", "Han (Simplified)"),
    _other("Korean", "한국어", "ko-KR", "Hangul"),
    _other("Arabic", "العربية", "ar-SA", "Arabic"),
]

SUPPORTED_LANGUAGE_NAMES: set[str] = {lang.name for lang in SUPPORTED_LANGUAGES}
LANGUAGES_BY_NAME: dict[str, Language] = {lang.name: lang for lang in SUPPORTED_LANGUAGES}

# ISO 639 code (the part of bcp47 before "-") -> our language name, e.g. "te" -> "Telugu".
NAME_BY_CODE: dict[str, str] = {lang.bcp47.split("-")[0]: lang.name for lang in SUPPORTED_LANGUAGES}


def is_latin_script(language: str) -> bool:
    lang = LANGUAGES_BY_NAME.get(language)
    return lang is not None and lang.script == "Latin"


def typed_in_english_letters(text: str, language: str) -> bool:
    """True when a language that has its own script (Telugu, Hindi...) was
    typed in English letters, e.g. "nenu office ki vasthunna" (Tenglish)."""

    lang = LANGUAGES_BY_NAME.get(language)
    if lang is None or lang.script == "Latin":
        return False
    letters = [c for c in text if c.isalpha()]
    if not letters:
        return False
    latin = sum(1 for c in letters if c < "\u0250")  # Basic Latin + Latin-1/Extended
    return latin / len(letters) >= 0.6
