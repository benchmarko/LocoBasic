/* globals cpcBasic */

"use strict";


cpcBasic.addItem("", {
	defaultImplementation: "standard",
	implementations: [
    {
			id: "standard",
			title: "Standard",
			source: `
REM yinyang1 - Yin and yang (standard)
REM https://rosettacode.org/wiki/Yin_and_yang#Locomotive_Basic
REM GNU FDL 1.2 (https://www.gnu.org/licenses/fdl-1.2.html)
REM modifications: removed DEFINT, BORDER, FILL, wait loop; draw horizontal lines to fill
m=2
MODE m:DEG
INK 0,26:INK 1,0
lbasic=&8000>0: 'fast hack to detect LocoBasic
IF lbasic OR m=3 THEN yd=1 ELSE yd=2
xp=320:yp=200:size=150:GOSUB 100: 'large yinyang
xp=550:yp=350:size=40:GOSUB 100: 'small yinyang
END
'
100 ORIGIN xp,yp
cr=size:cr2=size/2
GOSUB 1000: 'filled right half of yinyang
GOSUB 1500: 'continue with left half circle
ORIGIN xp,yp+cr2
cr=size/8
GOSUB 2000: 'upper small circle
GRAPHICS PEN 0
ORIGIN xp,yp-cr2
GOSUB 2000: 'lower filled small circle (background color)
GRAPHICS PEN 1
RETURN
'
' Draw filled right half of Yin-Yang
1000 FOR y=0 TO cr-1 STEP yd
  dx=SQR(cr^2-y^2)
  dx2=SQR(cr2^2-(y-cr2)^2)
  MOVE -dx2,-y: DRAW dx,-y 'lower half
  MOVE dx2,y: DRAW dx,y 'upper half
NEXT
RETURN
'
' Draw left half circle (no MOVE)
1500 FOR i=360 TO 180 STEP -10
  DRAW cr*SIN(i),cr*COS(i)
NEXT
RETURN
'
' Draw a filled circle
2000 FOR y=0 TO cr STEP yd
  dx=SQR(cr^2-y^2)
  MOVE -dx,-y: DRAW dx,-y 'lower half
  MOVE -dx,y: DRAW dx,y 'upper half
NEXT
RETURN
`
		},
		{
			id: "rsx",
			title: "RSX",
			source: `
REM yinyang - Yin and yang (RSX)
REM https://rosettacode.org/wiki/Yin_and_yang#Locomotive_Basic
REM GNU FDL 1.2 (https://www.gnu.org/licenses/fdl-1.2.html)
REM modifications: removed DEFINT, BORDER, FILL, wait loop; use |CIRCLE, |ARC
MODE 2:DEG
INK 0,26:INK 1,0
xp=320:yp=200:cr=150:GOSUB 100: 'large yinyang
xp=550:yp=350:cr=40:GOSUB 100: 'small yinyang
END
'
100 cr2=cr/2
|ARC,xp,yp+cr,cr,cr,0,0,0,xp,yp-cr,0 :'left semi circle
|ARC,xp,yp+cr,cr,cr,0,0,1,xp,yp-cr,5 :'right black semi circle
|ARC,xp,yp+cr,cr2,cr2,0,0,1,xp,yp,0 :'half white semi circle
|ARC,xp,yp-cr,cr2,cr2,0,0,1,xp,yp,5 :'half black semi circle
cr8=cr/8
|CIRCLE,xp,yp+cr2,cr8,5: 'upper black small circle
GRAPHICS PEN 0
|CIRCLE,xp,yp-cr2,cr8,0: 'lower white small circle
GRAPHICS PEN 1
RETURN
`
		},
		{ id: "textual", title: "Textual", source: `
REM yinyang - Yin and yang (textual)
REM https://rosettacode.org/wiki/Yin_and_yang#Lua (converted from Lua)
REM GNU FDL 1.2 (https://www.gnu.org/licenses/fdl-1.2.html)
REM
MODE 2
DEF FNcircle(c, r)=(r * r) >= (x * x) / 4 + ((y - c) * (y - c))
'
r=11
FOR y=-r TO r
  FOR x=-2*r TO 2*r
    p$=" "
    IF FNcircle(-r/2,r/6) THEN p$="#" ELSE IF FNcircle(r/2,r/6) THEN p$="." ELSE IF FNcircle(-r/2,r/2) THEN p$="." ELSE IF FNcircle(r/2,r/2) THEN p$="#" ELSE IF FNcircle(0,r) THEN IF x < 0 THEN p$="." ELSE p$="#"
    PRINT p$;
  NEXT
  PRINT
NEXT
` },
	]
});
