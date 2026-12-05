/* globals cpcBasic */

"use strict";


cpcBasic.addItem("", {
    defaultImplementation: "extended",
    implementations: [
        { id: "extended", title: "Extended", source: `
REM bounce - Bounce (extended)
REM (c) Richard Fairhurst
REM modified
' BOUNCE from Scull PD
' By Richard Fairhurst
'
lbasic=&8000>0: 'fast hack to detect LocoBasic
hasCircle=lbasic
IF NOT lbasic THEN DEG
INK 0,13:INK 1,0:INK 2,26:INK 3,2
MODE 1
r=68*1
'
FOR y=0 TO 10
  GOSUB 450
NEXT
FOR y=10 TO -10 STEP -1
  GOSUB 450
NEXT
FOR y=-10 TO 0
  GOSUB 450
NEXT
END
'
450 CLS
x=230:GOSUB 650
x=x+r*100/68:GOSUB 650
t=TIME+15:WHILE TIME<t:FRAME:WEND
RETURN
'
650 x0=x:y0=200+y*10:r0=r
GRAPHICS PEN 1:IF hasCircle THEN |CIRCLE,x0,y0,r0,2 ELSE GOSUB 750
x0=x+20:y0=200+y*10-40:r0=r/(5*68/r)
GRAPHICS PEN 3:IF hasCircle THEN |CIRCLE,x0,y0,r0,3 ELSE GOSUB 750
RETURN
'
'circle without RSX
750 MOVE x0,y0+r0
FOR a=0 TO 360 STEP 6
  DRAW x0+r0*SIN(a),y0+r0*COS(a)
NEXT
RETURN
` },
        { id: "loco20", title: "Loco20", source: `
REM bounce - Bounce (loco20)
REM (c) Richard Fairhurst
REM Uses BASIC 2 Plus routines
REM
' BOUNCE from Scull PD
' By Richard Fairhurst
'
hasCircle=&8000>0
DEG
INK 0,13:INK 1,0:INK 2,26:INK 3,2
MODE 1
r=68
'
SUB drawCircle(x0,y0,r0,outlineColour,circleColour)
  SHARED hasCircle
  GRAPHICS PEN outlineColour
  IF hasCircle THEN
    |CIRCLE,x0,y0,r0,circleColour
  ELSE
    MOVE x0,y0+r0
    FOR a=0 TO 360 STEP 6
      DRAW x0+r0*SIN(a),y0+r0*COS(a)
    NEXT
  END IF
END SUB
'
SUB drawBall(x,height,radius)
  y0=200+height*10
  CALL drawCircle(x,y0,radius,1,2)
  shadowRadius=radius/(5*68/radius)
  CALL drawCircle(x+20,y0-40,shadowRadius,3,3)
END SUB
'
SUB drawFrame(height)
  SHARED r
  CLS
  CALL drawBall(230,height,r)
  CALL drawBall(230+r*100/68,height,r)
  t=TIME+15
  WHILE TIME<t
    FRAME
  WEND
END SUB
'
FOR y=0 TO 10
  CALL drawFrame(y)
NEXT
FOR y=10 TO -10 STEP -1
  CALL drawFrame(y)
NEXT
FOR y=-10 TO 0
  CALL drawFrame(y)
NEXT
END
` },
        { id: "original", title: "Original", source: `
REM bounce - Bounce (original)
'10 ' BOUNCE from Scull PD
'20 ' By Richard Fairhurst
'30 ' WARNING! When used with TV and
'40 ' modulator, result is B/W picture.
'45 ' Speeded up by Alan Scully
'50 '
'170 MODE 1:DEG:r=68:INK 0,13:BORDER 13:INK 1,0:INK 2,26:INK 3,2
'180 FOR n=0 TO 180 STEP 1.4
'185 a=r*SIN(n):b=r*COS(n)
'190 FOR x=230 TO 330 STEP 100
'200 PLOT x-a,200+b,1:MOVER 2,0
'210 DRAW x+a,200+b,2
'220 PLOTR 0,0,1
'240 NEXT x,n
'250 PEN 3:PAPER 2
'260 'LOCATE 16,15:PRINT CHR$(240);CHR$(241);
'270 'LOCATE 16,16:PRINT CHR$(242);CHR$(243);
'280 'LOCATE 22,15:PRINT CHR$(240);CHR$(241);
'290 'LOCATE 22,16:PRINT CHR$(242);CHR$(243);
'300 PEN 1:PAPER 0:LOCATE 1,1
'310 x=11:dx=-1:dy=-1:y=9
'320 IF dx=1 THEN POKE 51,&2B:POKE 52,&2B ELSE POKE 51,&23:POKE 52,&23
'330 CALL &BD19:CALL 48
'340 IF dy=-1 THEN LOCATE 1,26:PRINT "Ċ"; ELSE LOCATE 1,1:PRINT "ċċ";
'350 x=x+dx
'360 IF x=1 THEN dx=1:SOUND 129,500,20,15,1
'370 IF x=26 THEN dx=-1:SOUND 129,1000,20,15,1
'380 y=y+dy
'390 IF y=1 THEN dy=1:SOUND 129,500,20,15,1
'400 IF y=16 THEN dy=-1:SOUND 129,1000,20,15,1
'410 GOTO 320
` }
    ]
});
