from huggingface_hub import snapshot_download

# Indic Tiny TTS Gujarati, CC-BY-4.0, sulabhkatiyar / AI4Bharat Rasa.
# Download only model assets and inference package, never applicant data.
snapshot_download("sulabhkatiyar/indic-tiny-tts-gujarati",
                  local_dir="/models/gujarati-tts",
                  allow_patterns=["*.json", "**/*.py", "onnx/*", "**/*.tsv.gz",
                                  "**/*.txt", "LICENSE*", "README.md"])
