#!/usr/bin/env bash
# Descarca modelele EasyOCR necesare pentru ANPR (English, fara GPU)
# Structura asteptata de EasyOCR: models/model/*.pth

set -e

MODELS_DIR="$(dirname "$0")/models/model"
mkdir -p "$MODELS_DIR"

CRAFT_URL="https://github.com/JaidedAI/EasyOCR/releases/download/pre-v1.1.6/craft_mlt_25k.zip"
ENG_URL="https://github.com/JaidedAI/EasyOCR/releases/download/v1.3/english_g2.zip"

echo "==> Download model detectie text (craft_mlt_25k.pth ~83MB)..."
if [ ! -f "$MODELS_DIR/craft_mlt_25k.pth" ]; then
    curl -L "$CRAFT_URL" -o "$MODELS_DIR/craft_mlt_25k.zip"
    unzip -o "$MODELS_DIR/craft_mlt_25k.zip" -d "$MODELS_DIR"
    rm "$MODELS_DIR/craft_mlt_25k.zip"
    echo "    craft_mlt_25k.pth OK"
else
    echo "    craft_mlt_25k.pth deja exista, skip."
fi

echo "==> Download model recunoastere English (english_g2.pth ~92MB)..."
if [ ! -f "$MODELS_DIR/english_g2.pth" ]; then
    curl -L "$ENG_URL" -o "$MODELS_DIR/english_g2.zip"
    unzip -o "$MODELS_DIR/english_g2.zip" -d "$MODELS_DIR"
    rm "$MODELS_DIR/english_g2.zip"
    echo "    english_g2.pth OK"
else
    echo "    english_g2.pth deja exista, skip."
fi

echo ""
echo "Modele salvate in: $MODELS_DIR"
echo "Gata."
