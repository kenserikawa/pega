#!/usr/bin/env bash
# Prepara los efectos de sonido (assets/fx/*.mp3) a partir de los originales descargados de myinstants.com.
# Uso (desde source/): herramientas/efectos.sh <carpeta con los .mp3 originales>
# A cada uno: fuera los silencios, un solo canal, el mismo volumen percibido (OBJETIVO, en LUFS del momento más fuerte) y sin picos por encima de TECHO dB.
# Lo fuerte que suena cada uno en el juego se decide después, en `efectos` de ajustes.ts.
set -euo pipefail
DE=$(realpath "$1"); A=$(realpath "$(dirname "$0")/../../assets")/fx; T=$(mktemp -d)
OBJETIVO=-18; TECHO=-2
mkdir -p "$A"
# El momento (0,4 s) más fuerte, en LUFS: sirve igual para un golpe que para una frase.
fuerte() { ffmpeg -hide_banner -nostats -i "$1" -af "apad=pad_dur=1,ebur128=framelog=info" -f null - 2>&1 | grep -oE ' M: *-?[0-9.]+' | awk -F: '{v=$2+0; if (NR==1||v>m) m=v} END {print m}'; }
# hacer <salida> <original> <desde> <hasta> [filtros de más]
hacer() {
 ffmpeg -v error -y -i "$DE/$2.mp3" -af "atrim=$3:$4,asetpts=PTS-STARTPTS,aresample=44100,aformat=channel_layouts=mono${5:+,$5}" "$T/$1.wav"
 local sube; sube=$(awk -v o=$OBJETIVO -v m="$(fuerte "$T/$1.wav")" 'BEGIN {print o-m}')
 ffmpeg -v error -y -i "$T/$1.wav" -af "volume=${sube}dB,alimiter=level=false:attack=2:release=40:limit=$(awk -v t=$TECHO 'BEGIN {print 10^(t/20)}')" -c:a libmp3lame -b:a 64k -map_metadata -1 "$A/$1.mp3"
 echo "$1: ${sube} dB"
}
hacer cuerpo-a  body-impact-30228 0.105 0.76 "afade=t=out:st=0.55:d=0.1"
hacer cuerpo-b  body-hit-sound-effect-36071 0 0.3
hacer seco      "golpe-seco-87687" 0.23 0.8 "afade=t=out:st=0.4:d=0.17"
hacer esquinazo-a lata-btch-33638 0 1.3
hacer esquinazo-b lata-b-tch-42266 0 1.69 "afade=t=out:st=1.5:d=0.19"
hacer ohno      oh-noo-steel 0 0.98
hacer llamada   noo-la-policia-63727 0 8 "afade=t=out:st=7:d=1"
hacer porra-a   bongo-hit-57438 0 0.47 "afade=t=out:st=0.35:d=0.12"
hacer porra-b   bamboo-hit-18672 0 0.42
hacer secreta   policial-disfarcado-completo-40036 3.18 6.3 "afade=t=in:d=0.02,afade=t=out:st=3.04:d=0.08" # solo «policial disfarçado»: ni lo de antes ni la coletilla
hacer privado   hit-da-roads-dude-this-is-a-private-property-4064 0 5.04
# La sirena da vueltas sin que se note: 4 s con el final fundido en el principio, y un trozo de más a cada lado porque el mp3 mete silencio en los extremos.
mono=aresample=44100,aformat=sample_fmts=s16:channel_layouts=mono
ffmpeg -v error -y -i "$DE/sirena-de-policia-mp3-20750.mp3" -af "atrim=0.3:4.3,asetpts=PTS-STARTPTS,$mono" "$T/cuerpo.wav"
ffmpeg -v error -y -i "$DE/sirena-de-policia-mp3-20750.mp3" -af "atrim=4.3:4.55,asetpts=PTS-STARTPTS,$mono" "$T/cola.wav"
ffmpeg -v error -y -i "$T/cola.wav" -i "$T/cuerpo.wav" -filter_complex "acrossfade=d=0.249:c1=tri:c2=tri" "$T/vuelta.wav"
echo "vuelta de la sirena: $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$T/vuelta.wav") s (efectos.vuelta en ajustes.ts)"
ffmpeg -v error -y -stream_loop 2 -i "$T/vuelta.wav" -c copy "$T/tres.wav"
ffmpeg -v error -y -ss 3.7 -t 4.6 -i "$T/tres.wav" -b:a 192k "$T/sirena-vuelta.mp3"
DE=$T hacer sirena sirena-vuelta 0 4.6
du -ch "$A"/*.mp3 | tail -1
