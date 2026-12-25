#!/bin/zsh
# q.sh <page with the arm of the voice> <new page>: the page of the shop as a plate: make_q.py and the three plates of S/plate/
S=/Users/valmirjunior/dev/vision/scratch/lino-r12/S; PY=/Library/Frameworks/Python.framework/Versions/3.12/bin/python3
$PY -B $S/plates/make_q.py $1 $2 || exit 1; for k in A B C; do $PY -B $S/plates/plate_in.py $2 $k $S/plate/$k.png || exit 1; done
