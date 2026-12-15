(function (global, factory) {
    typeof exports === 'object' && typeof module !== 'undefined' ? factory(require('ohm-js')) :
    typeof define === 'function' && define.amd ? define(['ohm-js'], factory) :
    (global = typeof globalThis !== 'undefined' ? globalThis : global || self, factory(global.ohm));
})(this, (function (ohmJs) { 'use strict';

    class Parser {
      constructor(grammarString, semanticsMap, superParser) {
        if (superParser) {
          const superGrammar = superParser.getOhmGrammar();
          const namespace = {
            basicGrammar: superGrammar
          };
          this.ohmGrammar = ohmJs.grammar(grammarString, namespace);
        } else {
          this.ohmGrammar = ohmJs.grammar(grammarString);
        }
        this.matcher = this.ohmGrammar.matcher();
        this.ohmSemantics = this.ohmGrammar.createSemantics().addOperation("eval", semanticsMap);
      }
      getOhmGrammar() {
        return this.ohmGrammar;
      }
      diffPartsStart(oldInput, newInput) {
        let common = 0;
        while (common < oldInput.length && common < newInput.length && oldInput[common] === newInput[common]) {
          common += 1;
        }
        return common;
      }
      diffPartsEnd(oldInput, newInput, start) {
        let common = newInput.length;
        const oldIndexDiff = oldInput.length - newInput.length;
        const minCommon = oldIndexDiff < 0 ? start - oldIndexDiff : start;
        while (common > minCommon && oldInput[common - 1 + oldIndexDiff] === newInput[common - 1]) {
          common -= 1;
        }
        return common;
      }
      // Function to parse and evaluate an expression
      parseAndEval(input) {
        const matcher = this.matcher;
        const oldInput = matcher.getInput();
        const start = this.diffPartsStart(oldInput, input);
        const end = this.diffPartsEnd(oldInput, input, start);
        const oldEnd = oldInput.length - (input.length - end);
        try {
          if (start > 0) {
            matcher.replaceInputRange(start, oldEnd, input.substring(start, end));
          } else {
            matcher.setInput(input);
          }
          const matchResult = matcher.match();
          if (matchResult.failed()) {
            return `ERROR: Parsing failed: ${matchResult.message}`;
          }
          return this.ohmSemantics(matchResult).eval();
        } catch (error) {
          return `ERROR: Parsing evaluator failed: ${error instanceof Error ? error.message : "unknown"}`;
        }
      }
    }

    const arithmetic = {
      basicGrammar: `
    Arithmetic {
    Program
      = (FunctionBlock | SubBlock | Line)*

    Line
      = Label? Statements ":"* Comment? (eol | end)

    Label
      = label

    Statements
      = ":"* Statement (":"+ Statement)*

    Statement
      = Comment
      | After
      | Auto
      | Border
      | Call
      | Cat
      | Chain
      | Clear
      | Clg
      | Closein
      | Closeout
      | Cls
      | Cont
      | Cursor
      | Data
      | Def
      | Defint
      | Defreal
      | Defstr
      | Deg
      | Delete
      | Di
      | Dim
      | Draw
      | Drawr
      | Edit
      | Ei
      | End
      | Ent
      | Env
      | Erase
      | Error
      | Every
      | Fill
      | ForNextBlock
      | Frame
      | Gosub
      | Goto
      | GraphicsPaper
      | GraphicsPen
      | If
      | Ink
      | Input
      | Key
      | Let
      | LineInput
      | List
      | Load
      | Locate
      | Mask
      | Memory
      | Merge
      | MidSAssign
      | Mode
      | Move
      | Mover
      | New
      | On
      | Openin
      | Openout
      | Origin
      | Out
      | Paper
      | Pen
      | Plot
      | Plotr
      | Poke
      | Print
      | Rad
      | Randomize
      | Read
      | Release
      | Rem
      | Renum
      | Restore
      | Resume
      | Return
      | Rsx
      | Run
      | Save
      | Sound
      | Speed
      | Stop
      | Symbol
      | Tag
      | Tagoff
      | Troff
      | Tron
      | Wait
      | WhileWendBlock
      | Width
      | Window
      | Write
      | Zone
      | Shared
      | ArrayAssign
      | Assign

    ArrayAssign
      = ArrayIdent "=" NumExp
      | StrArrayIdent "=" StrExp

    LoopBlockContent
      = LoopBlockSeparator? Statements

    LoopBlockSeparator
      = ":"+ -- colon
      | Comment? eol Label? -- newline

    Abs
      = abs "(" NumExp ")"

    AddressOf
      = "@" AnyIdent

    After
      = after NumExp ("," NumExp)? gosub label

    Asc
      = asc "(" StrExp ")"

    Atn
      = atn "(" NumExp ")"

    Assign
      = PlainIdent "=" NumExp
      | StrPlainIdent "=" StrExp

    Auto
      = auto label? ("," digit+)?

    BinS
      = binS "(" NumExp ("," NumExp)? ")"

    Border
      = border NumExp ("," NumExp)?

    Call
      = call ident AnyFnArgs? -- routine
      | call NonemptyListOf<NumExp, ","> -- machine

    Cat
      = cat

    Chain
      = chain merge? StrExp ("," NumExp)? ("," Delete)?

    ChrS
      = chrS "(" NumExp ")"

    Cint
      = cint "(" NumExp ")"

    Clear
      = clear input -- input
      | clear -- clear

    Clg
      = clg NumExp?

    Closein
      = closein

    Closeout
      = closeout

    Cls
      = cls StreamArg?

    Comment
      = "\\'" partToEol

    Cont
      = cont

		CopychrS
      = copychrS "(" StreamArg ")"

    Cos
      = cos "(" NumExp ")"

    Creal
      = creal "(" NumExp ")"

    Cursor
      = cursor NumExp ("," NumExp)?

    DataUnquoted
      = binaryValue
      | hexValue
      | dataUnquoted

    DataItem
      = string
      | DataUnquoted

    Data
      = data NonemptyListOf<DataItem, ",">

    DecS
      = decS "(" NumExp "," StrExp ")"

    Def
      = def fn DefAssign

    DefArgs
      = "(" ListOf<SimpleIdent, ","> ")"

    DefAssign
      = PlainIdent DefArgs? "=" NumExp
      | StrPlainIdent DefArgs? "=" StrExp

    FunctionBlock
      = function ident RoutineParams? eol FunctionBody FunctionEnd (eol | end)

    FunctionBody
      = (~FunctionEnd Line)*

    FunctionEnd
      = endLit function

    SubBlock
      = sub ident RoutineParams? eol SubBody SubEnd (eol | end)

    SubBody
      = (~SubEnd Line)*

    SubEnd
      = endLit sub

    RoutineParams
      = "(" ListOf<SimpleIdent, ","> ")"

    Shared
      = shared NonemptyListOf<SharedVariable, ",">

    SharedVariable
      = (strIdent | ident) SharedArray?

    SharedArray
      = "[" "]"

    LabelRange
      = label ("-" label)?

    LetterRange
      = letter ("-" letter)?

    Defint
      = defint NonemptyListOf<LetterRange, ",">

    Defreal
      = defreal NonemptyListOf<LetterRange, ",">

    Defstr
      = defstr NonemptyListOf<LetterRange, ",">

    Deg
      = deg

    Delete
      = delete LabelRange?

    Derr
      = derr

    Di
      = di

    Dim
      = dim NonemptyListOf<DimArrayIdent, ",">

    Draw
      = draw NumExp "," NumExp ("," NumExp)? ("," NumExp)?

    Drawr
      = drawr NumExp "," NumExp ("," NumExp)? ("," NumExp)?

    Edit
      = edit label

    Ei
      = ei

    Else
      = else

    End
      = endLit

    Ent
      = ent ListOf<NumExp, ",">

    Env
      = env ListOf<NumExp, ",">

    Eof
      = eof

    Erase
      = erase NonemptyListOf<EraseIdent, ",">

    Erl
      = erl

    Err
      = err

    Error
      = error NumExp

    Every
      = every NumExp ("," NumExp)? gosub label

    Exp
      = exp "(" NumExp ")"

    Fill
      = fill NumExp

    Fix
      = fix "(" NumExp ")"

    For
      = for PlainIdent "=" NumExp to NumExp (step NumExp)?

    ForNextBlock
      = For LoopBlockContent* LoopBlockSeparator Next

    Frame
      = frame

    Fre
      = fre "(" (StrExp | NumExp) ")"

    Gosub
      = gosub label

    Goto
      = goto label

    GraphicsPaper
      = graphics paper NumExp

    GraphicsPen
      = graphics pen NumExp ("," NumExp)?

    HexS
      = hexS "(" NumExp ("," NumExp)? ")"

    Himem
      = himem

    Ink
      = ink NumExp "," NumExp ("," NumExp)?

    Inkey
      = inkey "(" NumExp ")"

    InkeyS
      = inkeyS

    Inp
      = inp "(" NumExp ")"

    Input
      = input (StreamArg ",")? ";"? (string (";" | ","))? NonemptyListOf<AnyIdent, ",">

    Instr
      = instr "(" StrExp "," StrExp ")" -- noLen
      | instr "(" NumExp "," StrExp "," StrExp ")" -- len

    Int
      = int "(" NumExp ")"

    Joy
      = joy "(" NumExp ")"

    Key 
      = key NumExp "," StrExp -- key
      | key def NumExp "," NumExp ("," ListOf<NumExp, ",">)? -- def

    LeftS
      = leftS "(" StrExp "," NumExp ")"

    Len
      = len "(" StrExp ")"

    Let
      = let (ArrayAssign | Assign)

    LineInput
      = line input (StreamArg ",")? (string (";" | ","))? (StrArrayIdent | StrPlainIdent)

    List
      = list LabelRange? ("," StreamArg)?

    Load
      = load StrExp ("," NumExp)?

    Locate
      = locate (StreamArg ",")? NumExp ("," NumExp)?

    Log
      = log "(" NumExp ")"

    Log10
      = log10 "(" NumExp ")"

    LowerS
      = lowerS "(" StrExp ")"

    Mask
      = mask NumExp ("," NumExp)? ("," NumExp)?

    Max
      = max "(" NonemptyListOf<NumExp, ","> ")"

    Memory
      = memory NumExp

    Merge
      = merge StrExp

    MidS
      = midS "(" StrExp "," NumExp ("," NumExp)? ")"

    MidSAssign
      = midS "(" (StrArrayIdent | StrPlainIdent) "," NumExp ("," NumExp)? ")" "=" StrExp

    Min
      = min "(" NonemptyListOf<NumExp, ","> ")"

    Mode
      = mode NumExp

    Move
      = move NumExp "," NumExp ("," NumExp)? ("," NumExp)?

    Mover
      = mover NumExp "," NumExp ("," NumExp)? ("," NumExp)?

    New
      = new

    Next 
      = next PlainIdent?

    On
      = on NumExp gosub NonemptyListOf<label, ","> -- numGosub
      | on NumExp goto NonemptyListOf<label, ","> -- numGoto
      | on break cont -- breakCont
      | on break gosub label -- breakGosub
      | on break stop -- breakStop
      | on error goto label -- errorGoto

    Openin
      = openin StrExp

    Openout
      = openout StrExp

    Origin
      = origin NumExp "," NumExp ("," NumExp)*

    Out
      = out NumExp "," NumExp

    Paper
      = paper (StreamArg ",")? NumExp

    Peek
      = peek "(" NumExp ")"

    Pen
      = pen (StreamArg ",")? NumExp ("," NumExp)?

    Pi
      = pi

    Plot
      = plot NumExp "," NumExp ("," NumExp)? ("," NumExp)?

    Plotr
      = plotr NumExp "," NumExp ("," NumExp)? ("," NumExp)?

    Poke
      = poke NumExp "," NumExp

    Pos
      = pos "(" "#" NumExp ")"

    PrintCommaOp
      = ","

    PrintUsingSep
      = ";"
      | ","

    PrintArg
      = &StrCmpExp NumExp -- strCmp
      | StrExp
      | NumExp
      | using StrExp ";" ListOf<AnyExp, PrintUsingSep> -- using
      | Spc
      | Tab
      | PrintCommaOp -- commaOp

    StreamArg
      = "#" NumExp

    PrintSep
      = ";" | ""

    Print
      = (print | "?") (StreamArg ("," | &":" | &Comment | &else | &end | &eol))? ListOf<PrintArg, PrintSep> (";")?

    Rad
      = rad

    Randomize
      = randomize NumExp?

    Read
      = read NonemptyListOf<AnyIdent, ",">

    Release
      = release NumExp

    Rem
      = rem partToEol

    Renum
      = renum label? ("," label)? ("," number)?

    Remain
      = remain "(" NumExp ")"

    Restore
      = restore label?

    Resume
      = resume (label | next)?

    Return
      = return

    RightS
      = rightS "(" StrExp "," NumExp ")"

    Rnd
      = rnd ("(" NumExp ")")?

    Round
      = round "(" NumExp ("," NumExp)? ")"

    Rsx
      = "|" #rsxIdentName RsxArgs?

    RsxAddressOf
      = "@" AnyIdent

    RsxArg = RsxAddressOf | AnyFnArg

    RsxArgs
      = "," NonemptyListOf<RsxArg, ",">

    Run
      = run (StrExp | label)?

    Save
      = save StrExp ("," letter)? ("," NumExp)? ("," NumExp)? ("," NumExp)?

    Sgn
      = sgn "(" NumExp ")"

    Sin
      = sin "(" NumExp ")"

    Sound
      = sound NumExp "," NumExp ("," NumExp?)*

    SpaceS
      = spaceS "(" NumExp ")"

    Spc
      = spc "(" NumExp ")"

    Speed
      = speed ink NumExp "," NumExp -- ink
      | speed key NumExp "," NumExp -- key
      | speed write NumExp -- write

    Sq
      = sq "(" NumExp ")"

    Sqr
      = sqr "(" NumExp ")"

    Stop
      = stop

    StrS
      = strS "(" NumExp ")"

    StringS
      = stringS "(" NumExp "," StrExp ")" -- str
      | stringS "(" NumExp "," NumExp ")" -- num

    Symbol
      = symbol NonemptyListOf<NumExp, ","> -- def // simplified
      | symbol after NumExp -- after

    Tab
       = tab "(" NumExp ")"

    Tag
      = tag StreamArg?

    Tagoff
      = tagoff StreamArg?

    Tan
      = tan "(" NumExp ")"

    Test
      = test "(" NumExp "," NumExp ")"

    Testr
      = testr "(" NumExp "," NumExp ")"

    Time
      = time

    Troff
      = troff

    Tron
      = tron

    Unt
      = unt "(" NumExp ")"

    UpperS
      = upperS "(" StrExp ")"

    Val
      = val "(" StrExp ")"

    Vpos
      = vpos "(" "#" NumExp ")"

    Wait
      = wait NumExp "," NumExp ("," NumExp)?

    Wend
      = wend

    While
      = while CondExp

    WhileWendBlock
      = While LoopBlockContent* LoopBlockSeparator Wend

    Width
      = width NumExp

    Window
      = window (StreamArg ",")? NumExp "," NumExp "," NumExp "," NumExp -- def
      | window swap NumExp ("," NumExp)? -- swap

    WriteArg
      = StrExp
      | NumExp

    Write
      = write (StreamArg ",")? ListOf<WriteArg, (";" | ",")>

    Xpos
      = xpos

    Ypos
      = ypos

    Zone
      = zone NumExp

    IfExp
      = Statements
      | label -- label

    IfThen
      = then IfExp -- then
      | Goto

    IfElseBlock
      = LoopBlockSeparator? else IfBlockContent*

    IfBlockContent
      = LoopBlockSeparator? ~(endIf | else) Statements

    IfEnd
      = LoopBlockSeparator? endIf

    endIf
      = "END_IF" ~identPart

    IfBlock
      = if CondExp then IfBlockContent* IfEnd -- noElse
      | if CondExp then IfBlockContent* IfElseBlock IfEnd -- else

    If
      = if CondExp IfThen (":"* else IfExp)? -- singleLine
      | IfBlock -- multiLine

    StrExp
      = StrAddExp

    StrAddExp
      = StrAddExp "+" StrPriExp  -- plus
      | StrPriExp

    StrPriExp
      = "(" StrExp ")"  -- paren
      | BinS
      | ChrS
      | CopychrS
      | DecS
      | HexS
      | InkeyS
      | LeftS
      | LowerS
      | MidS
      | RightS
      | SpaceS
      | StrS
      | StringS
      | UpperS
      | StrFnIdent
      | StrArrayIdent
      | StrPlainIdent
      | string

    NumExp
      = XorExp

    XorExp
      = OrExp xor XorExp  -- xor
      | OrExp

    OrExp
      = AndExp or OrExp  -- or
      | AndExp

    AndExp
      = NotExp and AndExp  -- and
      | NotExp

    NotExp
      = not NotExp  -- not
      | StrCmpExp
      | CmpExp

    StrCmpExp
      = StrAddExp "=" StrAddExp  -- eq
      | StrAddExp "<>" StrAddExp  -- ne
      | StrAddExp "<" StrAddExp  -- lt
      | StrAddExp "<=" StrAddExp  -- le
      | StrAddExp ">" StrAddExp  -- gt
      | StrAddExp ">=" StrAddExp  -- ge

    CmpExp
      = CmpExp "=" AddExp  -- eq
      | CmpExp "<>" AddExp  -- ne
      | CmpExp "<" AddExp  -- lt
      | CmpExp "<=" AddExp  -- le
      | CmpExp ">" AddExp  -- gt
      | CmpExp ">=" AddExp  -- ge
      | AddExp

    AddExp
      = AddExp "+" ModExp  -- plus
      | AddExp "-" ModExp  -- minus
      | ModExp

    ModExp
      = ModExp mod DivExp -- mod
      | DivExp

    DivExp
      = DivExp "\\\\" MulExp -- div
      | MulExp

    MulExp
      = MulExp "*" ExpExp  -- times
      | MulExp "/" ExpExp  -- divide
      | ExpExp

    ExpExp
      = PriExp "^" ExpExp  -- power
      | PriExp

    PriExp
      = "(" NumExp ")"  -- paren
      | "+" PriExp   -- pos
      | "-" PriExp   -- neg
      | FnIdent
      | ArrayIdent
      | PlainIdent
      | number
      | Abs
      | AddressOf
      | Asc
      | Atn
      | Cint
      | Cos
      | Creal
      | Derr
      | Eof
      | Erl
      | Err
      | Exp
      | Fix
      | Fre
      | Himem
      | Inkey
      | Inp
      | Instr
      | Int
      | Joy
      | Len
      | Log
      | Log10
      | Max
      | Min
      | Peek
      | Pi
      | Pos
      | Remain
      | Rnd
      | Round
      | Sgn
      | Sin
      | Sq
      | Sqr
      | Tan
      | Test
      | Testr
      | Time
      | Unt
      | Val
      | Vpos
      | Xpos
      | Ypos

    CondExp
      = NumExp

    PlainIdent
      = ident

    StrPlainIdent
      = strIdent

    ArrayArgs
      = NonemptyListOf<NumExp, ",">

    ArrayIdent
      = ident "(" ArrayArgs ")"
      | ident "[" ArrayArgs "]"

    StrArrayIdent
      = strIdent "(" ArrayArgs ")"
      | strIdent "[" ArrayArgs "]"

    DimArrayArgs
      = NonemptyListOf<NumExp, ",">

    DimArrayIdent
      = ident "(" DimArrayArgs ")"
      | strIdent "(" DimArrayArgs ")"
      | ident "[" DimArrayArgs "]"
      | strIdent "[" DimArrayArgs "]"

    EraseIdent
     = strIdent
     | ident

    SimpleIdent
      = StrPlainIdent
      | PlainIdent

    AnyIdent
      = StrArrayIdent
      | ArrayIdent
      | StrPlainIdent
      | PlainIdent

    FnIdent
      = fnIdent AnyFnArgs?

    StrFnIdent
      = strFnIdent AnyFnArgs?

    AnyFnArg
      = StrExp
      | NumExp

    AnyFnArgs
      = "(" ListOf<AnyFnArg, ","> ")"

    AnyExp
      = StrExp
      | NumExp

    keyword
      = abs | after | and | asc | atn | auto | binS | border | break
      | call | cat | chain | chrS | cint | clear | clg | closein | closeout | cls | cont | copychrS | cos | creal | cursor
      | data | decS | def | defint | defreal | defstr | deg | delete | derr | di | dim | draw | drawr
      | edit | ei | else | endLit | ent | env | eof | erase | erl | err | error | every | exp | fill | fix | fn | for | frame | fre | function | gosub | goto | graphics
      | hexS | himem | if | ink | inkey | inkeyS|  inp | input | instr | int | joy | key | leftS | len | let | line | list | load | locate | log | log10 | lowerS
      | mask | max | memory | merge | midS | min | mod | mode | move | mover | new | next | not | on | openin | openout | or | origin | out
      | paper | peek | pen | pi | plot | plotr | poke | pos | print
      | rad | randomize | read | release | rem | remain | renum | restore | resume | return | rightS | rnd | round | run
      | save | sgn | shared | sin | sound | spaceS | spc | speed | sq | sqr | step | stop | strS | stringS | sub | swap | symbol
      | tab | tag | tagoff | tan | test | testr | then | time | to | troff | tron | unt | upperS | using
      | val | vpos | wait | wend | while | width | window | write | xor | xpos | ypos | zone

    abs
      = ("abs" | "ABS") ~identPart
    after
      = ("after" | "AFTER") ~identPart
    and
      = ("and" | "AND") ~identPart
    asc
      = ("asc" | "ASC") ~identPart
    atn
      = ("atn" | "ATN") ~identPart
    auto
      = ("auto" | "AUTO") ~identPart
    binS
      = ("bin$" | "BIN$") ~identPart
    border
      = ("border" | "BORDER") ~identPart
    break
      = ("break" | "BREAK") ~identPart
    call
      = ("call" | "CALL") ~identPart
    cat
      = ("cat" | "CAT") ~identPart
    chain
      = ("chain" | "CHAIN") ~identPart
    chrS
      = ("chr$" | "CHR$") ~identPart
    cint
      = ("cint" | "CINT") ~identPart
    clear
      = ("clear" | "CLEAR") ~identPart
    clg
      = ("clg" | "CLG") ~identPart
    closein
      = ("closein" | "CLOSEIN") ~identPart
    closeout
      = ("closeout" | "CLOSEOUT") ~identPart
    cls
      = ("cls" | "CLS") ~identPart
    cont
      = ("cont" | "CONT") ~identPart
    copychrS
      = ("copychr$" | "COPYCHR$") ~identPart
    cos
      = ("cos" | "COS") ~identPart
    creal
      = ("creal" | "CREAL") ~identPart
    cursor
      = ("cursor" | "CURSOR") ~identPart
    data
      = ("data" | "DATA") ~identPart
    decS
      = ("dec$" | "DEC$") ~identPart
    def
      = ("def" | "DEF") ~identPart
    defint
      = ("defint" | "DEFINT") ~identPart
    defreal
      = ("defreal" | "DEFREAL") ~identPart
    defstr
      = ("defstr" | "DEFSTR") ~identPart
    deg
      = ("deg" | "DEG") ~identPart
    delete
      = ("delete" | "DELETE") ~identPart
    derr
      = ("derr" | "DERR") ~identPart
    di
      = ("di" | "DI") ~identPart
    dim
      = ("dim" | "DIM") ~identPart
    draw
      = ("draw" | "DRAW") ~identPart
    drawr
      = ("drawr" | "DRAWR") ~identPart
    edit
      = ("edit" | "EDIT") ~identPart
    ei
      = ("ei" | "EI") ~identPart
    else
      = ("else" | "ELSE") ~identPart
    endLit
      = ("end" | "END") ~identPart
    ent
      = ("ent" | "ENT") ~identPart
    env
      = ("env" | "ENV") ~identPart
    eof
      = ("eof" | "EOF") ~identPart
    erase
      = ("erase" | "ERASE") ~identPart
    erl
      = ("erl" | "ERL") ~identPart
    err
      = ("err" | "ERR") ~identPart
    error
      = ("error" | "ERROR") ~identPart
    every
      = ("every" | "EVERY") ~identPart
    exp
      = ("exp" | "EXP") ~identPart
    fill
      = ("fill" | "FILL") ~identPart
    fix
      = ("fix" | "FIX") ~identPart
    fn
      = ("fn" | "FN")
    for
      = ("for" | "FOR") ~identPart
    frame
      = ("frame" | "FRAME") ~identPart
    fre
      = ("fre" | "FRE") ~identPart
    gosub
      = ("gosub" | "GOSUB") ~identPart
    goto
      = ("goto" | "GOTO") ~identPart
    graphics
      = ("graphics" | "GRAPHICS") ~identPart
    hexS
      = ("hex$" | "HEX$") ~identPart
    himem
      = ("himem" | "HIMEM") ~identPart
    if
      = ("if" | "IF") ~identPart
    ink
      = ("ink" | "INK") ~identPart
    inkey
      = ("inkey" | "INKEY") ~identPart
    inkeyS
      = ("inkey$" | "INKEY$") ~identPart
    inp
      = ("inp" | "INP") ~identPart
    input
      = ("input" | "INPUT") ~identPart
    instr
      = ("instr" | "INSTR") ~identPart
    int
      = ("int" | "INT") ~identPart
    joy
      = ("joy" | "JOY") ~identPart
    key
      = ("key" | "KEY") ~identPart
    leftS
      = ("left$" | "LEFT$") ~identPart
    len
      = ("len" | "LEN") ~identPart
    let
      = ("let" | "LET") ~identPart
    line
      = ("line" | "LINE") ~identPart
    list
      = ("list" | "LIST") ~identPart
    load
      = ("load" | "LOAD") ~identPart
    locate
      = ("locate" | "LOCATE") ~identPart
    log
      = ("log" | "LOG") ~identPart
    log10
      = ("log10" | "LOG10") ~identPart
    lowerS
      = ("lower$" | "LOWER$") ~identPart
    mask
      = ("mask" | "MASK") ~identPart
    max
      = ("max" | "MAX") ~identPart
    memory
      = ("memory" | "MEMORY") ~identPart
    merge
      = ("merge" | "MERGE") ~identPart
    midS
      = ("mid$" | "MID$") ~identPart
    min
      = ("min" | "MIN") ~identPart
    mod
      = ("mod" | "MOD") ~identPart
    mode
      = ("mode" | "MODE") ~identPart
    move
      = ("move" | "MOVE") ~identPart
    mover
      = ("mover" | "MOVER") ~identPart
    new
      = ("new" | "NEW") ~identPart
    next
      = ("next" | "NEXT") ~identPart
    not
      = ("not" | "NOT") ~identPart
    on
      = ("on" | "ON") ~identPart
    openin
      = ("openin" | "OPENIN") ~identPart
    openout
      = ("openout" | "OPENOUT") ~identPart
    or
      = ("or" | "OR") ~identPart
    origin
      = ("origin" | "ORIGIN") ~identPart
    out
      = ("out" | "OUT") ~identPart
    paper
      = ("paper" | "PAPER") ~identPart
    peek
      = ("peek" | "PEEK") ~identPart
    pen
      = ("pen" | "PEN") ~identPart
    pi
      = ("pi" | "PI") ~identPart
    plot
      = ("plot" | "PLOT") ~identPart
    plotr
      = ("plotr" | "PLOTR") ~identPart
    poke
      = ("poke" | "POKE") ~identPart
    pos
      = ("pos" | "POS") ~identPart
    print
      = ("print" | "PRINT") ~identPart
    rad
      = ("rad" | "RAD") ~identPart
    randomize
      = ("randomize" | "RANDOMIZE") ~identPart
    read
      = ("read" | "READ") ~identPart
    release
      = ("release" | "RELEASE") ~identPart
    rem
      = ("rem" | "REM") ~identPart
    remain
      = ("remain" | "REMAIN") ~identPart
    renum
      = ("renum" | "RENUM") ~identPart
    restore
      = ("restore" | "RESTORE") ~identPart
    resume
      = ("resume" | "RESUME") ~identPart
    return
      = ("return" | "RETURN") ~identPart
    rightS
      = ("right$" | "RIGHT$") ~identPart
    rnd
      = ("rnd" | "RND") ~identPart
    round
      = ("round" | "ROUND") ~identPart
    run
      = ("run" | "RUN") ~identPart
    save
      = ("save" | "SAVE") ~identPart
    sgn
      = ("sgn" | "SGN") ~identPart
    sin
      = ("sin" | "SIN") ~identPart
    sound
      = ("sound" | "SOUND") ~identPart
    spaceS
      = ("space$" | "SPACE$") ~identPart
    spc
      = ("spc" | "SPC") ~identPart
    speed
      = ("speed" | "SPEED") ~identPart
    sq
      = ("sq" | "SQ") ~identPart
    sqr
      = ("sqr" | "SQR") ~identPart
    step
      = ("step" | "STEP") ~identPart
    stop
      = ("stop" | "STOP") ~identPart
    strS
      = ("str$" | "STR$") ~identPart
    stringS
      = ("string$" | "STRING$") ~identPart
    swap
      = ("swap" | "SWAP") ~identPart
    symbol
      = ("symbol" | "SYMBOL") ~identPart
    tab
      = ("tab" | "TAB") ~identPart
    tag
      = ("tag" | "TAG") ~identPart
    tagoff
      = ("tagoff" | "TAGOFF") ~identPart
    tan
      = ("tan" | "TAN") ~identPart
    test
      = ("test" | "TEST") ~identPart
    testr
      = ("testr" | "TESTR") ~identPart
    then
      = ("then" | "THEN") ~identPart
    time
      = ("time" | "TIME") ~identPart
    to
      = ("to" | "TO") ~identPart
    troff
      = ("troff" | "TROFF") ~identPart
    tron
      = ("tron" | "TRON") ~identPart
    unt
      = ("unt" | "UNT") ~identPart
    upperS
      = ("upper$" | "UPPER$") ~identPart
    using
      = ("using" | "USING") ~identPart
    val
      = ("val" | "VAL") ~identPart
    vpos
      = ("vpos" | "VPOS") ~identPart
    wait
      = ("wait" | "WAIT") ~identPart
    wend
      = ("wend" | "WEND") ~identPart
    while
      = ("while" | "WHILE") ~identPart
    width
      = ("width" | "WIDTH") ~identPart
    window
      = ("window" | "WINDOW") ~identPart
    write
      = ("write" | "WRITE") ~identPart
    xor
      = ("xor" | "XOR") ~identPart
    xpos
      = ("xpos" | "XPOS") ~identPart
    ypos
      = ("ypos" | "YPOS") ~identPart
    zone
      = ("zone" | "ZONE") ~identPart
    function
      = ("function" | "FUNCTION") ~identPart
    sub
      = ("sub" | "SUB") ~identPart
    shared
      = ("shared" | "SHARED") ~identPart

    ident (an identifier)
      = ~keyword identName ("%" | "!")?

    fnIdent
      = fn space* ~keyword identName ("%" | "!")?

    rsxIdentName = letter identPart*

    identName = identStart identPart*

    identStart = letter

    identPart = alnum | "."

    strIdent
      = ~keyword identName "$"

    strFnIdent
      = fn space* ~keyword identName "$"

    binaryDigit = "0".."1"

    dataUnquoted = (~(eol | "," | ":" | "'") any)*

    exponentPart = ("e" | "E") signedDecimal

    decimalValue  (decimal number)
      = digit* "." digit+ exponentPart* -- fract
      | digit+            exponentPart* -- whole

    hexValue
      = "&" hexDigit+

    binaryValue
      = caseInsensitive<"&x"> binaryDigit+

    number  (a number)
      = decimalValue
      | hexValue
      | binaryValue

    signedDecimal
      = ("+" | "-")? decimalValue

    partToEol
      = (~eol any)*

    stringDelimiter = "\\""

    string
      = stringDelimiter (~(stringDelimiter | eol | end) any)* (stringDelimiter | &eol | &end)

    label = digit+

    space := " " | "	"

    eol (end of line)
      = "\\n"
    }
  `
    };

    const _SemanticsHelper = class _SemanticsHelper {
      constructor() {
        this.lineIndex = 0;
        this.indent = 0;
        this.compileMessages = [];
        this.variables = {};
        this.variableScopes = {};
        this.varLetterTypes = {};
        this.currentFunction = "";
        this.definedLabels = [];
        this.usedLabels = {};
        this.dataList = [];
        this.dataIndex = 0;
        this.restoreMap = {};
        this.instrMap = {};
        this.isDeg = false;
        this.isTag = false;
        this.syntaxTarget = "loco20";
        this.currentRoutineKind = "";
        this.currentRoutineName = "";
        this.routineLocals = {};
        this.routineParameters = {};
        this.routineShared = {};
        this.routineFunctions = {};
        this.defContextStatus = "";
        // collect | use | ""
        this.defContextVars = [];
      }
      addCompileMessage(message) {
        this.compileMessages.push(message);
      }
      getSyntaxTarget() {
        return this.syntaxTarget;
      }
      setSyntaxTarget(syntaxTarget) {
        this.syntaxTarget = syntaxTarget;
      }
      reportSyntaxExtension(feature, location) {
        if (this.syntaxTarget === "loco11") {
          this.addCompileMessage(`WARNING: Not valid Loco BASIC 1.1 syntax: ${feature} (${location})`);
        }
      }
      getCompileMessages() {
        return this.compileMessages;
      }
      getDeg() {
        return this.isDeg;
      }
      setDeg(isDeg) {
        this.isDeg = isDeg;
      }
      getTag() {
        return this.isTag;
      }
      setTag(isTag) {
        this.isTag = isTag;
      }
      beginRoutine(name, kind) {
        this.currentRoutineKind = kind;
        this.currentRoutineName = name.toLowerCase();
        this.currentFunction = `routine:${this.currentRoutineName}`;
        this.routineLocals[this.currentRoutineName] = {};
        this.routineParameters[this.currentRoutineName] = {};
        this.routineShared[this.currentRoutineName] = {};
      }
      endRoutine() {
        this.currentRoutineKind = "";
        this.currentRoutineName = "";
        this.currentFunction = "";
      }
      getCurrentRoutineKind() {
        return this.currentRoutineKind;
      }
      getCurrentRoutineName() {
        return this.currentRoutineName;
      }
      registerRoutineFunction(name) {
        this.routineFunctions[name.toLowerCase()] = true;
      }
      isRoutineFunction(name) {
        return this.routineFunctions[name.toLowerCase()] ?? false;
      }
      isRoutineScope(name) {
        return name.startsWith("routine:");
      }
      addRoutineParameter(name) {
        var _a, _b, _c, _d;
        name = name.toLowerCase();
        ((_a = this.routineLocals)[_b = this.currentRoutineName] ?? (_a[_b] = {}))[name] = true;
        ((_c = this.routineParameters)[_d = this.currentRoutineName] ?? (_c[_d] = {}))[name] = true;
        this.createVariableOrCount(name, name.endsWith("$") ? "S" : "", this.currentFunction);
      }
      addSharedVariable(name, type = "") {
        var _a, _b;
        if (!this.currentRoutineKind) {
          this.addCompileMessage("ERROR: SHARED is only valid inside a FUNCTION or SUB.");
          return;
        }
        name = name.toLowerCase();
        ((_a = this.routineShared)[_b = this.currentRoutineName] ?? (_a[_b] = {}))[name] = true;
        this.createVariableOrCount(name, type || (name.endsWith("$") ? "S" : ""), "");
      }
      getRoutineLocalVariables(name) {
        return Object.keys(this.routineLocals[name] ?? {}).filter(
          (variableName) => !this.routineParameters[name]?.[variableName] && !this.routineShared[name]?.[variableName]
        );
      }
      getRoutineReturnVariable() {
        return "_routineResult";
      }
      addIndent(num) {
        this.indent += num;
        return this.indent;
      }
      setIndent(indent) {
        this.indent = indent;
      }
      getIndent() {
        return this.indent;
      }
      getIndentStr() {
        if (this.indent < 0) {
          console.error("getIndentStr: lineIndex=", this.lineIndex, ", indent=", this.indent);
          return "";
        }
        return " ".repeat(this.indent);
      }
      addDataIndex(count) {
        return this.dataIndex += count;
      }
      getDataIndex() {
        return this.dataIndex;
      }
      addDefinedLabel(label, line) {
        this.definedLabels.push({
          label,
          first: line,
          last: -1,
          dataIndex: -1
        });
      }
      getDefinedLabels() {
        return this.definedLabels;
      }
      addUsedLabel(label, type) {
        const usedLabelsForType = this.usedLabels[type] ?? (this.usedLabels[type] = {});
        const usedLabel = usedLabelsForType[label] ?? (usedLabelsForType[label] = { count: 0 });
        usedLabel.count += 1;
      }
      getUsedLabels() {
        return this.usedLabels;
      }
      getInstrMap() {
        return this.instrMap;
      }
      addInstr(name) {
        this.instrMap[name] = (this.instrMap[name] || 0) + 1;
        return this.instrMap[name];
      }
      getVariables() {
        return Object.keys(this.variables);
      }
      createVariableOrCount(name, type, scope = this.currentFunction) {
        const variable = this.variables[name];
        if (!variable) {
          this.variables[name] = {
            count: 1,
            type
          };
        } else {
          variable.count += 1;
          if (type !== variable.type) {
            console.warn(`Var type changed for '${name}': ${variable.type} => ${type}`);
            this.addCompileMessage(`WARNING: Variable has plain and array type: ${name}`);
            variable.type = type;
          }
        }
        const variableScope = this.variableScopes[name] ?? (this.variableScopes[name] = {});
        variableScope[scope] = (variableScope[scope] || 0) + 1;
      }
      getVariable(name, type = "") {
        var _a, _b;
        name = name.toLowerCase();
        const matches = name.match(/\/\* not supported: [%|!] \*\//);
        if (matches) {
          name = name.substring(0, matches.index);
        }
        if (_SemanticsHelper.reJsKeyword.test(name)) {
          name = `_${name}`;
        }
        if (name === this.getRoutineReturnVariable().toLowerCase()) {
          return this.getRoutineReturnVariable();
        }
        if (this.currentRoutineKind === "function" && name === this.currentRoutineName) {
          return this.getRoutineReturnVariable();
        }
        const defContextStatus = this.defContextStatus;
        if (defContextStatus === "") {
          if (this.currentRoutineKind) {
            if (this.routineShared[this.currentRoutineName]?.[name]) {
              this.createVariableOrCount(name, type, "");
            } else {
              ((_a = this.routineLocals)[_b = this.currentRoutineName] ?? (_a[_b] = {}))[name] = true;
              this.createVariableOrCount(name, type, this.currentFunction);
            }
          } else {
            this.createVariableOrCount(name, type);
          }
        } else if (defContextStatus === "collect") {
          this.defContextVars.push(name);
        } else if (defContextStatus === "use") {
          if (!this.defContextVars.includes(name)) {
            this.createVariableOrCount(name, type);
          }
        }
        return name + (matches ? matches[0] : "");
      }
      getVariableEntry(name) {
        return this.variables[name];
      }
      getVariableScopes() {
        return this.variableScopes;
      }
      setCurrentFunction(label) {
        this.currentFunction = label;
      }
      setDefContextStatus(status) {
        this.defContextStatus = status;
        if (status === "collect" || status === "") {
          this.defContextVars.length = 0;
        }
      }
      setVarLetterTypes(letters, type) {
        for (const letter of letters) {
          this.varLetterTypes[letter] = type;
        }
      }
      getVarLetterType(name) {
        const letter = name.charAt(0);
        return this.varLetterTypes[letter] || "";
      }
      static deleteAllItems(items) {
        for (const name in items) {
          delete items[name];
        }
      }
      incrementLineIndex() {
        this.lineIndex += 1;
        return this.lineIndex;
      }
      getRestoreMap() {
        return this.restoreMap;
      }
      addRestoreLabel(label) {
        this.restoreMap[label] = -1;
      }
      getDataList() {
        return this.dataList;
      }
      resetParser() {
        this.lineIndex = 0;
        this.indent = 0;
        this.compileMessages.length = 0;
        _SemanticsHelper.deleteAllItems(this.variables);
        _SemanticsHelper.deleteAllItems(this.variableScopes);
        _SemanticsHelper.deleteAllItems(this.varLetterTypes);
        this.currentFunction = "";
        this.definedLabels.length = 0;
        _SemanticsHelper.deleteAllItems(this.usedLabels);
        this.dataList.length = 0;
        this.dataIndex = 0;
        _SemanticsHelper.deleteAllItems(this.restoreMap);
        _SemanticsHelper.deleteAllItems(this.instrMap);
        this.isDeg = false;
        this.isTag = false;
        this.currentRoutineKind = "";
        this.currentRoutineName = "";
        _SemanticsHelper.deleteAllItems(this.routineLocals);
        _SemanticsHelper.deleteAllItems(this.routineParameters);
        _SemanticsHelper.deleteAllItems(this.routineShared);
        _SemanticsHelper.deleteAllItems(this.routineFunctions);
        this.defContextStatus = "";
        this.defContextVars.length = 0;
      }
    };
    _SemanticsHelper.reJsKeyword = /^(arguments|await|break|case|catch|class|const|continue|debugger|default|delete|do|else|enum|eval|export|extends|false|finally|for|function|if|implements|import|in|instanceof|interface|let|new|null|package|private|protected|public|return|static|super|switch|this|throw|true|try|typeof|var|void|while|with|yield)$/;
    let SemanticsHelper = _SemanticsHelper;

    const CommaOpChar = "\u2192";
    const TabOpChar = "\u21D2";
    const knownRsx = ["arc", "circle", "date", "ellipse", "geolocation", "pitch", "polygon", "rect", "say", "time"];
    const basicErrors = [
      "Improper argument",
      // 0
      "Unexpected NEXT",
      // 1
      "Syntax Error",
      // 2
      "Unexpected RETURN",
      // 3
      "DATA exhausted",
      // 4
      "Improper argument",
      // 5
      "Overflow",
      // 6
      "Memory full",
      // 7
      "Line does not exist",
      // 8
      "Subscript out of range",
      // 9
      "Array already dimensioned",
      // 10
      "Division by zero",
      // 11
      "Invalid direct command",
      // 12
      "Type mismatch",
      // 13
      "String space full",
      // 14
      "String too long",
      // 15
      "String expression too complex",
      // 16
      "Cannot CONTinue",
      // 17
      "Unknown user function",
      // 18
      "RESUME missing",
      // 19
      "Unexpected RESUME",
      // 20
      "Direct command found",
      // 21
      "Operand missing",
      // 22
      "Line too long",
      // 23
      "EOF met",
      // 24
      "File type error",
      // 25
      "NEXT missing",
      // 26
      "File already open",
      // 27
      "Unknown command",
      // 28
      "WEND missing",
      // 29
      "Unexpected WEND",
      // 30
      "File not open",
      // 31,
      "Broken",
      // 32 "Broken in" (derr=146: xxx not found)
      "Unknown error"
      // 33...
    ];

    function evalResult(node) {
      const evaluate = node.eval;
      return evaluate.call(node);
    }
    function evalString(node) {
      const result = evalResult(node);
      if (typeof result !== "string") {
        throw new TypeError("Expected semantic evaluation to return a string");
      }
      return result;
    }
    function evalOptionalString(node) {
      if (!node) {
        return void 0;
      }
      const result = evalResult(node);
      if (result === void 0 || typeof result === "string") {
        return result;
      }
      throw new TypeError("Expected semantic evaluation to return a string or undefined");
    }
    function isLexicalNode(node) {
      const lexicalNode = node;
      return lexicalNode.isLexical();
    }
    function evalChildren(children) {
      return children.map(evalString);
    }
    function evalOptionalArg(arg) {
      const argEval = evalOptionalString(arg.child(0));
      return argEval !== void 0 ? `, ${argEval}` : "";
    }
    function createComparisonExpression(a, op, b) {
      return `-(${evalString(a)} ${op} ${evalString(b)})`;
    }
    function expandLetterRanges(lettersAndRanges) {
      const letters = lettersAndRanges.flatMap(
        (x) => x.length === 1 ? x : Array.from(
          { length: x.charCodeAt(2) - x.charCodeAt(0) + 1 },
          (_, i) => String.fromCharCode(x.charCodeAt(0) + i)
        )
      );
      return letters;
    }
    function getSemanticsActions(semanticsHelper) {
      const adaptIdentName = (str) => str.replace(/\./g, "_");
      const drawMovePlot = (lit, x, _comma1, y, _comma2, pen, _comma3, mode) => {
        const command = lit.sourceString.toLowerCase();
        semanticsHelper.addInstr(command);
        const modeStr = mode.numChildren > 0 ? notSupported(mode.child(0)) : "";
        return `${command}(${evalString(x)}, ${evalString(y)}${evalOptionalArg(pen)}${modeStr})`;
      };
      const cosSinTan = (lit, _open, num, _close) => {
        const func = lit.sourceString.toLowerCase();
        semanticsHelper.addInstr(func);
        if (!semanticsHelper.getDeg()) {
          return `${func}(${evalString(num)})`;
        }
        semanticsHelper.addInstr("toRad");
        return `${func}(toRad(${evalString(num)}))`;
      };
      const loopBlock = (startNode, content, separator, endNode) => {
        const startStr = evalString(startNode);
        const contentStr = evalChildren(content.children).join(";");
        const endStr = evalString(endNode);
        let separatorStr = evalString(separator);
        if (contentStr && !contentStr.endsWith("}")) {
          separatorStr = ";" + separatorStr;
        }
        return `${startStr}${contentStr}${separatorStr}${endStr}`;
      };
      const uncommentNotSupported = (str) => {
        const regExpNotSupp = new RegExp("/\\* not supported: (.*) \\*/");
        if (regExpNotSupp.test(str)) {
          return str.replace(regExpNotSupp, "$1");
        }
        return str;
      };
      const evalAnyFn = (arg) => {
        if (arg.isIteration()) {
          return arg.children.map(evalAnyFn).join(",");
        } else if (isLexicalNode(arg) || arg.isTerminal()) {
          return arg.sourceString;
        }
        const argStr = evalString(arg);
        return uncommentNotSupported(argStr);
      };
      const notSupported = (str, ...args) => {
        const name = evalAnyFn(str);
        const argList = args.map(evalAnyFn);
        const argStr = argList.length ? ` ${argList.join(" ")}` : "";
        const isRsx = name === "|" && args.length > 0;
        let interval = isRsx ? str.source.coverageWith(args[0].source) : str.source;
        if (!isRsx) {
          for (const arg of args) {
            const node = arg.isOptional() && arg.numChildren === 1 ? arg.child(0) : arg;
            if (!isLexicalNode(node) || node.ctorName !== node.sourceString.toLowerCase()) {
              break;
            }
            interval = interval.coverageWith(node.source);
          }
        }
        const message = interval.getLineAndColumnMessage();
        semanticsHelper.addCompileMessage(`WARNING: Not supported: ${message}`);
        return `/* not supported: ${name}${uncommentNotSupported(argStr)} */`;
      };
      function getFirstSubroutine(definedLabels) {
        const usedLabels = semanticsHelper.getUsedLabels();
        const gosubLabels = usedLabels["gosub"] || {};
        for (const label of definedLabels) {
          if (gosubLabels[label.label]) {
            return label;
          }
        }
        return null;
      }
      function processSubroutines(lineList, definedLabels, variableList, variableScopes) {
        const usedLabels = semanticsHelper.getUsedLabels();
        const gosubLabels = usedLabels["gosub"] || {};
        const awaitLabels = [];
        let subroutineStart;
        for (const label of definedLabels) {
          if (gosubLabels[label.label]) {
            subroutineStart = label;
          }
          if (subroutineStart && label.last >= 0) {
            const first = subroutineStart.first;
            const indent = lineList[first].search(/\S|$/);
            const indentStr = " ".repeat(indent);
            const funcVars = [];
            for (const varName of variableList) {
              const usage = variableScopes[varName] ?? {};
              const nonRoutineScopes = Object.keys(usage).filter((scope) => !semanticsHelper.isRoutineScope(scope));
              if (usage[subroutineStart.label] && nonRoutineScopes.length === 1) {
                funcVars.push(varName);
              }
            }
            let hasAwait = false;
            for (let i = first; i <= label.last; i += 1) {
              if (lineList[i].includes("await ")) {
                hasAwait = true;
              }
              lineList[i] = "  " + lineList[i];
              lineList[i] = lineList[i].replace(/\n/g, "\n  ");
            }
            const asyncStr = hasAwait ? "async " : "";
            let funcVarDecl = "";
            if (funcVars.length > 0) {
              funcVarDecl = `
${indentStr}  let ` + funcVars.map((v) => semanticsHelper.getVariableEntry(v)?.type === "A" ? `${v} = []` : v.endsWith("$") ? `${v} = ""` : `${v} = 0`).join(", ") + ";";
            }
            lineList[first] = `${indentStr}${asyncStr}function _${subroutineStart.label}() {${funcVarDecl}${indentStr}
` + lineList[first];
            lineList[label.last] = lineList[label.last].replace(`${indentStr}  return;`, `${indentStr}}`);
            if (hasAwait) {
              awaitLabels.push(subroutineStart.label);
            }
            subroutineStart = void 0;
          }
        }
        return awaitLabels;
      }
      function propagateAsync(lineList, definedLabels, seedAsyncLabels) {
        const asyncLabels = new Set(seedAsyncLabels);
        let changed = true;
        while (changed) {
          changed = false;
          for (const d of definedLabels) {
            if (d.last < 0) {
              continue;
            }
            let functionNeedsAsync = false;
            for (let i = d.first; i <= d.last; i += 1) {
              for (const asyncLabel of asyncLabels) {
                const call = `_${asyncLabel}(`;
                const awaitedCall = `await _${asyncLabel}(`;
                const funcDef = `function _${asyncLabel}(`;
                if (lineList[i].includes(call) && !lineList[i].includes(funcDef) && !lineList[i].includes(awaitedCall)) {
                  lineList[i] = lineList[i].replace(call, awaitedCall);
                  changed = true;
                  functionNeedsAsync = true;
                } else if (lineList[i].includes(awaitedCall)) {
                  functionNeedsAsync = true;
                }
              }
            }
            if (functionNeedsAsync && !asyncLabels.has(d.label)) {
              asyncLabels.add(d.label);
              if (lineList[d.first].includes("function ") && !lineList[d.first].includes("async function ")) {
                lineList[d.first] = lineList[d.first].replace("function ", "async function ");
              }
              changed = true;
            }
          }
        }
        return asyncLabels;
      }
      const addSemicolon = (str) => {
        return str.endsWith("}") ? str : str + ";";
      };
      const stringCapitalize = (str) => {
        return str.charAt(0).toUpperCase() + str.substring(1);
      };
      const formatIfBlock = (ifLit, condExp, thenContent, elseBody) => {
        semanticsHelper.reportSyntaxExtension("multi-line IF", ifLit.source.getLineAndColumnMessage());
        const initialIndent = semanticsHelper.getIndentStr();
        semanticsHelper.addIndent(2);
        const increasedIndent = semanticsHelper.getIndentStr();
        const condition = evalString(condExp);
        const thenBody = evalChildren(thenContent.children).join("");
        let result = `if (${condition}) {
${increasedIndent}${thenBody}`;
        if (elseBody !== void 0) {
          result += `
${initialIndent}} else {
${increasedIndent}${elseBody}`;
        }
        result += `
${initialIndent}}`;
        semanticsHelper.addIndent(-2);
        return result;
      };
      const semantics = {
        Program(lines) {
          const lineList = evalChildren(lines.children);
          const variableList = semanticsHelper.getVariables();
          const variableScopes = semanticsHelper.getVariableScopes();
          const globalVars = variableList.filter((varName) => {
            const usage = variableScopes[varName] ?? {};
            const nonRoutineScopes = Object.keys(usage).filter((scope) => !semanticsHelper.isRoutineScope(scope));
            return usage[""] || nonRoutineScopes.length > 1;
          });
          const variableDeclarations = globalVars.length ? "let " + globalVars.map((v) => semanticsHelper.getVariableEntry(v)?.type === "A" ? `${v} = []` : v.endsWith("$") ? `${v} = ""` : `${v} = 0`).join(", ") + ";" : "";
          const definedLabels = semanticsHelper.getDefinedLabels();
          const awaitLabels = processSubroutines(lineList, definedLabels, variableList, variableScopes);
          const asyncLabels = propagateAsync(lineList, definedLabels, awaitLabels);
          if (asyncLabels.size && definedLabels.length) {
            const firstLabel = getFirstSubroutine(definedLabels);
            if (firstLabel) {
              const firstLabelIndex = firstLabel.first;
              for (const label of asyncLabels) {
                const regEx = new RegExp(`_${label}\\(\\);`, "g");
                for (let i = 0; i < firstLabelIndex; i += 1) {
                  lineList[i] = lineList[i].replace(regEx, `await _${label}();`);
                }
              }
            }
          }
          const instrMap = semanticsHelper.getInstrMap();
          const dataList = semanticsHelper.getDataList();
          let dataListSnippet = "";
          if (dataList.length) {
            const restoreMap = semanticsHelper.getRestoreMap();
            for (const label of definedLabels) {
              if (restoreMap[label.label] === -1) {
                restoreMap[label.label] = label.dataIndex;
              }
            }
            for (const key of Object.keys(restoreMap)) {
              if (restoreMap[key] < 0) {
                restoreMap[key] = 0;
              }
            }
            dataListSnippet = `
function _defineData() {
	_o._data = [
${dataList.join(",\n")}
	];
	_o._restoreMap = ${JSON.stringify(restoreMap)};
}
`;
          }
          const libraryFunctions = Object.keys(instrMap).sort();
          const codeLines = [
            '"use strict";',
            libraryFunctions.length ? `const {${libraryFunctions.join(", ")}} = _o;` : "",
            dataList.length ? "_defineData();" : "",
            variableDeclarations,
            ...lineList.filter((line) => line.trimEnd() !== ""),
            dataListSnippet
          ].filter(Boolean);
          let lineStr = codeLines.join("\n");
          if (!lineStr.endsWith("\n")) {
            lineStr += "\n";
          }
          return lineStr;
        },
        LabelRange(start, minus, end) {
          return [start, minus, end].map((node) => evalAnyFn(node)).join("");
        },
        LetterRange(start, minus, end) {
          return [start, minus, end].map((node) => evalAnyFn(node)).join("");
        },
        Line(label, stmts, colons2, comment, _eol) {
          const labelString = label.sourceString;
          const currentLineIndex = semanticsHelper.incrementLineIndex() - 1;
          if (labelString) {
            semanticsHelper.addDefinedLabel(labelString, currentLineIndex);
            const usedLabels = semanticsHelper.getUsedLabels();
            const gosubLabels = usedLabels["gosub"] || {};
            if (gosubLabels[labelString]) {
              semanticsHelper.setCurrentFunction(labelString);
            }
          }
          const lineStr = evalString(stmts);
          if (colons2.children.length) {
            notSupported(colons2);
          }
          if (lineStr === "return") {
            const definedLabels = semanticsHelper.getDefinedLabels();
            if (definedLabels.length) {
              const lastLabelItem = definedLabels[definedLabels.length - 1];
              lastLabelItem.last = currentLineIndex;
            }
            semanticsHelper.setCurrentFunction("");
          }
          const commentStr = comment.sourceString ? `; //${comment.sourceString.substring(1)}` : "";
          const semi = lineStr === "" || lineStr.endsWith("{") || lineStr.endsWith("}") || lineStr.startsWith("//") || commentStr ? "" : ";";
          const indentStr = semanticsHelper.getIndentStr();
          return indentStr + lineStr + commentStr + semi;
        },
        Statements(colons1, stmt, colons2, stmts) {
          if (colons1.children.length) {
            notSupported(colons1);
          }
          if (colons2.numChildren > 0 && colons2.child(0).children.length > 1) {
            notSupported(colons2.child(0));
          }
          const statements = [evalString(stmt), ...evalChildren(stmts.children)];
          return statements.reduce((acc, current) => acc.endsWith("{") ? `${acc} ${current}` : `${acc}; ${current}`);
        },
        ArrayAssign(ident, _op, e) {
          return `${evalString(ident)} = ${evalString(e)}`;
        },
        Assign(ident, _op, e) {
          const variableName = evalString(ident);
          const resolvedVariableName = semanticsHelper.getVariable(variableName);
          const value = evalString(e);
          return `${resolvedVariableName} = ${value}`;
        },
        LoopBlockContent(separator, stmts) {
          const separatorStr = evalOptionalString(separator.child(0)) || "";
          const lineStr = evalString(stmts);
          return `${separatorStr}${lineStr}`;
        },
        LoopBlockSeparator_colon(colons) {
          if (colons.children.length > 1) {
            notSupported(colons);
          }
          return "";
        },
        LoopBlockSeparator_newline(comment, eol, _label) {
          const commentStr = comment.sourceString ? ` //${comment.sourceString.substring(1)}` : "";
          const eolStr = eol.sourceString + semanticsHelper.getIndentStr();
          return `${commentStr}${eolStr}`;
        },
        Abs(_absLit, _open, e, _close) {
          semanticsHelper.addInstr("abs");
          return `abs(${evalString(e)})`;
        },
        AddressOf(op, ident) {
          return notSupported(op, ident) + "0";
        },
        After(_afterLit, e1, _comma1, e2, _gosubLit, label) {
          semanticsHelper.addInstr("after");
          const timeout = evalString(e1);
          const timer = evalOptionalString(e2.child(0)) || 0;
          const labelString = label.sourceString;
          semanticsHelper.addUsedLabel(labelString, "gosub");
          return `after(${timeout}, ${String(timer)}, _${labelString})`;
        },
        Asc(_ascLit, _open, str, _close) {
          semanticsHelper.addInstr("asc");
          return `asc(${evalString(str)})`;
        },
        Atn(_atnLit, _open, num, _close) {
          semanticsHelper.addInstr("atn");
          if (!semanticsHelper.getDeg()) {
            return `atn(${evalString(num)})`;
          }
          semanticsHelper.addInstr("toDeg");
          return `toDeg(atn(${evalString(num)}))`;
        },
        Auto(lit, label, comma, step) {
          return notSupported(lit, label, comma, step);
        },
        BinS(_binLit, _open, num, _comma, pad, _close) {
          semanticsHelper.addInstr("bin$");
          return `bin$(${evalString(num)}${evalOptionalArg(pad)})`;
        },
        Border(lit, num, comma, num2) {
          return notSupported(lit, num, comma, num2);
        },
        Call_routine(_callLit, name, args) {
          semanticsHelper.reportSyntaxExtension("CALL procedure", _callLit.source.getLineAndColumnMessage());
          const argumentString = evalOptionalString(args.child(0)) || "()";
          return `await sub_${evalString(name).toLowerCase()}${argumentString}`;
        },
        Call_machine(lit, args) {
          const num = Number(evalString(args.asIteration().child(0)));
          let result = "";
          switch (num) {
            case 47878:
            // fall through...
            case 47896:
              result = `while (await inkey$() === "") {}`;
              semanticsHelper.addInstr("inkey$");
              break;
            case 48409:
              result = "frame()";
              semanticsHelper.addInstr("frame");
              break;
          }
          return notSupported(lit, args.asIteration()) + result;
        },
        Cat: notSupported,
        Chain(lit, merge, file, comma, num, comma2, del) {
          return notSupported(lit, merge, file, comma, num, comma2, del);
        },
        ChrS(_chrLit, _open, e, _close) {
          semanticsHelper.addInstr("chr$");
          return `chr$(${evalString(e)})`;
        },
        Cint(_cintLit, _open, e, _close) {
          semanticsHelper.addInstr("cint");
          return `cint(${evalString(e)})`;
        },
        Clear_clear: notSupported,
        Clear_input(_lit, _inputLit) {
          semanticsHelper.addInstr("clearInput");
          return "clearInput()";
        },
        Clg(lit, num) {
          return notSupported(lit, num);
        },
        Closein: notSupported,
        Closeout: notSupported,
        Cls(_clsLit, stream) {
          semanticsHelper.addInstr("cls");
          const streamStr = evalOptionalString(stream.child(0)) || "";
          return `cls(${streamStr})`;
        },
        Comment(_commentLit, remain) {
          return `//${remain.sourceString}`;
        },
        Cont: notSupported,
        CopychrS(lit, open, stream, close) {
          return notSupported(lit, open, stream, close) + '" "';
        },
        Cos: cosSinTan,
        Creal(_lit, _open, num, _close) {
          semanticsHelper.addInstr("creal");
          return `creal(${evalString(num)})`;
        },
        Cursor(lit, num, comma, num2) {
          return notSupported(lit, num, comma, num2);
        },
        Data(_datalit, args) {
          const argList = evalChildren(args.asIteration().children);
          const definedLabels = semanticsHelper.getDefinedLabels();
          if (definedLabels.length) {
            const currentLabel = definedLabels[definedLabels.length - 1];
            if (currentLabel.dataIndex === -1) {
              const dataIndex = semanticsHelper.getDataIndex();
              currentLabel.dataIndex = dataIndex;
            }
          }
          const dataList = semanticsHelper.getDataList();
          dataList.push(argList.join(", "));
          semanticsHelper.addDataIndex(argList.length);
          return "";
        },
        DecS(_decLit, _open, num, _comma, format, _close) {
          semanticsHelper.addInstr("dec$");
          return `dec$(${evalString(num)}, ${evalString(format)})`;
        },
        Def(_defLit, _fnLit, assign) {
          return evalString(assign);
        },
        DefArgs(_open, arrayIdents, _close) {
          const argList = evalChildren(arrayIdents.asIteration().children);
          return `(${argList.join(", ")})`;
        },
        DefAssign(ident, args, _equal, e) {
          semanticsHelper.setDefContextStatus("start");
          const name = evalString(ident);
          semanticsHelper.setDefContextStatus("collect");
          const argStr = evalChildren(args.children).join(", ") || "()";
          semanticsHelper.setDefContextStatus("use");
          const defBody = evalString(e);
          semanticsHelper.setDefContextStatus("");
          const fnIdent = semanticsHelper.getVariable(`fn${name}`);
          return `${fnIdent} = ${argStr} => ${defBody}`;
        },
        FunctionBlock(_functionLit, name, args, _eol, body, _functionEnd, _terminator) {
          const functionName = evalString(name).toLowerCase();
          semanticsHelper.registerRoutineFunction(functionName);
          semanticsHelper.beginRoutine(functionName, "function");
          const argumentString = evalOptionalString(args.child(0)) || "()";
          semanticsHelper.addIndent(2);
          const bodyString = evalString(body);
          semanticsHelper.addIndent(-2);
          const localVariables = semanticsHelper.getRoutineLocalVariables(functionName);
          const localDeclarations = localVariables.map((variableName) => {
            const entry = semanticsHelper.getVariableEntry(variableName);
            return entry?.type === "A" ? `${variableName} = []` : variableName.endsWith("$") ? `${variableName} = ""` : `${variableName} = 0`;
          });
          localDeclarations.push(`${semanticsHelper.getRoutineReturnVariable()} = 0`);
          semanticsHelper.endRoutine();
          semanticsHelper.reportSyntaxExtension("FUNCTION", _functionLit.source.getLineAndColumnMessage());
          return `async function ${functionName}${argumentString} {
  let ${localDeclarations.join(", ")};
${bodyString}
  return ${semanticsHelper.getRoutineReturnVariable()};
}`;
        },
        FunctionBody(lines) {
          return evalChildren(lines.children).join("\n");
        },
        SubBlock(_subLit, name, args, _eol, body, _subEnd, _terminator) {
          const procedureName = `sub_${evalString(name).toLowerCase()}`;
          semanticsHelper.beginRoutine(evalString(name).toLowerCase(), "sub");
          const argumentString = evalOptionalString(args.child(0)) || "()";
          semanticsHelper.addIndent(2);
          const bodyString = evalString(body);
          semanticsHelper.addIndent(-2);
          const localVariables = semanticsHelper.getRoutineLocalVariables(evalString(name).toLowerCase());
          const localDeclarations = localVariables.map((variableName) => {
            const entry = semanticsHelper.getVariableEntry(variableName);
            return entry?.type === "A" ? `${variableName} = []` : variableName.endsWith("$") ? `${variableName} = ""` : `${variableName} = 0`;
          });
          semanticsHelper.endRoutine();
          semanticsHelper.reportSyntaxExtension("SUB", _subLit.source.getLineAndColumnMessage());
          const declarations = localDeclarations.length ? `  let ${localDeclarations.join(", ")};
` : "";
          return `async function ${procedureName}${argumentString} {
${declarations}${bodyString}
}`;
        },
        SubBody(lines) {
          return evalChildren(lines.children).join("\n");
        },
        RoutineParams(_open, params, _close) {
          const argumentNames = params.asIteration().children.map((param) => evalString(param));
          for (const name of argumentNames) {
            semanticsHelper.addRoutineParameter(name);
          }
          return `(${argumentNames.join(", ")})`;
        },
        Shared(_sharedLit, names) {
          semanticsHelper.reportSyntaxExtension("SHARED declaration", _sharedLit.source.getLineAndColumnMessage());
          for (const name of names.asIteration().children) {
            evalString(name);
          }
          return "";
        },
        SharedVariable(name, array) {
          semanticsHelper.addSharedVariable(evalString(name), array.children.length ? "A" : "");
          return "";
        },
        Defint(_lit, letterRange) {
          const lettersAndRanges = evalChildren(letterRange.asIteration().children);
          const letters = expandLetterRanges(lettersAndRanges);
          semanticsHelper.setVarLetterTypes(letters, "I");
          return `/* defint ${lettersAndRanges.join(",")} */`;
        },
        Defreal(lit, letterRange) {
          return notSupported(lit, letterRange.asIteration());
        },
        Defstr(lit, letterRange) {
          return notSupported(lit, letterRange.asIteration());
        },
        Deg(_degLit) {
          semanticsHelper.setDeg(true);
          return `/* deg */`;
        },
        Delete(lit, labelRange) {
          return notSupported(lit, labelRange);
        },
        Derr(lit) {
          return notSupported(lit) + "0";
        },
        Di: notSupported,
        Dim(_dimLit, dimArgs) {
          const argumentList = evalChildren(dimArgs.asIteration().children);
          return argumentList.join("; ");
        },
        Draw: drawMovePlot,
        Drawr: drawMovePlot,
        Edit(lit, label) {
          return notSupported(lit, label);
        },
        Ei: notSupported,
        End(_endLit) {
          semanticsHelper.addInstr("end");
          return `return end()`;
        },
        Ent(lit, nums) {
          return notSupported(lit, nums.asIteration());
        },
        Env(lit, nums) {
          return notSupported(lit, nums.asIteration());
        },
        Eof(lit) {
          return notSupported(lit) + "-1";
        },
        Erase(_eraseLit, arrayIdents) {
          const arrayIdentifiers = evalChildren(arrayIdents.asIteration().children);
          const results = [];
          for (const ident of arrayIdentifiers) {
            const initValStr = ident.endsWith("$") ? '""' : "0";
            results.push(`${ident} = ${initValStr}`);
          }
          return results.join("; ");
        },
        Erl(lit) {
          return notSupported(lit) + "0";
        },
        Err(lit) {
          return notSupported(lit) + "0";
        },
        Error(_errorLit, e) {
          return `throw new Error(${evalString(e)})`;
        },
        Every(_everyLit, e1, _comma1, e2, _gosubLit, label) {
          semanticsHelper.addInstr("every");
          const timeout = evalString(e1);
          const timer = evalOptionalString(e2.child(0)) || 0;
          const labelString = label.sourceString;
          semanticsHelper.addUsedLabel(labelString, "gosub");
          return `every(${timeout}, ${String(timer)}, _${labelString})`;
        },
        Exp(_expLit, _open, num, _close) {
          semanticsHelper.addInstr("exp");
          return `exp(${evalString(num)})`;
        },
        Fill(lit, num) {
          return notSupported(lit, num);
        },
        Fix(_fixLit, _open, num, _close) {
          semanticsHelper.addInstr("fix");
          return `fix(${evalString(num)})`;
        },
        Fre(lit, open, e, close) {
          return notSupported(lit, open, e, close) + "0";
        },
        AnyFnArgs(_open, args, _close) {
          const argumentList = evalChildren(args.asIteration().children);
          return `(${argumentList.join(", ")})`;
        },
        FnIdent(fnIdent, args) {
          const argumentString = evalOptionalString(args.child(0)) || "()";
          return `${evalString(fnIdent)}${argumentString}`;
        },
        StrFnIdent(fnIdent, args) {
          const argStr = evalOptionalString(args.child(0)) || "()";
          return `${evalString(fnIdent)}${argStr}`;
        },
        For(_forLit, variable, _eqSign, start, _dirLit, end, _stepLit, step) {
          const variableExpression = evalString(variable);
          const startExpression = evalString(start);
          const endExpression = evalString(end);
          const stepExpression = evalOptionalString(step.child(0)) || "1";
          const stepAsNumber = Number(stepExpression);
          let comparisonStatement;
          if (isNaN(stepAsNumber)) {
            comparisonStatement = `${stepExpression} >= 0 ? ${variableExpression} <= ${endExpression} : ${variableExpression} >= ${endExpression}`;
          } else if (stepAsNumber >= 0) {
            comparisonStatement = `${variableExpression} <= ${endExpression}`;
          } else {
            comparisonStatement = `${variableExpression} >= ${endExpression}`;
          }
          semanticsHelper.addIndent(2);
          const result = `for (${variableExpression} = ${startExpression}; ${comparisonStatement}; ${variableExpression} += ${stepExpression}) {`;
          return result;
        },
        ForNextBlock: loopBlock,
        Frame(_frameLit) {
          semanticsHelper.addInstr("frame");
          return `await frame()`;
        },
        Gosub(_gosubLit, label) {
          const labelString = label.sourceString;
          semanticsHelper.addUsedLabel(labelString, "gosub");
          return `_${labelString}()`;
        },
        Goto(lit, label) {
          const labelString = label.sourceString;
          semanticsHelper.addUsedLabel(labelString, "goto");
          return notSupported(lit, label);
        },
        GraphicsPaper(lit, paperLit, num) {
          return notSupported(lit, paperLit, num);
        },
        GraphicsPen(_graphicsLit, _penLit, num, _comma, mode) {
          semanticsHelper.addInstr("graphicsPen");
          const modeStr = mode.numChildren > 0 ? notSupported(mode.child(0)) : "";
          return `graphicsPen(${evalString(num)}${modeStr})`;
        },
        HexS(_hexLit, _open, num, _comma, pad, _close) {
          semanticsHelper.addInstr("hex$");
          return `hex$(${evalString(num)}${evalOptionalArg(pad)})`;
        },
        Himem(lit) {
          return notSupported(lit) + "0";
        },
        IfExp_label(label) {
          const labelString = label.sourceString;
          semanticsHelper.addUsedLabel(labelString, "goto");
          return notSupported(label);
        },
        IfThen_then(_thenLit, thenStat) {
          const thenStatement = evalString(thenStat);
          return thenStatement;
        },
        IfBlockContent(separator, statements) {
          return `${evalOptionalString(separator.child(0)) || ""}${evalString(statements)}`;
        },
        IfElseBlock(_separator, _elseLit, elseContent) {
          return evalChildren(elseContent.children).join("");
        },
        IfBlock(block) {
          return evalString(block);
        },
        IfBlock_noElse(_ifLit, condExp, _thenLit, thenContent, _ifEnd) {
          return formatIfBlock(_ifLit, condExp, thenContent);
        },
        IfBlock_else(_ifLit, condExp, _thenLit, thenContent, elseBlock, _ifEnd) {
          return formatIfBlock(_ifLit, condExp, thenContent, evalString(elseBlock));
        },
        If_singleLine(_iflit, condExp, thenStat, colons, elseLit, elseStat) {
          const initialIndent = semanticsHelper.getIndentStr();
          semanticsHelper.addIndent(2);
          const increasedIndent = semanticsHelper.getIndentStr();
          const condition = evalString(condExp);
          const thenStatement = addSemicolon(evalString(thenStat));
          if (colons.numChildren > 0 && colons.child(0).children.length > 0) {
            notSupported(colons.child(0));
          }
          let result = `if (${condition}) {
${increasedIndent}${thenStatement}
${initialIndent}}`;
          if (elseLit.sourceString) {
            const elseStatement = addSemicolon(evalChildren(elseStat.children).join("; "));
            result += ` else {
${increasedIndent}${elseStatement}
${initialIndent}}`;
          }
          semanticsHelper.addIndent(-2);
          return result;
        },
        If_multiLine(block) {
          return evalString(block);
        },
        Ink(_inkLit, num, _comma, col, _comma2, col2) {
          semanticsHelper.addInstr("ink");
          const col2Str = col2.numChildren > 0 ? notSupported(col2.child(0)) : "";
          return `ink(${evalString(num)}, ${evalString(col)}${col2Str})`;
        },
        Inkey(lit, open, num, close) {
          return notSupported(lit, open, num, close) + "0";
        },
        InkeyS(_inkeySLit) {
          semanticsHelper.addInstr("inkey$");
          return `await inkey$()`;
        },
        Inp(lit, open, num, close) {
          return notSupported(lit, open, num, close) + "0";
        },
        Input(_inputLit, stream, _comma, _semi, message, _commaSemi, ids) {
          semanticsHelper.addInstr("input");
          const streamStr = evalOptionalString(stream.child(0)) || "";
          const messageString = message.sourceString.replace(/\s*[;,]$/, "") || '""';
          const identifiers = evalChildren(ids.asIteration().children);
          const identifierStr = `[${identifiers.join(", ")}]`;
          const typesStr = identifiers.map((id) => id.includes("$") ? "s" : "n").join("");
          return `${identifierStr} = (await input(${streamStr}${messageString}, "${typesStr}"))`;
        },
        Instr_noLen(_instrLit, _open, e1, _comma, e2, _close) {
          semanticsHelper.addInstr("instr");
          return `instr(${evalString(e1)}, ${evalString(e2)})`;
        },
        Instr_len(_instrLit, _open, len, _comma1, e1, _comma2, e2, _close) {
          semanticsHelper.addInstr("instr");
          return `instr(${evalString(e1)}, ${evalString(e2)}, ${evalString(len)})`;
        },
        Int(_intLit, _open, num, _close) {
          semanticsHelper.addInstr("int");
          return `int(${evalString(num)})`;
        },
        Joy(lit, open, num, close) {
          return notSupported(lit, open, num, close) + "0";
        },
        Key_key(lit, num, comma, str) {
          return notSupported(lit, num, comma, str);
        },
        Key_def(lit, defLit, num, comma, repeat, comma2, codes) {
          return notSupported(lit, defLit, num, comma, repeat, comma2, codes.numChildren > 0 ? codes.child(0).asIteration() : codes);
        },
        LeftS(_leftLit, _open, pos, _comma, len, _close) {
          semanticsHelper.addInstr("left$");
          return `left$(${evalString(pos)}, ${evalString(len)})`;
        },
        Len(_lenLit, _open, str, _close) {
          semanticsHelper.addInstr("len");
          return `len(${evalString(str)})`;
        },
        Let(_letLit, assign) {
          return evalString(assign);
        },
        LineInput(_lit, _inputLit, stream, _comma, message, _semi, id) {
          semanticsHelper.addInstr("lineInput");
          const streamStr = evalOptionalString(stream.child(0)) || "";
          const messageString = message.sourceString.replace(/\s*[;,]$/, "") || '""';
          const identifier = evalString(id);
          return `${identifier} = await lineInput(${streamStr}${messageString})`;
        },
        List(lit, labelRange, comma, stream) {
          return notSupported(lit, labelRange, comma, stream);
        },
        Load(lit, file, comma, address) {
          return notSupported(lit, file, comma, address);
        },
        Locate(lit, stream, comma, x, comma2, y) {
          return notSupported(lit, stream, comma, x, comma2, y);
        },
        Log(_logLit, _open, num, _close) {
          semanticsHelper.addInstr("log");
          return `log(${evalString(num)})`;
        },
        Log10(_log10Lit, _open, num, _close) {
          semanticsHelper.addInstr("log10");
          return `log10(${evalString(num)})`;
        },
        LowerS(_lowerLit, _open, str, _close) {
          semanticsHelper.addInstr("lower$");
          return `lower$(${evalString(str)})`;
        },
        Mask(lit, num, comma, num2, comma2, num3) {
          return notSupported(lit, num, comma, num2, comma2, num3);
        },
        Max(_maxLit, _open, args, _close) {
          semanticsHelper.addInstr("max");
          return `max(${evalChildren(args.asIteration().children).join(",")})`;
        },
        Memory(lit, num) {
          return notSupported(lit, num);
        },
        Merge(lit, file) {
          return notSupported(lit, file);
        },
        MidS(_midLit, _open, str, _comma1, start, _comma2, len, _close) {
          semanticsHelper.addInstr("mid$");
          return `mid$(${evalString(str)}, ${evalString(start)}${evalOptionalArg(len)})`;
        },
        MidSAssign(_midLit, _open, ident, _comma1, start, _comma2, len, _close, _op, newStr) {
          semanticsHelper.addInstr("mid$Assign");
          const variableName = evalString(ident);
          return `${variableName} = mid$Assign(${variableName}, ${evalString(start)}, ${evalString(newStr)}${evalOptionalArg(len)})`;
        },
        Min(_minLit, _open, args, _close) {
          semanticsHelper.addInstr("min");
          return `min(${evalChildren(args.asIteration().children).join(",")})`;
        },
        Mode(_modeLit, num) {
          semanticsHelper.addInstr("mode");
          return `mode(${evalString(num)})`;
        },
        Move: drawMovePlot,
        Mover: drawMovePlot,
        New: notSupported,
        Next(_nextLit, _variable) {
          semanticsHelper.addIndent(-2);
          return `}`;
        },
        On_numGosub(_onLit, e1, _gosubLit, args) {
          const index = evalString(e1);
          const argumentList = args.asIteration().children.map((child) => child.sourceString);
          for (let i = 0; i < argumentList.length; i += 1) {
            const labelString = argumentList[i];
            semanticsHelper.addUsedLabel(labelString, "gosub");
          }
          return `([${argumentList.map((label) => `_${label}`).join(",")}]?.[${index} - 1] || (() => undefined))()`;
        },
        On_numGoto(_lit, _num, gotoLit, labels) {
          const argumentList = labels.asIteration().children.map((child) => child.sourceString);
          for (let i = 0; i < argumentList.length; i += 1) {
            const labelString = argumentList[i];
            semanticsHelper.addUsedLabel(labelString, "goto");
          }
          return notSupported(gotoLit, labels.asIteration());
        },
        On_breakCont(lit, breakLit, contLit) {
          return notSupported(lit, breakLit, contLit);
        },
        On_breakGosub(lit, breakLit, gosubLit, label) {
          const labelString = label.sourceString;
          semanticsHelper.addUsedLabel(labelString, "gosub");
          return notSupported(lit, breakLit, gosubLit, label);
        },
        On_breakStop(lit, breakLit, stopLit) {
          return notSupported(lit, breakLit, stopLit);
        },
        On_errorGoto(lit, errorLit, gotoLit, label) {
          const labelString = label.sourceString;
          semanticsHelper.addUsedLabel(labelString, "goto");
          return notSupported(lit, errorLit, gotoLit, label);
        },
        Openin(lit, file) {
          return notSupported(lit, file);
        },
        Openout(lit, file) {
          return notSupported(lit, file);
        },
        Origin(_originLit, x, _comma, y, _comma2, win) {
          semanticsHelper.addInstr("origin");
          const winStr = win.numChildren > 0 ? notSupported(win.child(0)) : "";
          return `origin(${evalString(x)}, ${evalString(y)}${winStr})`;
        },
        Out(lit, num, comma, num2) {
          return notSupported(lit, num, comma, num2);
        },
        Paper(_paperLit, stream, _comma, e) {
          semanticsHelper.addInstr("paper");
          const streamStr = evalOptionalString(stream.child(0)) || "";
          return `paper(${streamStr}${evalString(e)})`;
        },
        Peek(lit, open, num, close) {
          return notSupported(lit, open, num, close) + "0";
        },
        Pen(_penLit, stream, _comma, e, _comma2, e2) {
          semanticsHelper.addInstr("pen");
          const streamStr = evalOptionalString(stream.child(0)) || "";
          const modeStr = e2.numChildren > 0 ? notSupported(e2.child(0)) : "";
          return `pen(${streamStr}${evalString(e)}${modeStr})`;
        },
        Pi(_piLit) {
          semanticsHelper.addInstr("pi");
          return `pi`;
        },
        Plot: drawMovePlot,
        Plotr: drawMovePlot,
        Poke(lit, num, comma, num2) {
          return notSupported(lit, num, comma, num2);
        },
        Pos(lit, open, streamLit, num, close) {
          if (evalString(num) !== "0") {
            return notSupported(lit, open, streamLit, num, close) + "0";
          }
          semanticsHelper.addInstr("pos");
          return "pos()";
        },
        PrintArg_strCmp(_cmp, args) {
          const parameterString = evalString(args.children[0]);
          return parameterString;
        },
        PrintArg_using(_printLit, format, _semi, anyArgs) {
          semanticsHelper.addInstr("using");
          const formatString = evalString(format);
          const argumentList = evalChildren(anyArgs.asIteration().children);
          const parameterString = argumentList.join(", ");
          return `using(${formatString}, ${parameterString})`;
        },
        PrintArg_commaOp(_comma) {
          return `"${CommaOpChar}"`;
        },
        StreamArg(streamLit, stream) {
          return notSupported(streamLit, stream);
        },
        Print(_printLit, stream, _comma, args, semi) {
          const streamStr = evalOptionalString(stream.child(0)) || "";
          const argumentList = evalChildren(args.asIteration().children);
          const parameterString = argumentList.join(", ") || "";
          const tag = semanticsHelper.getTag();
          const hasCommaOrTab = parameterString.includes(`"${CommaOpChar}`) || parameterString.includes(`"${TabOpChar}`);
          const printInstr = (hasCommaOrTab ? "printTab" : "print") + (tag ? "Tag" : "");
          semanticsHelper.addInstr(printInstr);
          let newlineString = "";
          if (!semi.sourceString) {
            newlineString = parameterString ? `, "\\n"` : `"\\n"`;
          }
          return `${printInstr}(${streamStr}${parameterString}${newlineString})`;
        },
        Rad(_radLit) {
          semanticsHelper.setDeg(false);
          return `/* rad */`;
        },
        Randomize(lit, num) {
          return notSupported(lit, num);
        },
        Read(_readlit, args) {
          semanticsHelper.addInstr("read");
          const argumentList = evalChildren(args.asIteration().children);
          const results = argumentList.map((identifier) => `${identifier} = read()`);
          return results.join("; ");
        },
        Release(lit, num) {
          return notSupported(lit, num);
        },
        Rem(_remLit, remain) {
          return `// ${remain.sourceString}`;
        },
        Remain(_remainLit, _open, e, _close) {
          semanticsHelper.addInstr("remain");
          return `remain(${evalString(e)})`;
        },
        Renum(lit, num, comma, num2, comma2, num3) {
          return notSupported(lit, num, comma, num2, comma2, num3);
        },
        Restore(_restoreLit, e) {
          const labelString = e.sourceString || "0";
          semanticsHelper.addRestoreLabel(labelString);
          semanticsHelper.addUsedLabel(labelString, "restore");
          semanticsHelper.addInstr("restore");
          return `restore(${labelString})`;
        },
        Resume(lit, labelOrNext) {
          const labelString = labelOrNext.sourceString;
          if (labelString.toLowerCase() !== "next") {
            semanticsHelper.addUsedLabel(labelString, "goto");
          }
          return notSupported(lit, labelOrNext);
        },
        Return(_returnLit) {
          return "return";
        },
        RightS(_rightLit, _open, str, _comma, len, _close) {
          semanticsHelper.addInstr("right$");
          return `right$(${evalString(str)}, ${evalString(len)})`;
        },
        Rnd(_rndLit, _open, e, _close) {
          semanticsHelper.addInstr("rnd");
          const arg = evalOptionalString(e.child(0)) ?? "";
          return `rnd(${arg})`;
        },
        Round(_roundLit, _open, num, _comma, decimals, _close) {
          const decimalPlaces = evalOptionalArg(decimals);
          if (decimalPlaces) {
            semanticsHelper.addInstr("round");
            return `round(${evalString(num)}${decimalPlaces})`;
          }
          semanticsHelper.addInstr("round1");
          return `round1(${evalString(num)})`;
        },
        Rsx(_rsxLit, cmd, e) {
          const cmdString = adaptIdentName(cmd.sourceString).toLowerCase();
          const rsxArgs = evalOptionalString(e.child(0)) || "";
          if (!knownRsx.includes(cmdString)) {
            return notSupported(_rsxLit, cmd, e);
          }
          const rsxCall = "rsx" + stringCapitalize(cmdString);
          semanticsHelper.addInstr(rsxCall);
          const asyncStr = ["geolocation", "say"].includes(cmdString) ? "await " : "";
          if (rsxArgs === "") {
            return `${asyncStr}${rsxCall}(${rsxArgs})`;
          }
          return rsxArgs.replace("<RSXFUNCTION>", `${asyncStr}${rsxCall}(`) + ")";
        },
        RsxAddressOf(_adressOfLit, ident) {
          const identString = evalString(ident).toLowerCase();
          return `@${identString}`;
        },
        RsxArgs(_comma, args) {
          const argumentList = evalChildren(args.asIteration().children);
          const argumentListNoAddr = argumentList.map(
            (arg) => arg.startsWith("@") ? arg.substring(1) : arg
          );
          const assignList = argumentList.map((arg) => arg.startsWith("@") ? arg.substring(1) : void 0);
          while (assignList.length && assignList[assignList.length - 1] === void 0) {
            assignList.pop();
          }
          const assignments = assignList.length ? `[${assignList.join(", ")}] = ` : "";
          const result = `${assignments}<RSXFUNCTION>${argumentListNoAddr.join(", ")}`;
          return result;
        },
        Run(lit, labelOrFileOrNoting) {
          const labelString = labelOrFileOrNoting.sourceString;
          if (labelString !== "" && !labelString.startsWith('"')) {
            semanticsHelper.addUsedLabel(labelString, "goto");
          }
          return notSupported(lit, labelOrFileOrNoting);
        },
        Save(lit, file, comma, type, comma2, num, comma3, num2, comma4, num3) {
          return notSupported(lit, file, comma, type, comma2, num, comma3, num2, comma4, num3);
        },
        Sgn(_sgnLit, _open, num, _close) {
          semanticsHelper.addInstr("sgn");
          return `sgn(${evalString(num)})`;
        },
        Sin: cosSinTan,
        Sound(lit, state, comma, period, comma2, args) {
          return notSupported(lit, state, comma, period, comma2, args);
        },
        SpaceS(_stringLit, _open, num, _close) {
          semanticsHelper.addInstr("space$");
          return `space$(${evalString(num)})`;
        },
        Spc(_lit, _open, num, _close) {
          semanticsHelper.addInstr("spc");
          return `spc(${evalString(num)})`;
        },
        Speed_ink(lit, inkLit, num, comma, num2) {
          return notSupported(lit, inkLit, num, comma, num2);
        },
        Speed_key(lit, keyLit, num, comma, num2) {
          return notSupported(lit, keyLit, num, comma, num2);
        },
        Speed_write(lit, writeLit, num) {
          return notSupported(lit, writeLit, num);
        },
        Sq(lit, open, num, close) {
          return notSupported(lit, open, num, close) + "0";
        },
        Sqr(_sqrLit, _open, num, _close) {
          semanticsHelper.addInstr("sqr");
          return `sqr(${evalString(num)})`;
        },
        Stop(_stopLit) {
          semanticsHelper.addInstr("stop");
          return `return stop()`;
        },
        StrS(_strLit, _open, num, _close) {
          semanticsHelper.addInstr("str$");
          return `str$(${evalString(num)})`;
        },
        StringS_str(_stringLit, _open, len, _commaLit, chr, _close) {
          semanticsHelper.addInstr("string$Str");
          return `string$Str(${evalString(len)}, ${evalString(chr)})`;
        },
        StringS_num(_stringLit, _open, len, _commaLit, num, _close) {
          semanticsHelper.addInstr("string$Num");
          return `string$Num(${evalString(len)}, ${evalString(num)})`;
        },
        Symbol_def(lit, args) {
          return notSupported(lit, args.asIteration());
        },
        Symbol_after(lit, afterLit, num) {
          return notSupported(lit, afterLit, num);
        },
        Tab(_lit, _open, num, _close) {
          return `"${TabOpChar}" + String(${evalString(num)})`;
        },
        Tag(lit, stream) {
          semanticsHelper.setTag(true);
          const streamStr = evalOptionalString(stream.child(0)) || "";
          if (streamStr) {
            return notSupported(lit, stream);
          }
          return `/* tag */`;
        },
        Tagoff(lit, stream) {
          semanticsHelper.setTag(false);
          const streamStr = evalOptionalString(stream.child(0)) || "";
          if (streamStr) {
            return notSupported(lit, stream);
          }
          return `/* tagoff */`;
        },
        Tan: cosSinTan,
        Test(lit, open, num, comma, num2, close) {
          return notSupported(lit, open, num, comma, num2, close) + "0";
        },
        Testr(lit, open, num, comma, num2, close) {
          return notSupported(lit, open, num, comma, num2, close) + "0";
        },
        Time(_timeLit) {
          semanticsHelper.addInstr("time");
          return `time()`;
        },
        Troff: notSupported,
        Tron: notSupported,
        Unt(_lit, _open, num, _close) {
          semanticsHelper.addInstr("unt");
          return `unt(${evalString(num)})`;
        },
        UpperS(_upperLit, _open, str, _close) {
          semanticsHelper.addInstr("upper$");
          return `upper$(${evalString(str)})`;
        },
        Val(_upperLit, _open, e, _close) {
          const numPattern = /^"[\\+\\-]?\d*\.?\d+(?:[Ee][\\+\\-]?\d+)?"$/;
          const numStr = evalString(e);
          if (numPattern.test(numStr)) {
            semanticsHelper.addInstr("val1");
            return `val1(${numStr})`;
          }
          semanticsHelper.addInstr("val");
          return `val(${numStr})`;
        },
        Vpos(lit, open, streamLit, num, close) {
          if (evalString(num) !== "0") {
            return notSupported(lit, open, streamLit, num, close) + "0";
          }
          semanticsHelper.addInstr("vpos");
          return "vpos()";
        },
        Wait(lit, num, comma, num2, comma2, num3) {
          return notSupported(lit, num, comma, num2, comma2, num3);
        },
        Wend(_wendLit) {
          semanticsHelper.addIndent(-2);
          return "}";
        },
        While(_whileLit, e) {
          const cond = evalString(e);
          semanticsHelper.addIndent(2);
          return `while (${cond}) {`;
        },
        WhileWendBlock: loopBlock,
        Width(lit, num) {
          return notSupported(lit, num);
        },
        Window_def(lit, stream, comma0, num, comma, num2, comma2, num3, comma3, num4) {
          return notSupported(lit, stream, comma0, num, comma, num2, comma2, num3, comma3, num4);
        },
        Window_swap(lit, swapLit, num, comma, num2) {
          return notSupported(lit, swapLit, num, comma, num2);
        },
        Write(_printLit, stream, _comma, args) {
          const writeInst = semanticsHelper.getTag() ? "writeTag" : "write";
          semanticsHelper.addInstr(writeInst);
          const streamStr = evalOptionalString(stream.child(0)) || "";
          const parameterString = evalChildren(args.asIteration().children).join(", ");
          return `${writeInst}(${streamStr}${parameterString})`;
        },
        Xpos(_xposLit) {
          semanticsHelper.addInstr("xpos");
          return `xpos()`;
        },
        Ypos(_xposLit) {
          semanticsHelper.addInstr("ypos");
          return `ypos()`;
        },
        Zone(_lit, num) {
          semanticsHelper.addInstr("zone");
          return `zone(${evalString(num)})`;
        },
        AndExp_and(a, _op, b) {
          return `${evalString(a)} & ${evalString(b)}`;
        },
        NotExp_not(_op, e) {
          return `~(${evalString(e)})`;
        },
        OrExp_or(a, _op, b) {
          return `${evalString(a)} | ${evalString(b)}`;
        },
        XorExp_xor(a, _op, b) {
          return `${evalString(a)} ^ ${evalString(b)}`;
        },
        AddExp_minus(a, _op, b) {
          return `${evalString(a)} - ${evalString(b)}`;
        },
        AddExp_plus(a, _op, b) {
          return `${evalString(a)} + ${evalString(b)}`;
        },
        CmpExp_eq(a, _op, b) {
          return createComparisonExpression(a, "===", b);
        },
        CmpExp_ge(a, _op, b) {
          return createComparisonExpression(a, ">=", b);
        },
        CmpExp_gt(a, _op, b) {
          return createComparisonExpression(a, ">", b);
        },
        CmpExp_le(a, _op, b) {
          return createComparisonExpression(a, "<=", b);
        },
        CmpExp_lt(a, _op, b) {
          return createComparisonExpression(a, "<", b);
        },
        CmpExp_ne(a, _op, b) {
          return createComparisonExpression(a, "!==", b);
        },
        DivExp_div(a, _op, b) {
          return `((${evalString(a)} / ${evalString(b)}) | 0)`;
        },
        ExpExp_power(a, _, b) {
          return `Math.pow(${evalString(a)}, ${evalString(b)})`;
        },
        ModExp_mod(a, _op, b) {
          return `${evalString(a)} % ${evalString(b)}`;
        },
        MulExp_divide(a, _op, b) {
          return `${evalString(a)} / ${evalString(b)}`;
        },
        MulExp_times(a, _op, b) {
          return `${evalString(a)} * ${evalString(b)}`;
        },
        PriExp_neg(_op, e) {
          return `-${evalString(e)}`;
        },
        PriExp_paren(_open, e, _close) {
          return `(${evalString(e)})`;
        },
        PriExp_pos(_op, e) {
          return `+${evalString(e)}`;
        },
        StrAddExp_plus(a, _op, b) {
          return `${evalString(a)} + ${evalString(b)}`;
        },
        StrCmpExp_eq(a, _op, b) {
          return `-(${evalString(a)} === ${evalString(b)})`;
        },
        StrCmpExp_ge(a, _op, b) {
          return `-(${evalString(a)} >= ${evalString(b)})`;
        },
        StrCmpExp_gt(a, _op, b) {
          return `-(${evalString(a)} > ${evalString(b)})`;
        },
        StrCmpExp_le(a, _op, b) {
          return `-(${evalString(a)} <= ${evalString(b)})`;
        },
        StrCmpExp_lt(a, _op, b) {
          return `-(${evalString(a)} < ${evalString(b)})`;
        },
        StrCmpExp_ne(a, _op, b) {
          return `-(${evalString(a)} !== ${evalString(b)})`;
        },
        StrPriExp_paren(_open, e, _close) {
          return `(${evalString(e)})`;
        },
        ArrayArgs(args) {
          return evalChildren(args.asIteration().children).join("][");
        },
        ArrayIdent(ident, _open, e, _close) {
          const identName = evalString(ident).toLowerCase();
          if (semanticsHelper.isRoutineFunction(identName)) {
            const argumentsList = e.asIteration().children.map((argument) => evalString(argument)).join(", ");
            return `await ${identName}(${argumentsList})`;
          }
          const name = semanticsHelper.getVariable(identName, "A");
          return `${name}[${evalString(e)}]`;
        },
        DimArrayArgs(args) {
          return evalChildren(args.asIteration().children).join(", ");
        },
        DimArrayIdent(ident, _open, indices, _close) {
          const identStr = semanticsHelper.getVariable(evalString(ident), "A");
          const indicesStr = evalString(indices);
          const isMultiDimensional = indicesStr.includes(",");
          const isStringIdent = identStr.endsWith("$");
          const valueStr = isStringIdent ? ', ""' : "";
          const indicesStr2 = isMultiDimensional ? `[${indicesStr}]` : indicesStr;
          const instr = isMultiDimensional ? "dim" : !isStringIdent && semanticsHelper.getVarLetterType(identStr) === "I" ? "dim1i16" : "dim1";
          semanticsHelper.addInstr(instr);
          return `${identStr} = ${instr}(${indicesStr2}${valueStr})`;
        },
        StrArrayIdent(ident, _open, e, _close) {
          const name = semanticsHelper.getVariable(evalString(ident), "A");
          return `${name}[${evalString(e)}]`;
        },
        EraseIdent(ident) {
          const name = semanticsHelper.getVariable(evalString(ident), "A");
          return name;
        },
        CondExp(e) {
          return evalString(e).replace(/^-?(\(.*\))$/, "$1");
        },
        dataUnquoted(data) {
          const str = data.sourceString;
          if (!isNaN(Number(str))) {
            return str;
          }
          return notSupported(data) + `"${str}"`;
        },
        decimalValue(value) {
          const valueStr = value.sourceString.replace(/^(-?)(0+)(\d)/, "$1$3");
          if (valueStr !== value.sourceString) {
            notSupported(value);
          }
          return valueStr;
        },
        hexValue(_prefix, value) {
          return `0x${value.sourceString}`;
        },
        binaryValue(_prefix, value) {
          return `0b${value.sourceString}`;
        },
        string(_quote1, e, quote2) {
          const str = e.sourceString.replace(/\\/g, "\\\\");
          const varStr = quote2.sourceString !== '"' ? notSupported(quote2).replace("\n", "eol") : "";
          return `"${str}"${varStr}`;
        },
        PlainIdent(ident) {
          const name = evalString(ident);
          return semanticsHelper.getVariable(name);
        },
        StrPlainIdent(ident) {
          const name = evalString(ident);
          return semanticsHelper.getVariable(name);
        },
        ident(ident, suffix) {
          const name = adaptIdentName(ident.sourceString);
          const suffixStr = suffix.numChildren > 0 ? suffix.child(0).sourceString : void 0;
          if (suffixStr !== void 0) {
            return name + notSupported(suffix);
          }
          return name;
        },
        fnIdent(fn, _space, ident, suffix) {
          const name = fn.sourceString + adaptIdentName(ident.sourceString);
          const suffixStr = suffix.numChildren > 0 ? suffix.child(0).sourceString : void 0;
          if (suffixStr !== void 0) {
            return semanticsHelper.getVariable(name) + notSupported(suffix);
          }
          return semanticsHelper.getVariable(name);
        },
        strIdent(ident, typeSuffix) {
          const name = adaptIdentName(ident.sourceString) + typeSuffix.sourceString;
          return name;
        },
        strFnIdent(fn, _space, ident, typeSuffix) {
          const name = fn.sourceString + adaptIdentName(ident.sourceString) + typeSuffix.sourceString;
          return semanticsHelper.getVariable(name);
        }
      };
      return semantics;
    }
    class Semantics {
      constructor() {
        this.helper = new SemanticsHelper();
      }
      resetParser() {
        this.helper.resetParser();
      }
      getUsedLabels() {
        return this.helper.getUsedLabels();
      }
      getSemanticsActions() {
        return getSemanticsActions(this.helper);
      }
      getSemanticsActionDict() {
        return this.getSemanticsActions();
      }
      getHelper() {
        return this.helper;
      }
    }

    class ScriptCreator {
      constructor(debug) {
        this.debug = debug;
      }
      // Build dependency map by analyzing vm properties
      analyzeDependencies(vmObj, regexPrefix) {
        const depMap = {};
        for (const key in vmObj) {
          const deps = [];
          const value = vmObj[key];
          const valueStr = String(value);
          const regex = new RegExp(`${regexPrefix}([\\w$]+)`, "g");
          let match;
          while ((match = regex.exec(valueStr)) !== null) {
            const refProp = match[1];
            if (!deps.includes(refProp)) {
              if (key === "cls" && refProp.startsWith("_")) {
                continue;
              }
              deps.push(refProp);
            }
          }
          depMap[key] = deps;
        }
        return depMap;
      }
      // Calculate transitive closure of dependencies
      getTransitiveDeps(usedFunctions, depMap) {
        const result = new Set(usedFunctions);
        let changed = true;
        while (changed) {
          changed = false;
          for (const fn of Array.from(result)) {
            const deps = depMap[fn] || [];
            for (const dep of deps) {
              if (!result.has(dep)) {
                result.add(dep);
                changed = true;
              }
            }
          }
        }
        return result;
      }
      // Filter vm object based on used functions
      filterVM(vmObj, usedFunctions, regexPrefix) {
        const depMap = this.analyzeDependencies(vmObj, regexPrefix);
        if (this.debug) {
          const allKeys = Object.keys(vmObj);
          for (const fn of usedFunctions) {
            if (!allKeys.includes(fn)) {
              console.warn(
                `Warning: Function '${fn}' does not exist in vm object`
              );
            }
          }
        }
        const includeKeys = this.getTransitiveDeps(usedFunctions, depMap);
        const referencedPrivateProps = /* @__PURE__ */ new Set();
        for (const key of Array.from(includeKeys)) {
          const deps = depMap[key] || [];
          for (const dep of deps) {
            if (dep.startsWith("_")) {
              referencedPrivateProps.add(dep);
            }
          }
        }
        includeKeys.forEach((key) => {
          if (key.startsWith("_") && !referencedPrivateProps.has(key)) {
            includeKeys.delete(key);
          }
        });
        const filtered = {};
        for (const key in vmObj) {
          if (includeKeys.has(key)) {
            filtered[key] = vmObj[key];
          }
        }
        if (this.debug >= 2) {
          console.log(`Filtered VM object, included keys: [${Array.from(includeKeys).join(", ")}]`);
        }
        return filtered;
      }
      createParentPort(isTerminal) {
        const parentPort = {
          // Dummy message handler
          onMessageHandler: (data) => {
            console.log("onMessageHandler called with:", data);
          },
          // This method will be stringified into the standalone script
          on: isTerminal ? function(_event, messageHandler) {
            this.onMessageHandler = messageHandler;
            this.onMessageHandler({
              type: "config",
              isTerminal: true
            });
          } : function(_event, messageHandler) {
            this.onMessageHandler = messageHandler;
            this.onMessageHandler({
              type: "config",
              isTerminal: false
            });
          },
          // This method will be stringified into the standalone script
          postMessage(data) {
            switch (data.type) {
              case "flush":
                if (data.needCls) {
                  console.clear();
                }
                console.log(data.message);
                break;
              case "geolocation":
                this.onMessageHandler({
                  type: "continue",
                  result: ""
                });
                break;
              case "input":
                console.log(data.prompt);
                this.onMessageHandler({
                  type: "input",
                  input: ""
                });
                break;
              case "inputKeys":
                break;
              case "result":
                break;
              case "speak":
                this.onMessageHandler({
                  type: "continue",
                  result: ""
                });
                break;
              default:
                console.error("postMessageHandler: Unknown message type:", data);
                break;
            }
          }
        };
        return parentPort;
      }
      // Generate source code for filtered vm object
      generateSource(vmObj) {
        const indent = " ".repeat(8);
        let output = "";
        const keys = Object.keys(vmObj);
        for (const [index, key] of keys.entries()) {
          const value = vmObj[key];
          const comma = index === keys.length - 1 ? "" : ",";
          const valueStr = typeof value === "function" ? String(value) : JSON.stringify(value);
          output += `${indent}${key}: ${valueStr}${comma}
`;
        }
        return output;
      }
      compiledCodeInFrame(compiledScript, workerFnString, isTerminal) {
        const parentPort = this.createParentPort(isTerminal);
        const parentFns = [];
        const ensureNamedObjectMethod = (methodName, fnStr) => {
          if (fnStr.startsWith("function")) {
            return `${methodName}${fnStr.substring("function".length)}`;
          }
          return fnStr;
        };
        parentFns.push(ensureNamedObjectMethod("on", String(parentPort.on)));
        parentFns.push(ensureNamedObjectMethod("postMessage", String(parentPort.postMessage)));
        const parentPortStr = parentFns.map((fnStr) => fnStr.replace(/\n\s{12}/g, "\n")).join(",\n    ");
        const inFrame = `(async (_o) => {
    ${compiledScript}
})(
    ((parentPort) => {
        const vm = {
${workerFnString}
        };
        parentPort.on('message', (data) => vm.onMessageHandler(data));
        globalThis.LocoBasicVm = vm;
        return vm;
    })({
    ${parentPortStr}
    })
).then((result) => {
    globalThis.LocoBasicVm.flush();
});`;
        return inFrame;
      }
      createStandaloneScript(workerFn, compiledScript, usedInstr, regexPrefix = "vm\\.", isTerminal = true) {
        const mockParent = {
          on: () => void 0,
          postMessage: () => void 0
        };
        const vmObj = workerFn.workerFn(mockParent);
        const filteredVM = this.filterVM(vmObj, [...usedInstr, "flush", "onMessageHandler"], regexPrefix);
        const workerString = this.generateSource(filteredVM);
        const inFrame = this.compiledCodeInFrame(compiledScript, workerString, isTerminal);
        return inFrame;
      }
    }

    class Core {
      constructor(defaultConfig) {
        this.semantics = new Semantics();
        this.databaseMap = {};
        this.addIndex = (dir, input) => {
          if (typeof input === "function") {
            input = {
              [dir]: JSON.parse(Core.fnHereDoc(input).trim())
            };
          }
          const exampleMap = {};
          for (const value in input) {
            const item = input[value];
            for (let i = 0; i < item.length; i += 1) {
              exampleMap[item[i].key] = item[i];
            }
          }
          this.setExampleMap(exampleMap);
        };
        this.addItem = (key, input) => {
          if (!key) {
            console.warn("addItem: no key!");
            key = "unknown";
          }
          const example = this.getExample(key);
          if (example) {
            Core.setExampleData(example, input, this.config.implementation);
          }
        };
        this.defaultConfig = defaultConfig;
        this.config = { ...defaultConfig };
      }
      getDefaultConfigMap() {
        return this.defaultConfig;
      }
      getConfigMap() {
        return this.config;
      }
      initDatabaseMap() {
        const databaseDirs = this.config.databaseDirs.split(",");
        for (const source of databaseDirs) {
          const parts = source.split("/");
          const key = parts[parts.length - 1];
          this.databaseMap[key] = {
            key,
            source,
            exampleMap: void 0
          };
        }
        return this.databaseMap;
      }
      getDatabaseMap() {
        return this.databaseMap;
      }
      getDatabase() {
        return this.databaseMap[this.config.database];
      }
      getExampleMap() {
        const exampleMap = this.databaseMap[this.config.database].exampleMap;
        if (!exampleMap) {
          console.error("getExampleMap: Undefined exampleMap for database", this.config.database);
          return {};
        }
        return exampleMap;
      }
      setExampleMap(exampleMap) {
        this.databaseMap[this.config.database].exampleMap = exampleMap;
      }
      getExample(name) {
        const exampleMap = this.getExampleMap();
        return exampleMap[name];
      }
      static expandNextStatements(src, semanticsHelper) {
        return src.split("\n").map((line, lineIdx) => {
          let commentIdx = -1;
          let inString = false;
          for (let i = 0; i < line.length; i++) {
            const c = line[i];
            if (c === '"') inString = !inString;
            if (!inString) {
              if (line.slice(i, i + 3).toUpperCase() === "REM" && (i === 0 || /\s/.test(line[i - 1]))) {
                commentIdx = i;
                break;
              }
              if (c === "'") {
                commentIdx = i;
                break;
              }
            }
          }
          let code = line;
          let comment = "";
          if (commentIdx !== -1) {
            code = line.slice(0, commentIdx);
            comment = line.slice(commentIdx);
          }
          code = code.replace(
            /^(\s*(?:\d+\s+)?END)([ \t]+)IF([ \t]*)$/i,
            (_match, prefix, separator, trailing) => `${prefix}_IF${" ".repeat(separator.length - 1)}${trailing}`
          );
          code = code.replace(/NEXT\s+([a-zA-Z_][a-zA-Z0-9_]*(?:\s*,\s*[a-zA-Z_][a-zA-Z0-9_]*)+)/gi, (match, vars, offset) => {
            const before = code.slice(0, offset);
            const quoteCount = (before.match(/"/g) || []).length;
            if (quoteCount % 2 !== 0) return match;
            const col = offset + 1;
            semanticsHelper.addCompileMessage(
              `WARNING: Not supported: Line ${String(lineIdx + 1)}, col ${String(col)}: Expanding NEXT statement: ${vars}
`
            );
            return vars.split(/\s*,\s*/).map((v) => `NEXT ${v}`).join(" : ");
          });
          return code + comment;
        }).join("\n");
      }
      compileScript(script) {
        if (!this.arithmeticParser) {
          const semanticsActionDict = this.semantics.getSemanticsActionDict();
          this.arithmeticParser = new Parser(arithmetic.basicGrammar, semanticsActionDict);
        }
        this.semantics.resetParser();
        const semanticsHelper = this.semantics.getHelper();
        semanticsHelper.setSyntaxTarget(this.config.syntax);
        const preprocessedScript = Core.expandNextStatements(script, semanticsHelper);
        const compiledScript = this.arithmeticParser.parseAndEval(preprocessedScript);
        const messages = semanticsHelper.getCompileMessages();
        return { compiledScript, messages };
      }
      getSemantics() {
        return this.semantics;
      }
      static fnHereDoc(fn) {
        return String(fn).replace(/^[^/]+\/\*\S*/, "").replace(/\*\/[^/]+$/, "");
      }
      static setExampleData(example, input, implementation) {
        if (typeof input === "object") {
          const implementations = input.implementations.map((implementation2) => ({
            id: implementation2.id,
            title: implementation2.title,
            script: Core.prepareInput(implementation2.source)
          }));
          const selectedImplementation = Core.getImplementation(implementations, implementation, input.defaultImplementation);
          example.implementations = implementations;
          if (selectedImplementation) {
            example.implementation = selectedImplementation.id;
            example.script = selectedImplementation.script;
          }
        } else {
          example.script = Core.prepareInput(input);
        }
      }
      static prepareInput(input) {
        const inputString = typeof input !== "string" ? Core.fnHereDoc(input) : input;
        return inputString.replace(/^\n/, "").replace(/\n$/, "");
      }
      static getImplementation(implementations, requestedId, defaultId) {
        if (requestedId && !implementations.some((item) => item.id === requestedId)) {
          console.warn("addItem: requested implementation not found:", requestedId);
        }
        const found = implementations.find((item) => item.id === requestedId) || implementations.find((item) => item.id === defaultId) || (implementations.length > 0 ? implementations[0] : void 0);
        if (!found) {
          console.warn("addItem: no implementations supplied");
        }
        return found;
      }
      parseArgs(args, config) {
        for (const arg of args) {
          const [name, ...valueParts] = arg.split("=");
          const nameType = typeof config[name];
          let value = valueParts.join("=");
          if (nameType === "boolean") {
            value = value === "true";
          } else if (nameType === "number") {
            value = Number(value);
          }
          config[name] = value;
        }
        return config;
      }
      createStandaloneScript(workerFn, compiledScript, usedInstr, regexPrefix = "vm\\.", isTerminal = true) {
        if (!this.scriptCreator) {
          this.scriptCreator = new ScriptCreator(this.config.debug);
        }
        const inFrame = this.scriptCreator.createStandaloneScript(workerFn, compiledScript, usedInstr, regexPrefix, isTerminal);
        return inFrame;
      }
    }

    function isSyntaxErrorResponse(value) {
      if (typeof value !== "object" || value === null) {
        return false;
      }
      return "lineno" in value && typeof value.lineno === "number" && "colno" in value && typeof value.colno === "number" && "message" in value && typeof value.message === "string";
    }
    class VmMessageHandler {
      constructor(callbacks, postMessage) {
        this.code = "";
        this.callbacks = callbacks;
        this.postMessage = postMessage;
      }
      setCode(code) {
        this.code = code;
      }
      getFinishedPromise() {
        return this.finishedPromise;
      }
      createFinishedPromise() {
        if (this.finishedPromise) {
          console.error("createFinishedPromise: Already created");
          return this.finishedPromise;
        }
        this.finishedPromise = new Promise((resolve) => {
          this.finishedResolverFn = resolve;
        });
        return this.finishedPromise;
      }
      onResultResolved(message = "") {
        if (this.finishedResolverFn) {
          this.finishedResolverFn(message);
          this.finishedResolverFn = void 0;
          this.finishedPromise = void 0;
        }
      }
      static describeError(stringToEval, lineno, colno) {
        const lines = stringToEval.split("\n");
        const line = lines[lineno - 1];
        return `${line}
${" ".repeat(colno - 1) + "^"}`;
      }
      async handleMessage(data) {
        switch (data.type) {
          case "flush":
            this.callbacks.onFlush(data.message, data.needCls, data.hasGraphics);
            break;
          case "geolocation": {
            let result = "";
            try {
              result = await this.callbacks.onGeolocation();
            } catch (msg) {
              console.warn(msg);
              this.callbacks.onFlush(String(msg));
            }
            this.postMessage({ type: "continue", result });
            break;
          }
          case "input": {
            setTimeout(() => {
              void this.callbacks.onInput(data.prompt).then((input) => {
                this.postMessage({ type: "input", input });
              }).catch((error) => {
                console.error("VmMessageHandler: Failed to get input", error);
              });
            }, 50);
            break;
          }
          case "result": {
            let res = data.result || "";
            if (res.startsWith("{")) {
              const json = JSON.parse(res);
              if (!isSyntaxErrorResponse(json)) {
                throw new Error("Invalid syntax-error response from worker");
              }
              const { lineno, colno, message } = json;
              if (message === "No Error: Parsing successful!") {
                res = "";
              } else {
                res = `Syntax error thrown at: Line ${String(lineno - 2)}, col: ${String(colno)}
` + VmMessageHandler.describeError(this.code, lineno - 2, colno) + "\n" + message;
              }
            } else if (res === "Error: INFO: Program stopped") {
              res = "";
            } else {
              const match1 = res.match(/^Error: (\d+)$/);
              if (match1) {
                res += ": " + basicErrors[Number(match1[1])];
              }
            }
            this.onResultResolved(res);
            break;
          }
          case "speak": {
            try {
              await this.callbacks.onSpeak(data.message, data.pitch);
            } catch (msg) {
              console.log(msg);
            }
            this.postMessage({ type: "continue", result: "" });
            break;
          }
          default:
            console.error("VmMessageHandler: Unknown message type:", data);
            break;
        }
      }
    }

    class NodeVmMain {
      constructor(callbacks, createNodeWorker) {
        this.workerOnMessageHandler = (data) => {
          void this.messageHandler.handleMessage(data).catch((error) => {
            console.error("NodeVmMain: Failed to handle worker message", error);
          });
        };
        this.messageHandler = new VmMessageHandler(callbacks, (message) => {
          this.postMessage(message);
        });
        this.createNodeWorker = createNodeWorker;
      }
      postMessage(message) {
        this.worker?.postMessage(message);
      }
      getOrCreateWorker() {
        if (!this.worker) {
          this.worker = this.createNodeWorker();
          this.worker.on("message", this.workerOnMessageHandler);
          this.postMessage({ type: "config", isTerminal: true });
        }
        return this.worker;
      }
      async run(code) {
        if (!code.endsWith("\n")) {
          code += "\n";
        }
        this.messageHandler.setCode(code);
        this.getOrCreateWorker();
        const finishedPromise = this.messageHandler.createFinishedPromise();
        this.postMessage({ type: "run", code });
        return finishedPromise;
      }
      frameTime(time) {
        this.postMessage({ type: "frameTime", time });
      }
      stop() {
        console.log("stop: Stop requested.");
        this.postMessage({ type: "stop" });
      }
      reset() {
        if (this.worker) {
          this.worker.terminate();
          this.worker = void 0;
        }
        this.messageHandler.onResultResolved("terminated.");
      }
      putKeys(keys) {
        this.postMessage({ type: "putKeys", keys });
      }
    }

    class NodeParts {
      constructor() {
        this.locoVmWorkerName = "";
        this.loadedNodeModules = {};
      }
      getNodeModule(module) {
        const cached = this.loadedNodeModules[module];
        if (cached) {
          return cached;
        }
        const loaded = require(module);
        this.loadedNodeModules[module] = loaded;
        return loaded;
      }
      getNodePath() {
        return this.getNodeModule("path");
      }
      nodeGetAbsolutePath(name) {
        const path = this.getNodePath();
        const dirname = __dirname || path.dirname(__filename);
        return path.resolve(dirname, name);
      }
      async nodeReadFile(name) {
        const nodeFs = this.getNodeModule("fs");
        try {
          return await nodeFs.promises.readFile(name, "utf8");
        } catch (error) {
          console.error(`Error reading file ${name}:`, String(error));
          throw error;
        }
      }
      async nodeReadUrl(url) {
        const nodeHttps = this.getNodeModule("https");
        return new Promise((resolve, reject) => {
          nodeHttps.get(url, (resp) => {
            let data = "";
            resp.on("data", (chunk) => {
              data += chunk;
            });
            resp.on("end", () => {
              resolve(data);
            });
          }).on("error", (err) => {
            console.error("Error: " + err.message);
            reject(err);
          });
        });
      }
      createNodeWorker() {
        const nodeWorkerThreads = this.getNodeModule("worker_threads");
        const path = this.getNodePath();
        return new nodeWorkerThreads.Worker(path.resolve(__dirname, this.locoVmWorkerName));
      }
      getNodeWorkerFn(workerFile) {
        const path = this.getNodePath();
        const workerFnPath = path.resolve(__dirname, workerFile);
        return this.getNodeModule(workerFnPath);
      }
      static isUrl(s) {
        return s.startsWith("http");
      }
      loadScript(fileOrUrl) {
        return NodeParts.isUrl(fileOrUrl) ? this.nodeReadUrl(fileOrUrl) : this.nodeReadFile(fileOrUrl);
      }
      async keepRunning(fn, timeout) {
        const timerId = setTimeout(() => {
        }, timeout);
        try {
          await fn();
        } finally {
          clearTimeout(timerId);
        }
      }
      /* TODO
          private nodeCheckSyntax(script: string): string {
              if (!this.nodeVm) {
                  this.nodeVm = require("vm") as NodeVm;
              }
      
              const describeError = (stack: string): string => {
                  const match = stack.match(/^\D+(\d+)\n(.+\n( *)\^+)\n\n(SyntaxError.+)/);
                  if (!match) {
                      return ""; // parse successful?
                  }
                  const [, linenoPlusOne, caretString, colSpaces, message] = match;
                  const lineno = Number(linenoPlusOne) - 1;
                  const colno = colSpaces.length + 1;
                  return `Syntax error thrown at: Line ${lineno}, col: ${colno}\n${caretString}\n${message}`;
              };
              let output = "";
      
              try {
                  const scriptInFrame = this.putScriptInFrame(script);
                  this.nodeVm.runInNewContext(`throw new Error();\n${scriptInFrame}`);
              } catch (err) { // Error-like object
                  const stack = (err as Error).stack;
                  if (stack) {
                      output = describeError(stack);
                  }
              }
              return output;
          }
          */
      fnOnKeypress(_chunk, key) {
        const keySequenceCode = key.sequence.charCodeAt(0);
        if (key.name === "c" && key.ctrl) {
          process.exit();
        } else if (key.name === "escape") {
          this.getNodeVmMain().stop();
        } else if (keySequenceCode === 13 || keySequenceCode >= 32 && keySequenceCode <= 128) {
          this.getNodeVmMain().putKeys(key.sequence);
        }
      }
      initKeyboardInput() {
        const nodeReadline = this.getNodeModule("readline");
        if (process.stdin.isTTY) {
          nodeReadline.emitKeypressEvents(process.stdin);
          process.stdin.setRawMode(true);
          this.fnOnKeyPressHandler = this.fnOnKeypress.bind(this);
          process.stdin.on("keypress", this.fnOnKeyPressHandler);
        } else {
          console.warn("initKeyboardInput: not a TTY", process.stdin);
        }
      }
      createMessageHandlerCallbacks() {
        const callbacks = {
          onFlush: (message, needCls) => {
            if (needCls) {
              console.clear();
            }
            console.log(message);
          },
          onInput: (prompt) => {
            console.log(prompt);
            const input = "";
            return Promise.resolve(input);
          },
          onGeolocation: () => {
            return Promise.resolve("");
          },
          onSpeak: () => {
            return Promise.resolve();
          }
        };
        return callbacks;
      }
      getNodeVmMain() {
        if (!this.nodeVmMain) {
          const messageHandlerCallbacks = this.createMessageHandlerCallbacks();
          this.nodeVmMain = new NodeVmMain(messageHandlerCallbacks, () => this.createNodeWorker());
        }
        return this.nodeVmMain;
      }
      async startRun(core, compiledScript, usedInstrMap) {
        if (core.getConfigMap().debug) {
          console.log("DEBUG: running compiled script...");
        }
        if (usedInstrMap["inkey$"]) {
          this.initKeyboardInput();
        }
        const nodeVmMain = this.getNodeVmMain();
        const output = await nodeVmMain.run(compiledScript);
        console.log(output.replace(/\n$/, ""));
        nodeVmMain.reset();
        if (this.fnOnKeyPressHandler) {
          process.stdin.off("keypress", this.fnOnKeyPressHandler);
          process.stdin.setRawMode(false);
          process.exit(0);
        }
      }
      start(core, input) {
        const actionConfig = core.getConfigMap().action;
        const needCompile = actionConfig.includes("compile");
        const { compiledScript, messages } = needCompile ? core.compileScript(input) : {
          compiledScript: input,
          messages: []
        };
        if (compiledScript.startsWith("ERROR:")) {
          console.error(compiledScript);
          return;
        }
        if (messages.length > 0) {
          console.log(messages.join("\n"));
        }
        const usedInstrMap = core.getSemantics().getHelper().getInstrMap();
        if (actionConfig.includes("run")) {
          return this.keepRunning(async () => {
            return this.startRun(core, compiledScript, usedInstrMap);
          }, 5e3);
        } else {
          const workerFn = this.getNodeWorkerFn(this.locoVmWorkerName);
          const inFrame = core.createStandaloneScript(workerFn, compiledScript, Object.keys(usedInstrMap), "vm\\.", core.getConfigMap().standaloneTerminal);
          console.log(inFrame);
        }
      }
      async getExampleMap(databaseItem, core) {
        if (databaseItem.exampleMap) {
          return databaseItem.exampleMap;
        }
        databaseItem.exampleMap = {};
        const scriptName = databaseItem.source + "/0index.js";
        try {
          const jsFile = await this.loadScript(scriptName);
          const fnScript = new Function("cpcBasic", jsFile);
          fnScript({
            addIndex: core.addIndex
          });
        } catch (error) {
          console.error("Load Example Map ", scriptName, error);
        }
        return databaseItem.exampleMap;
      }
      async getExampleScript(example, core) {
        if (example.script !== void 0) {
          return example.script;
        }
        const database = core.getDatabase();
        const scriptName = database.source + "/" + example.key + ".js";
        try {
          const jsFile = await this.loadScript(scriptName);
          const fnScript = new Function("cpcBasic", jsFile);
          fnScript({
            addItem: (key, input) => {
              if (!key) {
                key = example.key;
              }
              core.addItem(key, input);
            }
          });
        } catch (error) {
          console.error("Load Example", scriptName, error);
        }
        return this.getLoadedExampleScript(example);
      }
      getLoadedExampleScript(example) {
        return example.script ?? "";
      }
      async nodeMain(core, locoVmWorkerName) {
        const config = core.getConfigMap();
        config.example = "";
        config.standaloneTerminal = true;
        core.parseArgs(global.process.argv.slice(2), config);
        this.locoVmWorkerName = locoVmWorkerName;
        if (config.input) {
          return this.keepRunning(async () => {
            await this.start(core, config.input);
          }, 5e3);
        } else if (config.fileName) {
          return this.keepRunning(async () => {
            const inputFromFile = await this.nodeReadFile(config.fileName);
            await this.start(core, inputFromFile);
          }, 5e3);
        } else if (config.example) {
          const databaseMap = core.initDatabaseMap();
          const database = config.database;
          if (!Object.prototype.hasOwnProperty.call(databaseMap, database)) {
            console.error(`Error: Database ${database} not found in ${config.databaseDirs}`);
            return;
          }
          const databaseItem = databaseMap[database];
          return this.keepRunning(async () => {
            if (!NodeParts.isUrl(databaseItem.source)) {
              databaseItem.source = this.nodeGetAbsolutePath(databaseItem.source);
            }
            await this.getExampleMap(databaseItem, core);
            const exampleName = config.example;
            const example = core.getExample(exampleName);
            if (example) {
              const script = await this.getExampleScript(example, core);
              await this.start(core, script);
            } else {
              console.error(`Error: Example not found: ${exampleName}`);
            }
          }, 5e3);
        } else {
          console.log(NodeParts.getHelpString());
        }
      }
      static getHelpString() {
        return `
Usage:
node dist/locobasic.js [<option=<value(s)>] [<option=<value(s)>]

- Options:
action=compile,run
databaseDirs=examples,...
database=examples
debounceCompile=800
debounceExecute=400
debug=0
syntax=loco20|loco11
example=euler
fileName=<file>
input=<statements>

- Examples for compile and run:
node dist/locobasic.js input='PRINT "Hello!"'
npx ts-node dist/locobasic.js input='PRINT "Hello!"'
node dist/locobasic.js input='?3 + 5 * (2 - 8)' example=''
node dist/locobasic.js example=euler
node dist/locobasic.js example=abelian1
node dist/locobasic.js example=archidr > test1.svg
node dist/locobasic.js example=binary database=rosetta databaseDirs=examples,https://benchmarko.github.io/CPCBasicApps/apps,https://benchmarko.github.io/CPCBasicApps/rosetta
node dist/locobasic.js syntax=locomotive example=euler
node dist/locobasic.js fileName=dist/examples/example.bas  (if you have an example.bas file)

- Example for compile only:
node dist/locobasic.js action='compile' input='PRINT "Hello!"' > hello1.js
[Windows: Use node.exe when redirecting into a file; or npx ts-node ...]
node hello1.js
[When using async functions like FRAME or INPUT, redirect to hello1.mjs]
- Combined:
node dist/locobasic.js example=testpage action=compile | node
`;
      }
    }

    const core = new Core({
      action: "compile,run",
      autoCompile: true,
      autoExecute: true,
      databaseDirs: "examples",
      // example base directories (comma separated)
      database: "examples",
      // examples, apps, saved
      debounceCompile: 800,
      debounceExecute: 400,
      debug: 0,
      syntax: "loco20",
      example: "locobas",
      exampleFilter: "",
      fileName: "",
      implementation: "",
      input: "",
      standaloneTerminal: false,
      outputConsole: false,
      showBasic: true,
      showCompiled: false,
      showOutput: true
    });
    const locoVmWorkerName = "locoVmWorker.js";
    if (typeof window !== "undefined") {
      window.onload = () => {
        const UI = window.locobasicUI.UI;
        const ui = new UI();
        window.cpcBasic = {
          addIndex: core.addIndex,
          addItem: (key, input) => {
            if (!key) {
              key = ui.getCurrentDataKey();
            }
            core.addItem(key, input);
          }
        };
        ui.onWindowLoadContinue(core, locoVmWorkerName);
      };
    } else {
      void new NodeParts().nodeMain(core, locoVmWorkerName).catch((error) => {
        console.error("Node main failed:", error);
      });
    }

}));
//# sourceMappingURL=locobasic.js.map
