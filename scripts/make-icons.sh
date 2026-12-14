#!/usr/bin/env bash
# Regenerates every launcher icon and splash bitmap from the hand-built ei
# wordmark. Run from the repo root: bash scripts/make-icons.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RES="$ROOT/android/app/src/main/res"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

WORDMARK="$ROOT/public/brand/ei-wordmark.svg"

# Master square icon: black field, wordmark at 64% width, accent dot.
convert -size 1024x1024 xc:'#000000' \
  \( "$WORDMARK" -background none -resize 640x \) -geometry +192+332 -composite \
  "$TMP/icon.png"

# Round icon: same art clipped to a circle with a 6% inset.
convert -size 1024x1024 xc:none -fill white -draw "circle 512,512 512,60" "$TMP/mask.png"
convert "$TMP/icon.png" "$TMP/mask.png" -alpha off -compose CopyOpacity -composite "$TMP/icon-round.png"

# Legacy launcher bitmaps (all densities).
for pair in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
  d="${pair%%:*}"; s="${pair##*:}"
  convert "$TMP/icon.png" -resize "${s}x${s}" -depth 8 -colorspace sRGB "$RES/mipmap-$d/ic_launcher.png"
  convert "$TMP/icon-round.png" -resize "${s}x${s}" -depth 8 -colorspace sRGB "$RES/mipmap-$d/ic_launcher_round.png"
done

# Splash screens: black, wordmark centred, generous margins.
splash() { # out w h
  convert -size "$2x$3" xc:'#000000' \
    \( "$WORDMARK" -background none -resize "$4x" \) \
    -gravity center -composite -depth 8 -colorspace sRGB "$1"
}
splash "$RES/drawable/splash.png" 480 320 200
for pair in mdpi:320:480 hdpi:480:800 xhdpi:720:1280 xxhdpi:960:1600 xxxhdpi:1280:1920; do
  IFS=: read -r d w h <<<"$pair"
  splash "$RES/drawable-port-$d/splash.png" "$w" "$h" "$((w * 2 / 5))"
  splash "$RES/drawable-land-$d/splash.png" "$h" "$w" "$((h * 2 / 5))"
done

# Adaptive icon foreground vector, 108x108 with the wordmark inside the safe zone.
cat > "$RES/drawable-v24/ic_launcher_foreground.xml" <<'XML'
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportHeight="108"
    android:viewportWidth="108">
    <group
        android:translateX="20"
        android:translateY="37"
        android:scaleX="0.2833"
        android:scaleY="0.2833">
        <path
            android:pathData="M 30 74 C 30 47, 74 33, 87 55 C 97 72, 68 88, 43 79 C 61 92, 94 89, 112 72 C 120 63, 127 47, 134 30 C 136 50, 136 65, 135 77 C 134 86, 141 90, 151 84"
            android:strokeColor="#EDEDED"
            android:strokeWidth="10"
            android:strokeLineCap="round"
            android:strokeLineJoin="round"
            android:fillColor="#00000000" />
        <path
            android:pathData="M 130.5 17 a 6.5 6.5 0 1 0 13 0 a 6.5 6.5 0 1 0 -13 0"
            android:fillColor="#E3B25C" />
    </group>
</vector>
XML

# Background must be true black.
cat > "$RES/values/ic_launcher_background.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#000000</color>
</resources>
XML

# Adaptive icons point at the vector foreground, not the removed stock PNGs.
cat > "$RES/mipmap-anydpi-v26/ic_launcher.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@drawable/ic_launcher_foreground"/>
</adaptive-icon>
XML
cp "$RES/mipmap-anydpi-v26/ic_launcher.xml" "$RES/mipmap-anydpi-v26/ic_launcher_round.xml"

rm -f "$RES"/mipmap-*/ic_launcher_foreground.png

echo "icons and splashes regenerated"
