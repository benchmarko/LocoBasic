/* globals cpcBasic */

"use strict";


cpcBasic.addItem("", {
    defaultImplementation: "sierpin",
    implementations: [
        { id: "graphical", title: "Graphical", source: `
REM sierpin - Sierpinski triangle (graphical)
DIM cx(5),cy(5),r(5)
cx(1)=320:cy(1)=140
r(1)=75:r(2)=40:r(3)=20:r(4)=12:r(5)=8
DEG
MODE 1:INK 0,13:INK 1,2:INK 2,6:INK 3,18
st=1
GOSUB 1900
END
'draw filled circle with outline
1900 cx1=cx(st):cy1=cy(st)
rst=r(st)
FOR x=1 TO rst
  MOVE cx1,cy1
  DRAWR rst*SIN(x*360/rst),rst*COS(x*360/rst),1+(st MOD 3)
  DRAW cx1+rst*SIN((x+1)*360/rst),cy1+rst*COS((x+1)*360/rst)
NEXT
IF st=5 THEN RETURN
'three recursive calls
st=st+1
cx(st)=cx(st-1)
cy(st)=cy(st-1)+1.7*r(st-1)
GOSUB 1900 'top
cx(st)=cx(st-1)+1.472*r(st-1)
cy(st)=cy(st-1)-0.85*r(st-1)
GOSUB 1900 'lower right
cx(st)=cx(st-1)-1.472*r(st-1)
cy(st)=cy(st-1)-0.85*r(st-1)
GOSUB 1900 'lower left
st=st-1
RETURN
` },
        { id: "textual", title: "Textual", source: `
REM sierpin - Sierpinski triangle (textual)
REM see also: https://en.wikipedia.org/wiki/Sierpi%C5%84ski_triangle
REM (see also Rosetta code... https://rosettacode.org/wiki/Sierpinski_triangle)
DEG
MODE 2
cols=80:rows=25
DIM cx(5),cy(5),r(5),lc(5),scr$(cols,rows),smc(rows)
cx(1)=320*cols/640:cy(1)=140*rows/400
r(1)=75:r(2)=40:r(3)=20:r(4)=12:r(5)=8
'
sa=120
st=1
GOSUB 800: 'init
GOSUB 1000: 'compute
GOSUB 2000: 'output
END
'
' Initialize output array
800 FOR r1=1 TO rows
  FOR c1=1 TO cols-1
    scr$(c1,r1)=" "
  NEXT
NEXT
RETURN
'
' Compute
1000 cx1=ROUND(cx(st))
cy1=ROUND((rows-cy(st)))
scr$(cx1,cy1)=CHR$(48+st)
IF cx1>smc(cy1) THEN smc(cy1)=cx1 'update max column
IF st<5 THEN GOSUB 2000:FRAME: 'intermediate output
IF st=5 THEN RETURN
lc(st)=0
start=1
WHILE (lc(st) MOD 360)<>0 OR start=1
  start=0
  cx(st+1)=cx(st)+1.7*cols/640*r(st)*SIN(sa+lc(st))
  cy(st+1)=cy(st)+1.7*rows/400*r(st)*COS(sa+lc(st))
  st=st+1
  GOSUB 1000 'recursive call
  st=st-1
  lc(st)=lc(st)+2*sa
WEND
RETURN
'
' Output
2000 CLS
FOR r1=1 TO rows
  FOR c1=1 TO smc(r1)
    PRINT scr$(c1,r1);
  NEXT
  PRINT
NEXT
RETURN
` },
        { id: "original", title: "Original", source: `
1 REM sierpin - Sierpinski triangle
5 REM https://rosettacode.org/wiki/Sierpinski_triangle#Locomotive_Basic
6 REM GNU FDL 1.2 (https://www.gnu.org/licenses/fdl-1.2.html)
100 MODE 2
110 order = 4
120 size = 2 ^ order
130 FOR y = size - 1 TO 0 STEP -1
140   PRINT SPACE$(y);
150   FOR x = 0 TO size - y - 1
160     IF (x AND y) <> 0 THEN PRINT "  "; ELSE PRINT "* ";
170   NEXT
180   PRINT
190 NEXT
` },
    ]
});
