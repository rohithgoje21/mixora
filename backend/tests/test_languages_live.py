"""One sentence per new language: does the real model detect it? Live --
skipped by default; run with `pytest -m live` (free tier: rate limited)."""

import pytest

NEW_LANGUAGE_SENTENCES = [
    ("Assamese", "মই ভাত খাবলৈ ভাল পাওঁ আৰু মোৰ ঘৰ গুৱাহাটীত।"),
    ("Bodo", "आं नोंथांखौ मोजां मोनो। आंनि मुं राजु।"),
    ("Dogri", "मेरा नां राजू ऐ ते मैं जम्मू दा रौहने आला आं।"),
    ("Kashmiri", "بہٕ چھُس کٲشِر بولان تہٕ مےٚ چھےٚ سرینگر روزان۔"),
    ("Konkani", "म्हजें नांव राजू आनी हांव गोंयांत रावता।"),
    ("Maithili", "हमर नाम राजू अछि आ हम दरभंगा मे रहैत छी।"),
    ("Manipuri", "ꯑꯩꯒꯤ ꯃꯤꯡꯗꯤ ꯔꯥꯖꯨ ꯑꯣꯏ ꯑꯃꯁꯨꯡ ꯑꯩ ꯏꯝꯐꯥꯂꯗꯥ ꯂꯩ꯫"),
    ("Nepali", "मेरो नाम राजु हो र म काठमाडौंमा बस्छु।"),
    ("Odia", "ମୋ ନାମ ରାଜୁ ଏବଂ ମୁଁ ଭୁବନେଶ୍ୱରରେ ରହେ।"),
    ("Punjabi", "ਮੇਰਾ ਨਾਮ ਰਾਜੂ ਹੈ ਅਤੇ ਮੈਂ ਅੰਮ੍ਰਿਤਸਰ ਵਿੱਚ ਰਹਿੰਦਾ ਹਾਂ।"),
    ("Sanskrit", "मम नाम राजुः अस्ति। अहं संस्कृतं पठामि।"),
    ("Santali", "ᱤᱧᱟᱜ ᱧᱩᱛᱩᱢ ᱨᱟᱡᱩ ᱠᱟᱱᱟ ᱾"),
    ("Sindhi", "منهنجو نالو راجو آهي ۽ مان ڪراچي ۾ رهندو آهيان."),
]


@pytest.mark.live
@pytest.mark.parametrize(("language", "sentence"), NEW_LANGUAGE_SENTENCES)
def test_live_detects_new_language(client, language, sentence):
    resp = client.post("/translate", json={"text": sentence, "target_language": "English"})
    assert resp.status_code == 200
    assert language in resp.json()["detected_languages"]


@pytest.mark.live
def test_live_detects_shahmukhi_punjabi(client):
    resp = client.post(
        "/translate", json={"text": "میرا ناں راجو اے تے میں لہور رہندا ہاں۔", "target_language": "English"}
    )
    assert resp.status_code == 200
    assert "Punjabi" in resp.json()["detected_languages"]


@pytest.mark.live
def test_live_translates_into_new_language(client):
    resp = client.post("/translate", json={"text": "Good morning", "target_language": "Santali"})
    assert resp.status_code == 200
    assert any(0x1C50 <= ord(c) <= 0x1C7F for c in resp.json()["translation"])
