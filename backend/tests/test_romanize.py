"""Romanization: plain lowercase ASCII that ordinary users can read."""

import pytest

from app.romanize import romanize


@pytest.mark.parametrize(
    ("text", "language", "expected"),
    [
        ("విజయం", "Telugu", "vijayam"),
        ("కష్టపడితే ఏదైనా సాధించవచ్చు.", "Telugu", "kashtapadite edaina sadhinchavachchu."),
        ("सफलता", "Hindi", "saphalta"),
        ("सफलता उन्हीं को मिलती है", "Hindi", "saphalta unhin ko milti hai"),
        ("कमल", "Hindi", "kamal"),
        ("मित्र", "Hindi", "mitra"),  # keeps the "a" after a consonant cluster
        ("வணக்கம்", "Tamil", "vanakkam"),
        ("எப்படி இருக்கீங்க?", "Tamil", "eppadi irukkinga?"),
        ("ਪੰਜਾਬੀ", "Punjabi", "panjabi"),
        ("বাংলা", "Bengali", "bangla"),
        ("ಕನ್ನಡ", "Kannada", "kannada"),
        ("എന്റെ", "Malayalam", "ente"),
    ],
)
def test_indic_samples(text, language, expected):
    assert romanize(text, language) == expected


def test_arabic_is_readable_ascii():
    out = romanize("مرحبا، النجاح", "Arabic")
    assert out.isascii()
    assert out == out.lower()
    assert out.startswith("marhba,")
    assert "alnajah" in out


def test_urdu_aspirated_letters():
    assert romanize("بھائی", "Urdu").startswith("bh")


def test_chinese_pinyin_without_tones():
    assert romanize("你好", "Chinese (Simplified)") == "ni hao"
    assert romanize("努力是关键。", "Chinese (Simplified)") == "nu li shi guan jian."


def test_korean_revised_romanization():
    assert romanize("감사합니다", "Korean") == "gamsahamnida"
    assert romanize("한국어", "Korean") == "hangugeo"


def test_santali_ol_chiki():
    assert romanize("ᱥᱟᱱᱛᱟᱲᱤ", "Santali") == "santari"


def test_latin_text_is_unchanged():
    assert romanize("Hola señor, 123 😀", "Spanish") == "Hola señor, 123 😀"


def test_mixed_scripts_keep_latin_parts():
    assert romanize("Google విజయం", "Telugu") == "Google vijayam"


def test_output_has_no_diacritics_for_every_indian_script():
    samples = ["नेपाली", "অসমীয়া", "ଓଡ଼ିଆ", "ગુજરાતી", "संस्कृतम्", "മലയാളം", "ꯃꯤꯇꯩꯂꯣꯟ", "سنڌي"]
    for sample in samples:
        out = romanize(sample)
        assert out.isascii() and out, sample


def test_romanize_endpoint_keeps_order(client):
    resp = client.post(
        "/romanize", json={"texts": ["విజయం", "Hello", ""], "language": "Telugu"}
    )
    assert resp.status_code == 200
    assert resp.json() == {"romanized": ["vijayam", "Hello", ""]}


def test_romanize_endpoint_limits(client):
    too_many = client.post("/romanize", json={"texts": ["a"] * 51, "language": "Telugu"})
    assert too_many.status_code == 422
    too_long = client.post("/romanize", json={"texts": ["a" * 20001], "language": "Telugu"})
    assert too_long.status_code == 422
    unknown = client.post("/romanize", json={"texts": ["a"], "language": "Klingon"})
    assert unknown.status_code == 422
