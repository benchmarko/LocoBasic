/* globals cpcBasic */

"use strict";

cpcBasic.addItem("", {
    defaultImplementation: "standard",
    implementations: [
        { id: "standard", title: "Standard", source: `
REM colorbar - Colour bars (Display)
REM https://rosettacode.org/wiki/Colour_bars/Display#Locomotive_Basic
REM GNU FDL 1.2 (https://www.gnu.org/licenses/fdl-1.2.html)
REM modifications: removed BORDER, ORIGIN, CALL; use DRAWR, MOVER; parameter for MODE
m=0
MODE m
xd=2^(2-MIN(m,2))
FOR x=0 TO 15
  FOR z=0 TO 39 STEP xd:DRAWR 0,400,x:MOVER xd,-400:NEXT z
NEXT x
` },
        { id: "rsx", title: "RSX", source: `
REM colorbr2 - Colour Bars (Display) (RSX)
REM
MODE 0
p=0
FOR x=0 TO 600 STEP 40
  GRAPHICS PEN p
  |RECT,x,0,x+36,399,p
  p=p+1
NEXT
` }
    ]
});
