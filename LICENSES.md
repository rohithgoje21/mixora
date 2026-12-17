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
