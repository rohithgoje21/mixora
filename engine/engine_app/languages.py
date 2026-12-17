"""The backend's 30 language names, and the codes each model family uses.

IndicTrans2 covers English + the 22 scheduled languages of India (FLORES
codes such as tel_Telu). Opus-MT covers the other languages to and from
English (ISO codes such as es)."""

ENGLISH = "English"

# Our name -> IndicTrans2 (FLORES-200 style) code, in the script we write
# the language in when translating INTO it.
INDIC_CODES: dict[str, str] = {
    "Telugu": "tel_Telu",
    "Hindi": "hin_Deva",
    "Tamil": "tam_Taml",
    "Kannada": "kan_Knda",
    "Malayalam": "mal_Mlym",
    "Marathi": "mar_Deva",
    "Bengali": "ben_Beng",
    "Gujarati": "guj_Gujr",
    "Urdu": "urd_Arab",
    "Assamese": "asm_Beng",
    "Bodo": "brx_Deva",
    "Dogri": "doi_Deva",
    "Kashmiri": "kas_Arab",
    "Konkani": "gom_Deva",
    "Maithili": "mai_Deva",
    "Manipuri": "mni_Beng",
    "Nepali": "npi_Deva",
    "Odia": "ory_Orya",
    "Punjabi": "pan_Guru",
    "Sanskrit": "san_Deva",
    "Santali": "sat_Olck",
    "Sindhi": "snd_Arab",
}
ENGLISH_CODE = "eng_Latn"

# Source-side code when the sentence is in another script than the default
# above (Manipuri typed in Meitei Mayek, Kashmiri/Sindhi in Devanagari).
INDIC_SOURCE_CODE_BY_SCRIPT: dict[tuple[str, str], str] = {
    ("Manipuri", "Meitei Mayek"): "mni_Mtei",
    ("Kashmiri", "Devanagari"): "kas_Deva",
    ("Sindhi", "Devanagari"): "snd_Deva",
}

# Our name -> ISO 639-1 code used in Opus-MT model names.
OTHER_CODES: dict[str, str] = {
    "Spanish": "es",
    "French": "fr",
    "German": "de",
    "Japanese": "ja",
    "Chinese (Simplified)": "zh",
    "Korean": "ko",
    "Arabic": "ar",
}

ALL_LANGUAGES: list[str] = [*INDIC_CODES, ENGLISH, *OTHER_CODES]

# Written without spaces between sentences/words.
NO_SPACE_LANGUAGES = {"Japanese", "Chinese (Simplified)"}


def is_indic(language: str) -> bool:
    return language in INDIC_CODES


def is_other(language: str) -> bool:
    return language in OTHER_CODES


def indic_source_code(language: str, script: str | None) -> str:
    return INDIC_SOURCE_CODE_BY_SCRIPT.get((language, script or ""), INDIC_CODES[language])
