# Third-party licences (backend, Version 2)

Every library, tool, model and data file added to the backend for
Version 2, with its licence. All are free for commercial use. **None is
AGPL, GPL-only or non-commercial (CC-BY-NC).** PyMuPDF was deliberately
not used because it is AGPL; pykakasi and cutlet were not used (pykakasi
is GPL; cutlet's dependency `mojimoji` does not build on our dev setup) --
Japanese romaji uses fugashi readings and our own kana table instead.

Licences were read from each package's own metadata (`License` /
`License-Expression` / classifiers) on 2026-12-17.

## Python packages (`backend/requirements.txt`)

| Package | Used for | Licence | Link |
|---|---|---|---|
| python-multipart | File uploads (multipart/form-data) | Apache-2.0 | https://github.com/Kludex/python-multipart |
| Pillow | Opening images, EXIF rotation | MIT-CMU (HPND) | https://github.com/python-pillow/Pillow |
| NumPy | Image arrays | BSD-3-Clause (+ 0BSD/MIT/Zlib parts) | https://github.com/numpy/numpy |
| opencv-python-headless | Grayscale, CLAHE contrast, resizing | Apache-2.0 (wheel bundles FFmpeg, LGPL-2.1, dynamically linked) | https://github.com/opencv/opencv-python |
| pytesseract | Python wrapper for Tesseract | Apache-2.0 | https://github.com/madmaze/pytesseract |
| pypdf | PDF text layer | BSD-3-Clause | https://github.com/py-pdf/pypdf |
| pypdfium2 | Rendering scanned PDF pages for OCR | Apache-2.0 or BSD-3-Clause (PDFium: BSD-3-Clause) | https://github.com/pypdfium2-team/pypdfium2 |
| python-docx | Reading and writing .docx | MIT | https://github.com/python-openxml/python-docx |
| lxml (via python-docx) | XML for .docx | BSD-3-Clause | https://github.com/lxml/lxml |
| jieba | Chinese word segmentation for /words | MIT | https://github.com/fxsjy/jieba |
| pypinyin | Chinese romanization (pinyin) | MIT | https://github.com/mozillazg/python-pinyin |
| fugashi | Japanese segmentation and readings (MeCab wrapper) | MIT (bundled MeCab: BSD-3-Clause) | https://github.com/polm/fugashi |
| unidic-lite | Japanese dictionary for fugashi | MIT (package); UniDic data BSD-3-Clause (UniDic is triple-licensed BSD/GPL/LGPL -- we use it under BSD) | https://github.com/polm/unidic-lite |
| faster-whisper | Speech to text (only if `WHISPER_ENABLED=true`) | MIT | https://github.com/SYSTRAN/faster-whisper |
| ctranslate2 (via faster-whisper) | Whisper inference engine | MIT | https://github.com/OpenNMT/CTranslate2 |
| av / PyAV (via faster-whisper) | Audio decoding | BSD-3-Clause (wheel bundles FFmpeg, LGPL-2.1, dynamically linked) | https://github.com/PyAV-Org/PyAV |
| onnxruntime (via faster-whisper) | Voice-activity detection model | MIT | https://github.com/microsoft/onnxruntime |
| tokenizers (via faster-whisper) | Whisper tokenizer | Apache-2.0 | https://github.com/huggingface/tokenizers |
| huggingface_hub (via faster-whisper) | Downloading the Whisper model | Apache-2.0 | https://github.com/huggingface/huggingface_hub |
| httpx | Calls the self-hosted engine service (`TRANSLATION_ENGINE=opensource`) | BSD-3-Clause | https://github.com/encode/httpx |
| tqdm, protobuf, flatbuffers, filelock, fsspec (transitive) | Support libraries | MPL-2.0 AND MIT / BSD-3-Clause / Apache-2.0 / MIT / BSD-3-Clause | PyPI pages of each |

## System tools in the Docker image

| Tool | Used for | Licence | Link |
|---|---|---|---|
| Tesseract OCR (`tesseract-ocr`, Debian) | Reading text in photos and scanned PDFs | Apache-2.0 | https://github.com/tesseract-ocr/tesseract |
| Tesseract language data (`tesseract-ocr-*`: eng, tel, tam, kan, mal, hin, mar, ben, guj, urd, ara, chi-sim, jpn, kor, spa, fra, deu, asm, nep, ori, pan, san, snd, osd) | Trained models per language/script | Apache-2.0 | https://github.com/tesseract-ocr/tessdata_fast |

## Models (downloaded at runtime, not in the image)

| Model | Used for | Licence | Link |
|---|---|---|---|
| Whisper (OpenAI), CTranslate2 conversion `Systran/faster-whisper-<size>` | Speech to text, only if `WHISPER_ENABLED=true` | MIT | https://github.com/openai/whisper, https://huggingface.co/Systran/faster-whisper-small |
| Silero VAD (bundled in faster-whisper) | Skipping silence | MIT | https://github.com/snakers4/silero-vad |

## Our own code (part of this repository, no third-party licence)

Romanization tables and rules for Indic scripts (`app/romanize/brahmic.py`,
`indic_sounds.py`), Perso-Arabic (`arabic.py`), Hangul (`hangul.py`), Ol
Chiki and Meitei Mayek (`small_scripts.py`), and the Japanese kana table
(`japanese.py`). Whisper's language-name table (`app/media/whisper_languages.py`)
is copied from OpenAI Whisper (MIT).

## Self-hosted open-source engine (`engine/`, Prompt 13)

Only used when you self-host with `docker-compose.selfhost.yml`
(`TRANSLATION_ENGINE=opensource`); the default Render deployment does not
include any of it. Licences read from each package's metadata and each
model's card/repository on 2026-12-17. **All allow commercial use; none
is non-commercial (CC-BY-NC) or AGPL.**

**NLLB-200 is NOT used.** Meta's NLLB-200 weights are CC-BY-NC 4.0
(non-commercial), so every pair it would have covered goes through
IndicTrans2 and Opus-MT instead, pivoting through English where there is
no direct model.

### Models (downloaded by the one-off `engine-setup` step into a Docker volume; never in git or in an image)

| Model | Used for | Licence | Link |
|---|---|---|---|
| AI4Bharat IndicTrans2 `indictrans2-en-indic-dist-200M` | English -> 22 Indian languages | MIT | https://huggingface.co/ai4bharat/indictrans2-en-indic-dist-200M |
| AI4Bharat IndicTrans2 `indictrans2-indic-en-dist-200M` | 22 Indian languages -> English | MIT | https://huggingface.co/ai4bharat/indictrans2-indic-en-dist-200M |
| AI4Bharat IndicTrans2 `indictrans2-indic-indic-dist-320M` (optional) | Indian <-> Indian directly | MIT | https://huggingface.co/ai4bharat/indictrans2-indic-indic-dist-320M |
| Helsinki-NLP `opus-mt-en-es`, `opus-mt-es-en` | English <-> Spanish | Apache-2.0 | https://huggingface.co/Helsinki-NLP/opus-mt-en-es |
| Helsinki-NLP `opus-mt-en-fr`, `opus-mt-fr-en` | English <-> French | Apache-2.0 | https://huggingface.co/Helsinki-NLP/opus-mt-en-fr |
| Helsinki-NLP `opus-mt-en-de` | English -> German | CC-BY-4.0 | https://huggingface.co/Helsinki-NLP/opus-mt-en-de |
| Helsinki-NLP `opus-mt-de-en` | German -> English | Apache-2.0 | https://huggingface.co/Helsinki-NLP/opus-mt-de-en |
| Helsinki-NLP `opus-mt-en-zh` | English -> Chinese (Simplified) | Apache-2.0 | https://huggingface.co/Helsinki-NLP/opus-mt-en-zh |
| Helsinki-NLP `opus-mt-zh-en` | Chinese -> English | CC-BY-4.0 | https://huggingface.co/Helsinki-NLP/opus-mt-zh-en |
| Helsinki-NLP `opus-tatoeba-en-ja` | English -> Japanese (`opus-mt-en-jap` is Bible-only, not used) | Apache-2.0 | https://huggingface.co/Helsinki-NLP/opus-tatoeba-en-ja |
| Helsinki-NLP `opus-mt-ja-en` | Japanese -> English | Apache-2.0 | https://huggingface.co/Helsinki-NLP/opus-mt-ja-en |
| Helsinki-NLP `opus-mt-tc-big-en-ko` | English -> Korean (no `opus-mt-en-ko` exists) | CC-BY-4.0 | https://huggingface.co/Helsinki-NLP/opus-mt-tc-big-en-ko |
| Helsinki-NLP `opus-mt-ko-en` | Korean -> English | Apache-2.0 | https://huggingface.co/Helsinki-NLP/opus-mt-ko-en |
| Helsinki-NLP `opus-mt-en-ar`, `opus-mt-ar-en` | English <-> Arabic | Apache-2.0 | https://huggingface.co/Helsinki-NLP/opus-mt-en-ar |
| AI4Bharat IndicLID (`indiclid-ftn`, `indiclid-ftr` fastText models; the IndicBERT stage is not used) | Language ID for Indian scripts and romanized Indian text | MIT | https://github.com/AI4Bharat/IndicLID |
| AI4Bharat IndicXlit (`indicxlit-en-indic-v1.0`) | Romanized Indian text -> native script | MIT | https://github.com/AI4Bharat/IndicXlit |

**Attribution (CC-BY-4.0):** `opus-mt-en-de`, `opus-mt-zh-en` and
`opus-mt-tc-big-en-ko` are by the Language Technology Research Group at
the University of Helsinki (Tiedemann & Thottingal, "OPUS-MT -- Building
open translation services for the World", EAMT 2020), licensed CC-BY-4.0.
Converted to CTranslate2 int8 (a modification). Keep this credit wherever
the engine is offered to others (e.g. an "About / licences" screen).

All models are converted to CTranslate2 int8 by the setup step. Opus-MT
uses CTranslate2's own converter; IndicTrans2 and IndicXlit use our own
converter (`engine/setup_models/fairseq_spec.py`), because CTranslate2's
converters don't support their architectures and fairseq does not install
on Python 3.12.

### Python packages -- engine service (`engine/requirements.txt`)

| Package | Used for | Licence | Link |
|---|---|---|---|
| ctranslate2 | Running the models (CPU, int8) | MIT | https://github.com/OpenNMT/CTranslate2 |
| sentencepiece | Model tokenizers | Apache-2.0 | https://github.com/google/sentencepiece |
| lingua-language-detector (lingua-py, incl. its bundled language models) | Language detection | Apache-2.0 | https://github.com/pemistahl/lingua-py |
| fasttext-predict | Running IndicLID's fastText models | MIT | https://github.com/searxng/fasttext-predict |
| indic-nlp-library (installed without its optional deps) | Indic normalisation and tokenisation for IndicTrans2 | MIT | https://github.com/anoopkunchukuttan/indic_nlp_library |
| sacremoses | English normalisation/tokenisation for IndicTrans2 | MIT | https://github.com/hplt-project/sacremoses |
| regex | Patterns in the IndicTrans2 pre-processing | Apache-2.0 AND CNRI-Python | https://github.com/mrabarnett/mrab-regex |
| fastapi, pydantic, uvicorn | The engine's small HTTP API | MIT, MIT, BSD-3-Clause | PyPI pages of each |
| numpy | Arrays (CTranslate2 dependency) | BSD-3-Clause (+ 0BSD/MIT/Zlib/CC0 parts) | https://github.com/numpy/numpy |
| click, joblib, tqdm (via sacremoses) | Support libraries | BSD-3-Clause, BSD-3-Clause, MPL-2.0 AND MIT | PyPI pages of each |

Ported code: `engine/engine_app/indic_processor.py` is a port of
IndicTransToolkit's `IndicProcessor` (MIT,
https://github.com/VarunGumma/IndicTransToolkit), and its Brahmic script
converter copies the logic of indic-nlp-library's
`UnicodeIndicTransliterator` (MIT). The toolkit itself is not installed:
it has no Linux Arm wheels and pulls in transformers.

### Python packages -- one-off setup image only (`engine/requirements-setup.txt`)

| Package | Used for | Licence | Link |
|---|---|---|---|
| PyTorch (CPU build) | Reading `pytorch_model.bin` checkpoints during conversion | BSD-style (metadata: Apache-2.0 AND BSD-2/3-Clause AND MIT AND others, all permissive) | https://github.com/pytorch/pytorch |
| transformers | Loading Opus-MT for CTranslate2's converter | Apache-2.0 | https://github.com/huggingface/transformers |
| huggingface_hub | Downloading models | Apache-2.0 | https://github.com/huggingface/huggingface_hub |
| safetensors | Reading `model.safetensors` checkpoints | Apache-2.0 | https://github.com/huggingface/safetensors |
| protobuf | Tokenizer loading | BSD-3-Clause | https://github.com/protocolbuffers/protobuf |

### Server software (`docker-compose.selfhost.yml`)

| Tool | Used for | Licence | Link |
|---|---|---|---|
| Caddy (`caddy:2` image) | HTTPS reverse proxy, automatic certificates | Apache-2.0 | https://github.com/caddyserver/caddy |
| Let's Encrypt | Free TLS certificates (a free service, not software we ship) | -- | https://letsencrypt.org |
| DuckDNS (suggested) | Free subdomain (a free service) | -- | https://www.duckdns.org |
