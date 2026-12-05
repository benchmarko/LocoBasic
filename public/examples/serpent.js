/* globals cpcBasic */

"use strict";

cpcBasic.addItem("", {
    defaultImplementation: "optimized",
    implementations: [
        { id: "optimized", title: "Optimized", source: `
REM serpent - Serpent (optimized)
REM based on Serpent by T Magee, Amstrad Action, 1987
REM serpent with ring buffer for lines
MODE 2
ORIGIN 320,200
DIM x(20), y(20), x2(20), y2(20)
lp = 21
p = 0 'current position in ring buffer
fi = 0 'filled positions in ring buffer
FOR a=0 TO 13.5 STEP 0.1
  x(p) = 220*SIN(a/2)
  y(p) = 98*COS(a)
  x2(p) = 200*COS(a/2)
  y2(p) = 198*SIN(a)
  CLS
  FOR i=p+1 TO fi
    MOVE x(i), y(i): DRAW x2(i), y2(i)
  NEXT
  FOR i=0 TO p
    MOVE x(i), y(i): DRAW x2(i), y2(i)
  NEXT
  FRAME
  p = (p+1) MOD lp
  IF fi < lp-1 THEN fi = fi + 1
NEXT
END
'
' alternative: using one draw loop with modular arithmetic
' FOR i=0 TO fi
'   idx = (p + 1 + i) MOD lp
'   MOVE x(idx), y(idx): DRAW x2(idx), y2(idx)
' NEXT
'
` },
        { id: "original", title: "Original", source: `
REM serpent - Serpent (original)
REM based on Serpent by T Magee, Amstrad Action, 1987
REM
MODE 2
ORIGIN 320,200
FOR a=0 TO 13.5 STEP 0.1
  CLS
  FOR b=MAX(a-2,0) TO a STEP 0.1
    MOVE 220*SIN(b/2),98*COS(b):DRAW 200*COS(b/2),198*SIN(b)
  NEXT
  FRAME
NEXT
END
` }
    ]
});
