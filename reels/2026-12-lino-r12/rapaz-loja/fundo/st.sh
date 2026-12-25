#!/bin/zsh
# st.sh <page> <new folder in S/o> <times> ['<more query>']: stills of a page of the second shop. SAMP: samples (16)
S=/Users/valmirjunior/dev/vision/scratch/lino-r12/S; /usr/bin/python3 -I $S/render.py $S/$1 $S/o/$2 --times $3 --query "skull=b&beard=1&n=${SAMP:-16}$4" 2>&1 | /usr/bin/tail -3 | /usr/bin/cut -c1-600; /bin/ls $S/o/$2; /bin/date '+%H:%M:%S'
