from engine_app.scripts import dominant_script
from engine_app.splitter import split_text

TEST_PARAGRAPH = (
    "కష్టపడితే ఏదైనా సాధించవచ్చు. सफलता उन्हीं को मिलती है जो कभी हार नहीं मानते। "
    "Nunca dejes de perseguir tus sueños. Le succès vient avec la patience et la persévérance. "
    "Wer an sich glaubt, kann Großes erreichen. Every day is a new opportunity to learn "
    "something valuable. 明日は今日よりもっと良くなるかもしれません。努力是通往成功的关键。 "
    "الصبر والعمل الجاد يقودان إلى النجاح. 포기하지 않으면 언젠가는 꿈을 이룰 수 있습니다."
)


def test_splits_the_ten_language_paragraph():
    result = split_text(TEST_PARAGRAPH)
    assert len(result.sentences) == 10
    assert result.sentences[6] == "明日は今日よりもっと良くなるかもしれません。"
    assert result.sentences[7] == "努力是通往成功的关键。"
    # No space between the Japanese and Chinese sentences in the original.
    assert result.separators[6] == ""
    assert result.separators[0] == " "


def test_line_breaks_end_sentences_and_are_kept():
    result = split_text("Hello there\n\nSecond line! Third.\n")
    assert result.sentences == ["Hello there", "Second line!", "Third."]
    assert result.separators == ["\n\n", " ", "\n"]


def test_numbers_urls_and_abbreviations_do_not_split():
    result = split_text("Dr. Rao paid 3.5 lakh at example.com today. Next one?")
    assert result.sentences == ["Dr. Rao paid 3.5 lakh at example.com today.", "Next one?"]


def test_ellipsis_and_closing_quotes_stay_with_the_sentence():
    result = split_text('He said "wait..." Then left.')
    assert result.sentences == ['He said "wait..."', "Then left."]


def test_indic_and_arabic_terminators():
    result = split_text("पहला वाक्य।दूसरा वाक्य॥ هل أنت بخير؟ نعم")
    assert result.sentences == ["पहला वाक्य।", "दूसरा वाक्य॥", "هل أنت بخير؟", "نعم"]


def test_ol_chiki_and_meitei_terminators():
    assert len(split_text("ᱡᱚᱛᱚ ᱫᱤᱱ᱾ᱱᱟᱶᱟ").sentences) == 2
    assert len(split_text("ꯑꯩ ꯌꯥꯝꯅ꯫ꯅꯍꯥꯛ").sentences) == 2


def test_blank_text_has_no_sentences():
    result = split_text("   \n  ")
    assert result.sentences == [] and result.separators == []


def test_dominant_script():
    assert dominant_script("నేను 123") == "Telugu"
    assert dominant_script("明日は今日") == "Japanese"  # kana present
    assert dominant_script("努力是通往成功的关键") == "Chinese"
    assert dominant_script("ᱥᱟᱱᱛᱟᱲᱤ") == "Ol Chiki"
    assert dominant_script("ꯃꯤꯇꯩꯂꯣꯟ") == "Meitei Mayek"
    assert dominant_script("ਪੰਜਾਬੀ") == "Gurmukhi"
    assert dominant_script("123 !!! 😀") is None
