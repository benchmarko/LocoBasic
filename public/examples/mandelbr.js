/* globals cpcBasic */

"use strict";


cpcBasic.addItem("", {
    defaultImplementation: "improved2",
    implementations: [
      { id: "improved2", title: "Improved v2", source: `
REM mandelbr - Mandelbrot set (improved v2)
REM https://rosettacode.org/wiki/Mandelbrot_set#Locomotive_Basic
REM GNU FDL 1.2 (https://www.gnu.org/licenses/fdl-1.2.html)
REM modifications: replaced GOTO; added ink 0,1
REM incremental coordinate calculation; symmetry: calculate lower half; Period-2 bulb rejection test around (-1,0)
MODE 3:INK 0,1:INK 14,1:INK 15,16
DEFINT c,i,p
itmax=64
xs=1/213:ys=1/200
y0=-1:FOR py=0 TO 199
x0=-2:FOR px=0 TO 639
xm=x0+1:IF xm*xm+y0*y0<0.0625 THEN it=itmax ELSE it=0:x=0:y=0:x2=0:y2=0: WHILE x2+y2<=4 AND it<itmax:y=2*x*y+y0:x=x2-y2+x0:x2=x*x:y2=y*y:it=it+1:WEND
IF it<itmax THEN c=it AND 15:PLOT px,py,c:PLOT px,398-py
x0=x0+xs:NEXT
y0=y0+ys:NEXT
` },
        { id: "improved1", title: "Improved v1", source: `
REM mandelbr - Mandelbrot Set (improved v1)
REM https://rosettacode.org/wiki/Mandelbrot_set#Locomotive_Basic
REM GNU FDL 1.2 (https://www.gnu.org/licenses/fdl-1.2.html)
REM https://en.wikipedia.org/wiki/Mandelbrot_set
REM modifications: optimized with DRAW, loop computations; swapped x and y
MODE 3
't=TIME
maxiter = 100
xScale = 1 / 213 : yScale = 1 / 200
FOR yp = 0 TO 399
  y0 = yp * yScale - 1
  MOVE 0, yp, 0: cs = 0
  FOR xp = 0 TO 639
    x0 = xp * xScale - 2
    iter = 0: x = 0: y = 0: x2 = 0: y2 = 0
    WHILE x2 + y2 <= 4 AND iter < maxiter
      y = 2 * x * y + y0
      x = x2 - y2 + x0
      x2 = x * x: y2 = y * y
      iter = iter + 1
    WEND
    IF iter < maxiter THEN c = iter MOD 16 ELSE c = 0
    IF c <> cs THEN DRAW xp, yp, cs: cs = c
  NEXT
  DRAW xp, yp, c
NEXT
't=TIME-t:?ROUND(t*10/3,3)
` },
        { id: "textual", title: "Textual", source: `
REM mandelbr - Mandelbrot Set (textual)
REM
REM based on: https://rosettacode.org/wiki/Mandelbrot_set#B
MODE 2
DEFINT a-w
minx=-8601
maxx=2867
miny=-4915
maxy=4915
maxiter=32
dx=(maxx-minx)\\79
dy=(maxy-miny)\\24
cy=miny
WHILE cy<=maxy
  cx=minx
  WHILE cx<=maxx
    x=0:y=0:x2=0:y2=0:iter=0
    WHILE iter<maxiter AND x2+y2<=16384
      y=INT(x*y/2048)+cy
      x=x2-y2+cx
      x2=INT(x*x/4096)
      y2=INT(y*y/4096)
      iter=iter+1
    WEND
  PRINT CHR$(iter+32);
  cx=cx+dx
  WEND
  cy=cy+dy
  IF POS(#0)>1 THEN PRINT: 'LocoBasic
WEND
'WHILE INKEY$="":WEND
` },
        { id: "original1", title: "Original v1", source: `
1 REM mandelbr - Mandelbrot set (original v1)
5 REM https://rosettacode.org/wiki/Mandelbrot_set#Locomotive_Basic
6 REM GNU FDL 1.2 (https://www.gnu.org/licenses/fdl-1.2.html)
10 MODE 3    ' Note the CPCBasic-only screen mode!
20 FOR xp = 0 TO 639
30 FOR yp = 0 TO 399
40 x = 0 : y = 0
50 x0 = xp / 213 - 2 : y0 = yp / 200 - 1
60 iteration = 0
70 maxIteration = 100
80 WHILE (x * x + y * y <= (2 * 2) AND iteration < maxIteration)
90 xtemp = x * x - y * y + x0
100 y = 2 * x * y + y0
110 x = xtemp
120 iteration = iteration + 1
130 WEND
140 IF iteration <> maxIteration THEN c = iteration ELSE c = 0
150 PLOT xp, yp, c MOD 16
160 NEXT
170 NEXT
` },
        { id: "original2", title: "Original v2", source: `
1 REM mandelbr - Mandelbrot set (original v2, low res)
5 REM https://rosettacode.org/wiki/Mandelbrot_set#Locomotive_Basic
6 REM GNU FDL 1.2 (https://www.gnu.org/licenses/fdl-1.2.html)
7 REM modifications: replaced GOTO; added ink 0,1
8 REM Reduced iteration depth; incremental coordinate calculation; symmetry: calculate lower half; pseriod-2 bulb rejection test around (-1,0)
10 MODE 0:ink 0,1:INK 14,1:INK 15,16
20 DEFINT c,i,p
30 itmax=64
40 xs=1/213*4:ys=1/200*2
50 y0=-1:FOR py=0 TO 199 STEP 2
60 x0=-2:FOR px=0 TO 639 STEP 4
65 xm=x0+1:IF xm*xm+y0*y0<0.0625 THEN it=itmax ELSE it=0:x=0:y=0:x2=0:y2=0: WHILE x2+y2<=4 AND it<itmax:y=2*x*y+y0:x=x2-y2+x0:x2=x*x:y2=y*y:it=it+1:WEND
90 IF it<itmax THEN c=it AND 15:PLOT px,py,c:PLOT px,398-py
100 x0=x0+xs:NEXT
110 y0=y0+ys:NEXT
` }
    ]
});
