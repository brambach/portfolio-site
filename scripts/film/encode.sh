#!/bin/bash
# encode.sh master.mkv out.mp4 [audio.wav]   H.264 High, yuv420p, CRF 14, faststart; grain tuning keeps the dots' shimmer
# in every P frame, so the loop seam and the frames between keyframes hold the same detail.
set -e
M=$1; O=$2; AU=$3
V=(-vf "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p" -c:v libx264 -profile:v high -preset slower -crf 14 -tune grain -pix_fmt yuv420p
   -x264-params "keyint=960:min-keyint=960:scenecut=0:ipratio=1.1" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -r 60)
if [ -n "$AU" ]; then
  ffmpeg -y -v error -r 60 -i "$M" -i "$AU" "${V[@]}" -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart "$O"
else
  ffmpeg -y -v error -r 60 -i "$M" "${V[@]}" -an -movflags +faststart "$O"
fi
