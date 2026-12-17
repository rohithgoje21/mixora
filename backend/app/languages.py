"""The 17 target languages the app supports, with native names and BCP-47
codes for text-to-speech."""

from app.models import Language

SUPPORTED_LANGUAGES: list[Language] = [
    Language(name="English", native_name="English", bcp47="en-IN"),
    Language(name="Telugu", native_name="తెలుగు", bcp47="te-IN"),
    Language(name="Hindi", native_name="हिन्दी", bcp47="hi-IN"),
    Language(name="Tamil", native_name="தமிழ்", bcp47="ta-IN"),
    Language(name="Kannada", native_name="ಕನ್ನಡ", bcp47="kn-IN"),
    Language(name="Malayalam", native_name="മലയാളം", bcp47="ml-IN"),
    Language(name="Marathi", native_name="मराठी", bcp47="mr-IN"),
    Language(name="Bengali", native_name="বাংলা", bcp47="bn-IN"),
    Language(name="Gujarati", native_name="ગુજરાતી", bcp47="gu-IN"),
    Language(name="Urdu", native_name="اردو", bcp47="ur-IN"),
    Language(name="Spanish", native_name="Español", bcp47="es-ES"),
    Language(name="French", native_name="Français", bcp47="fr-FR"),
    Language(name="German", native_name="Deutsch", bcp47="de-DE"),
    Language(name="Japanese", native_name="日本語", bcp47="ja-JP"),
    Language(name="Chinese (Simplified)", native_name="中文", bcp47="zh-CN"),
    Language(name="Korean", native_name="한국어", bcp47="ko-KR"),
    Language(name="Arabic", native_name="العربية", bcp47="ar-SA"),
]

SUPPORTED_LANGUAGE_NAMES: set[str] = {lang.name for lang in SUPPORTED_LANGUAGES}
