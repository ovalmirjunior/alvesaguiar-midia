#!/bin/zsh
# film.sh <page, like q04> <tag of the voice, like v1> <out.mp4> [silent]: the whole shot (A, B and C) of the second shop in one command: the frames (n=32, parts of 30 frames, so the lock is free between them; SAMP=16 before the line for a preview) and the clip with the voice at its place.
# When the lock stays busy it stops and says so: call the same line again, it goes on where it stopped.
S=/Users/valmirjunior/dev/vision/scratch/lino-r12/S; N=film-$1-n${SAMP:-32}; [ -n "$3" ] || { echo "film.sh <page> <tag> <out.mp4> [silent]"; exit 1; }; [ -e $3 ] && { echo "$3 exists"; exit 1; }
[ $(/bin/df -k $S | /usr/bin/tail -1 | /usr/bin/awk '{print $4}') -gt 6400000 ] || { echo 'STOP: under 6 GiB free'; exit 3; }
[ -d $S/o/$N ] || /bin/zsh $S/gen/film2.sh R1 $1 $N || exit 5
/bin/zsh $S/gen/clip2.sh R1 $2 $S/o/$N $3 $4
