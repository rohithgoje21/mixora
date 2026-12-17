import pytest

# This is the doc's 10-language test paragraph (CLAUDE.md "Test text").
TEST_PARAGRAPH = (
    "కష్టపడితే ఏదైనా సాధించవచ్చు. "
    "सफलता उन्हीं को मिलती है जो कभी हार नहीं मानते। "
    "Nunca dejes de perseguir tus sueños. "
    "Le succès vient avec la patience et la persévérance. "
    "Wer an sich glaubt, kann Großes erreichen. "
    "Every day is a new opportunity to learn something valuable. "
    "明日は今日よりもっと良くなるかもしれません。"
    "努力是通往成功的关键。 "
    "الصبر والعمل الجاد يقودان إلى النجاح. "
    "포기하지 않으면 언젠가는 꿈을 이룰 수 있습니다."
)


@pytest.mark.live
def test_live_translation_detects_at_least_8_languages(client):
    resp = client.post(
        "/translate", json={"text": TEST_PARAGRAPH, "target_language": "English"}
    )
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["detected_languages"]) >= 8
