/* globals cpcBasic */

"use strict";

cpcBasic.addItem("", {
    defaultImplementation: "standard",
    implementations: [
        { id: "standard", title: "Standard", source: `
REM rectree - Recursive Tree
REM (c) 1992 A. Mueller & CPC Internat.
REM Rekursiver Baum m. L-System-Fraktalen
REM Modified
DEG
MODE 2
m=4:'Rekursionstiefe
DIM xa(m),ya(m),wa(m)
a=22.5:'Winkel der einzelnen Glieder eines Zweiges zueinander
l=7:'Laenge der Gliedstrecken
'
FOR a=22.5 TO 22.9 STEP 0.1
  GOSUB 50
  t1=TIME+150:WHILE TIME<t1:FRAME:WEND
NEXT
FOR a=22.9 TO 22.4 STEP -0.1
  GOSUB 50
  t1=TIME+150:WHILE TIME<t1:FRAME:WEND
NEXT
END
'
50 CLS
ORIGIN 200,0
t=0:s=0:x=0:y=0:w=90
l=7:m=4:GOSUB 100
'
l=5:m=3
ORIGIN 420,160
t=0:s=0:x=0:y=0:w=90
GOSUB 100
'
l=5:m=2
ORIGIN 520,260
t=0:s=0:x=0:y=0:w=90
GOSUB 100
RETURN
'
'Grafikaufbau
100 IF t=m THEN x=x+COS(w)*l:y=y+SIN(w)*l:DRAW x,y:RETURN
t=t+1
GOSUB 100 ' F
GOSUB 100 ' F
w=w-a     ' +
GOSUB 330 ' [
w=w-a     ' +
GOSUB 100 ' F
w=w+a     ' -
GOSUB 100 ' F
w=w+a     ' -
GOSUB 100 ' F
GOSUB 340 ' ]
w=w+a     ' -
GOSUB 330 ' [
w=w+a     ' -
GOSUB 100 ' F
w=w-a     ' +
GOSUB 100 ' F
w=w-a     ' +
GOSUB 100 ' F
GOSUB 340 ' ]
t=t-1
RETURN
'
'Neuer Zweig
330 xa(s)=x:ya(s)=y:wa(s)=w:s=s+1
RETURN
'Abschluss eines Zweiges  
340 s=s-1:x=xa(s):y=ya(s):w=wa(s):MOVE x,y
RETURN
` },
        { id: "loco20", title: "Loco20", source: `
REM rectree - Recursive Tree (loco20)
REM (c) 1992 A. Mueller & CPC Internat.
REM Rekursiver Baum m. L-System-Fraktalen
REM Uses BASIC 2 Plus routines
DEG
MODE 2
'
SUB growTree(depth,length,angle)
  SHARED x,y,w
  IF depth=0 THEN
    x=x+COS(w)*length
    y=y+SIN(w)*length
    DRAW x,y
  ELSE
    CALL growTree(depth-1,length,angle)
    CALL growTree(depth-1,length,angle)
    w=w-angle
    savedX=x:savedY=y:savedHeading=w
    w=w-angle
    CALL growTree(depth-1,length,angle)
    w=w+angle
    CALL growTree(depth-1,length,angle)
    w=w+angle
    CALL growTree(depth-1,length,angle)
    x=savedX:y=savedY:w=savedHeading
    MOVE x,y
    w=w+angle
    savedX=x:savedY=y:savedHeading=w
    w=w+angle
    CALL growTree(depth-1,length,angle)
    w=w-angle
    CALL growTree(depth-1,length,angle)
    w=w-angle
    CALL growTree(depth-1,length,angle)
    x=savedX:y=savedY:w=savedHeading
    MOVE x,y
  END IF
END SUB
'
SUB drawTree(originX,originY,depth,length,angle)
  SHARED x,y,w
  ORIGIN originX,originY
  x=0:y=0:w=90
  CALL growTree(depth,length,angle)
END SUB
'
SUB drawForest(angle)
  CLS
  CALL drawTree(200,0,4,7,angle)
  CALL drawTree(420,160,3,5,angle)
  CALL drawTree(520,260,2,5,angle)
END SUB
'
FOR a=22.5 TO 22.9 STEP 0.1
  CALL drawForest(a)
  t1=TIME+150:WHILE TIME<t1:FRAME:WEND
NEXT
FOR a=22.9 TO 22.4 STEP -0.1
  CALL drawForest(a)
  t1=TIME+150:WHILE TIME<t1:FRAME:WEND
NEXT
` }
    ]
});
