/* globals cpcBasic */

"use strict";

cpcBasic.addItem("", {
    defaultImplementation: "graphical",
    implementations: [
        { id: "graphical", title: "Graphical", source: `
REM abelian - Abelian sandpile model (graphical)
REM https://rosettacode.org/wiki/Abelian_sandpile_model#Locomotive_Basic
REM GNU FDL 1.2 (https://www.gnu.org/licenses/fdl-1.2.html)
REM modifications: removed GOTO; different sizes
MODE 1:DEFINT a-s,u-z
INK 0,0
INK 1,18:INK 2,8:INK 3,24
FOR rows = 5 TO 100 STEP 5
  cols = rows
  height=INT(1.5*cols*rows)
  t0=TIME
  DIM grid(cols,rows)
  GOSUB 200 'calculate
  t=TIME-t0
  CLS
  TAG
  MOVE 400,399,3:PRINT cols;"x";rows;
  MOVE 400,399-32:PRINT " height";height;
  MOVE 400,399-64:PRINT " time";ROUND(t*10/3,3);
  TAGOFF
  GOSUB 700 'graphical output
  ERASE grid
  FRAME:t=t0+300:WHILE TIME<t AND INKEY$="":WEND
NEXT rows
END
'
' calculate
200 grid(ROUND(cols/2),ROUND(rows/2))=height
moretodo=1
WHILE moretodo
  moretodo=0
  FOR x=1 TO cols
    FOR y=1 TO rows
      IF grid(x,y)>=4 THEN moretodo=1: GOSUB 500
    NEXT
  NEXT
WEND
RETURN
'
' cell overspill
500 overspill=INT(grid(x,y)/4)
grid(x,y)=grid(x,y) MOD 4
IF x>1 THEN grid(x-1,y)=grid(x-1,y)+overspill
IF y>1 THEN grid(x,y-1)=grid(x,y-1)+overspill
IF x<cols THEN grid(x+1,y)=grid(x+1,y)+overspill
IF y<rows THEN grid(x,y+1)=grid(x,y+1)+overspill
RETURN
'
' graphical output
700 FOR y=1 TO rows
  FOR x=1 TO cols
    x4=x*4:y4=y*4
    PLOT x4,y4,grid(x,y)
    PLOT x4+2,y4
    PLOT x4,y4+2
    PLOT x4+2,y4+2
  NEXT
NEXT
RETURN
` },
        { id: "textual", title: "Textual", source: `
REM abelian - Abelian sandpile model (textual)
REM https://rosettacode.org/wiki/Abelian_sandpile_model#Locomotive_Basic
REM GNU FDL 1.2 (https://www.gnu.org/licenses/fdl-1.2.html)
REM modifications: removed GOTO; added textual output, different sizes
MODE 1:DEFINT a-s,u-z
'INK 0,0
INK 1,18:INK 2,8:INK 3,24
FOR rows = 5 TO 25 STEP 5
  cols = rows
  height=INT(1.5*cols*rows)
  t0=TIME
  DIM grid(cols,rows)
  GOSUB 200 'calculate
  t=TIME-t0
  CLS
  PRINT cols;"x";rows;" height";height;" time";ROUND(t*10/3,3)
  PRINT
  GOSUB 600 'textual output
  ERASE grid
  FRAME:t=t0+300:WHILE TIME<t AND INKEY$="":WEND
NEXT rows
END
'
' calculate
200 grid(ROUND(cols/2),ROUND(rows/2))=height
moretodo=1
WHILE moretodo
  moretodo=0
  FOR x=1 TO cols
    FOR y=1 TO rows
      IF grid(x,y)>=4 THEN moretodo=1: GOSUB 500
    NEXT
  NEXT
WEND
RETURN
'
' cell overspill
500 overspill=INT(grid(x,y)/4)
grid(x,y)=grid(x,y) MOD 4
IF x>1 THEN grid(x-1,y)=grid(x-1,y)+overspill
IF y>1 THEN grid(x,y-1)=grid(x,y-1)+overspill
IF x<cols THEN grid(x+1,y)=grid(x+1,y)+overspill
IF y<rows THEN grid(x,y+1)=grid(x,y+1)+overspill
RETURN
'
' textual output
600 FOR y=1 TO rows
  FOR x=1 TO cols
    PEN grid(x,y)
    PRINT CHR$(48+grid(x,y));
  NEXT
  PRINT
NEXT
PEN 1
RETURN
` },
        { id: "original", title: "Original", source: `
1 REM abelian - Abelian sandpile model (original)
2 REM https://rosettacode.org/wiki/Abelian_sandpile_model#Locomotive_Basic
3 REM GNU FDL 1.2 (https://www.gnu.org/licenses/fdl-1.2.html)
4 REM REM modifications: replaced GOTO by WHILE
10 mode 1:defint a-z
20 height=15000:size=100
30 ink 0,0:ink 1,18:ink 2,8:ink 3,24
40 dim grid(size+1,size+1)
50 grid(size/2,size/2)=height
60 moretodo=1
70 while moretodo
80 moretodo=0
90 for x=1 to size
100 for y=1 to size
110 while grid(x,y)>=4:' if grid(x,y)<4 then 190'
120 overspill=int(grid(x,y)/4)
130 grid(x,y)=grid(x,y) mod 4
140 moretodo=1
150 if x>1 then grid(x-1,y)=grid(x-1,y)+overspill
160 if y>1 then grid(x,y-1)=grid(x,y-1)+overspill
170 if x<size then grid(x+1,y)=grid(x+1,y)+overspill
180 if y<size then grid(x,y+1)=grid(x,y+1)+overspill
190 wend:next:next
200 wend
205 cls
300 for x=1 to size
310 for y=1 to size
320 plot 4*x,4*y,grid(x,y)
330 plot 4*x+2,4*y,grid(x,y)
340 plot 4*x,4*y+2,grid(x,y)
350 plot 4*x+2,4*y+2,grid(x,y)
360 next:next
` }
    ]
});
